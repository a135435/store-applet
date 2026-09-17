
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/S/cache/config";
import { navigateTo, switchTab , reLaunch, redirectTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import {
  getActualState,
  getIsOpenMallAuth,
  getMallUserInfo,
  getOfficialState,
  type GetUserInfoParams,
  getWXUserInfo,
  isAllowDrainage
} from "@/services/api/S";
import { DPScene, getDPStateDetail } from "@/services/api/S/dp";
import { isNullStringOrNullOrUnDef, isObject } from "@/utils/isUtils";
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { getLoginCode } from "@/utils/wxSdkUtils/account";
import { accountLogin } from "@/services/api/account";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { randomSleep } from "@/utils/S/commonUtils";
import { afterLogin, validateCommunityToken } from "@/utils/S/accountUtils";
import { isWebCourseState } from "@/utils/JTLive/state";
import { retryOn429, RETRY_COUNTDOWN_SECONDS } from "@/utils/retryOn429";
import { ref } from "vue";

/**
 * 模块级标记：标识当前是"补充用户信息"流程跳转到 WebView
 * 
 * 背景：navigateTo 的 props 在极个别客户端上会丢失，导致 WebView 误判流程。
 * 使用模块级 ref 作为可靠的后备判断。
 */
const isSupplementaryUserFlow = ref(false)

/**
 * 重置补充信息流程标记（授权完成/失败后清理）
 */
function resetSupplementaryUserFlow() {
  isSupplementaryUserFlow.value = false
}

/**
 * 登录步骤枚举 - 用于实时播报当前执行步骤
 */
export enum LoginStep {
  /** 初始化中 */
  INIT = '正在初始化...',
  /** 解析进入参数 */
  PARSE_PARAM = '正在解析进入参数...',
  /** DP模式: 获取中台配置数据 */
  DP_STATE_DETAIL = '正在获取中台配置数据...',
  /** 获取实际 state (convertActualState) */
  ACTUAL_STATE = '正在获取课程状态...',
  /** 获取公众号配置 (getOfficialState) */
  OFFICIAL_STATE = '正在获取公众号配置...',
  /** 检查登录状态 */
  CHECK_LOGIN = '正在检查登录状态...',
  /** 获取微信登录 code (getStoreToken) */
  WX_LOGIN_CODE = '正在获取微信授权码...',
  /** 商城登录 (accountLogin) */
  MALL_LOGIN = '正在完成商城登录...',
  /** 检查商城授权是否开启 */
  CHECK_MALL_AUTH = '正在检查商城授权...',
  /** 商城用户登录 (getMallUserInfo) */
  MALL_USER_INFO = '正在同步商城用户信息...',
  /** 更新用户信息 (afterLogin) */
  UPDATE_USER_INFO = '正在更新用户信息...',
  /** 刷新社群用户信息 (refreshUserInfo) */
  REFRESH_USER_INFO = '正在刷新用户信息...',
  /** 社群登录 (getWXUserInfo) */
  WX_USER_INFO = '正在完成社群登录...',
  /** 检查引流权限 (isAllowDrainage) */
  CHECK_DRAINAGE = '正在检查访问权限...',
  /** 跳转目标页面 */
  NAVIGATING = '正在跳转页面...',
  /** 跳转登录授权 */
  WX_LOGIN_OFFICIAL = '正在跳转公众号登录授权...',
}
/**
 * 安全提取错误信息：确保任何类型都能转为可读字符串，绝不显示 [object Object]
 */
function extractErrorMsg(e: any): string {
  if (e == null) return '未知错误';
  const t = typeof e;
  if (t === 'string') return e || '空字符串';
  if (t !== 'object') return String(e);
  // eslint-disable-next-line no-instanceof/no-instanceof
  if (e instanceof Error) return e.message || '未知异常（空 Error）';

  try {
    // 按优先级提取常见字段：覆盖 Alova/axios/微信小程序
    for (const [obj, keys] of <Array<[any, string[]]>>[
      [e, ['message', 'msg', 'errorMessage', 'errorMsg', 'errMsg', 'reason', 'detail']],
      [(e as any).error, ['message', 'msg']],
      [(e as any).data, ['message', 'msg', 'errorMsg', 'errMsg']],
      [(e as any).body, ['message', 'msg', 'error']],
      [(e as any).response?.data, ['message', 'msg', 'errorMsg', 'errMsg']],
      [(e as any).response, ['statusText']],
    ]) {
      if (obj && typeof obj === 'object') {
        for (const key of keys) {
          const v = obj[key];
          if (v != null && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')) return String(v);
        }
      }
    }
    // 提取 code/status 辅助信息
    const codes: string[] = [];
    for (const k of ['code', 'statusCode', 'status', 'errno']) { // eslint-disable-line
      if ((e as any)[k] !== undefined) codes.push(`${k}:${(e as any)[k]}`);
    }
    // 安全序列化（处理循环引用/Symbol/Error）
    let json = '';
    try {
      json = JSON.stringify(e, (_, v) => {
        if (typeof v === 'function') return '[Fn]';
        if (v instanceof Error) return v.message || '[Error]';
        return v;
      }).slice(0, 300);
    } catch { /* ignore */ }
    if (json && json !== '{}') return codes.length ? `${codes.join(', ')} | ${json}` : json;
    if (codes.length) return codes.join(', ');
    // 遍历前 3 个属性兜底
    const props = Object.entries(e).filter(([, v]) => v != null && typeof v !== 'function').slice(0, 3);
    if (props.length) return props.map(([k, v]) => `${k}:${typeof v === 'object' ? '[Obj]' : v}`).join(' ');
  } catch { /* Proxy 等极端情况 */ }

  // 终极过滤
  try {
    const fb = String(e);
    if (!fb.startsWith('[object ') && fb) return fb;
  } catch { /* ignore */ }
  return '未知异常';
}
/**
 * withTimeout - 为异步操作添加超时保护
 *
 * 用法：const result = await withTimeout(apiCall(), 10000, { value: 'false' })
 * 超时时返回 defaultValue，避免接口挂起导致永久卡住
 */
function withTimeout<T>(promise: Promise<T>, ms: number, fallbackMsg: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${fallbackMsg}（超时 ${ms/1000}s）`)), ms)
    )
  ])
}

export function useSgLogin(options?: { onStep?: (step: string) => void }) {
  const isShowCourseDetailRef = ref(false)
  /** 内部步骤播报包装器，兼容外部回调和无回调场景 */
  const step = (msg: string) => options?.onStep?.(msg)
  const userStore = useUserStoreWithoutSetup()
  const codeStorage = createCacheStorage(CacheConfig.Code)
  const defaultAvatarImg = 'https://thirdwx.qlogo.cn/mmopen/vi_32/5VyzJw8GtQycSjzaMvGeb1wELy5z260OYl8kXa7Mq9PicQ9gAybibFUFUAiafUDjEYiciaK8Dr2M7r6MibafZPAVbrmA/132'
  // 商城用户信息
  const storeUserInfo = useUserInfoStoreWithoutSetup()
  let configIsMessage: any = {};
  
  /**
   * sgLogin - 社群登录核心函数
   * 
   * 功能：通过 miniProgramState 完成社群登录流程
   * 
   * 执行流程：
   * 1. 解析 miniProgramState（QrLink_ 或 sg_ 格式）
   * 2. 调用 convertActualState() 获取并设置 officialState
   * 3. 检查是否已登录（_token + userStore.token + userInfo）
   *    - 已登录 → 直接返回（isShowCourseDetailRef = true）
   *    - 未登录 → 继续
   * 4. 获取商城 token（getStoreToken）
   * 5. 调用 getMallUserInfo 完成商城登录
   * 6. 调用 afterLogin 更新用户信息
   * 7. 设置 isShowCourseDetailRef = true
   * 
   * @param miniProgramState - 小程序状态参数
   *   - QrLink_{dpState}: DP 模式分享码
   *   - sg_{项目}_{编码state}: 社群分享码
   * 
   * @returns 无返回值，通过 isShowCourseDetailRef 和 userStore 传递结果
   * 
   * @throws 各种异常，由调用方（Check.vue）catch 并处理
   * 
   * 注意：此函数成功时不 return，需要调用方继续执行 refreshUserInfo + handleAfterLogin
   */
  const sgLogin = async (miniProgramState: string) => {
    try {
      if (!miniProgramState) {
        throw new Error('state参数为空')
      }
      else {
        step(LoginStep.PARSE_PARAM)
        userStore.setMiniProgramState(miniProgramState)
        const SaStorage = createCacheStorage(CacheConfig.SApi)
        const splitArray = miniProgramState.split('_')
        
        // 解析 miniProgramState 格式并提取配置
        if (miniProgramState.startsWith('QrLink_')) {
          // DP 模式：从 DP 配置中获取状态信息
          try {
            step(LoginStep.DP_STATE_DETAIL)
            let dpStateDetail
            try {
              dpStateDetail = await getDPStateDetail(miniProgramState)
            } catch (e) {
              throw new Error(`接口 [getDPStateDetail] 报错: ${JSON.stringify(e)}`)
            }

            const { scene, state, settingJson: { api, m, subDomain, ...officalAuthMap }, qwCode, relationJumpAppletJson, csNo } = dpStateDetail
            configIsMessage = {...officalAuthMap}
            const dpStorage = createCacheStorage(CacheConfig.DPConfig)

            // 保存 DP 配置到缓存
            dpStorage.set({
              state,
              miniProgramState,
              api,
              m,
              qwCode,
              scene,
              officalAuthMap,
              subDomain,
              relationJumpAppletJson,
              csNo
            })
            SaStorage.set('dp')
          } catch (e) {
            throw e
          }
        }
        else {
          // 非 DP 模式：从 state 中提取 API 配置标识
          if (splitArray[1]) {
            SaStorage.set(splitArray[1])
          }
        }
      }
      try {
        // 检查是否需要补充用户信息（isMessage 配置）
        const isMessage = configIsMessage?.config?.isMessage || userStore.officialState?.isMessage || false
        
        // 步骤 1：转换并获取实际 state（officialState）
        // convertActualState 会：
        // - 解析 miniProgramState
        // - 调用 getActualState/getDPStateDetail 获取实际 state
        // - 调用 getOfficialState 获取公众号配置
        // - 设置 userStore.officialState
        step(LoginStep.ACTUAL_STATE)
        await convertActualState(miniProgramState)
        
        // 步骤 2：检查是否已登录
        step(LoginStep.CHECK_LOGIN)
        
        // 已有社群 Token → 通过 API 验证是否真正有效
        if (await validateCommunityToken()) {
          step(LoginStep.REFRESH_USER_INFO)
          isShowCourseDetailRef.value = true

          // 特殊处理：如果头像仍是默认头像且开启了商城授权 → 跳转补充信息页面
          if(userStore.userInfo.avatarImg == defaultAvatarImg && !isMessage){
            const result = await withTimeout(getIsOpenMallAuth(), 10000, '检查商城授权超时');
            if((result.value === 'true' )){
              isShowCourseDetailRef.value = false
              isSupplementaryUserFlow.value = true
              await navigateTo({
                url: RouteName.SWebView,
                props: {
                  isUserMsg: 1,
                }
              });
              return  // 跳转补充信息页面，终止后续流程
            }
          }
          return  // Token 有效，直接返回
        }
        
        // 步骤 3：未登录，开始登录流程
        try {
          // 3.1 获取商城 token
          if (!storeUserInfo.token) {
            // 商城 token 不存在，需要重新获取
            step(LoginStep.WX_LOGIN_CODE)
            await getStoreToken()
          }
          
          // 3.2 检查商城授权是否开启
          step(LoginStep.CHECK_MALL_AUTH)
          const result = await withTimeout(getIsOpenMallAuth(), 10000, '检查商城授权超时');
          
          // 商城授权未开启 → 直接设置 isShowCourseDetailRef = true，无需商城登录
          if (result.value === 'false' || !result.value) {
            isShowCourseDetailRef.value = true
            return
          }
          
          // 3.3 构造商城登录参数
          const loginParams = {
            type: 'wx',
            appId: userStore.officialState.appId,
            token: storeUserInfo.token,
          }
          
          // 根据 scene 类型设置 stateType
          if (userStore.officialState.scene == DPScene.Course) {
            loginParams.stateType = 'course'
            loginParams['state'] = userStore.officialState.state
          }
          else if (userStore.officialState.scene == DPScene.MemberSignup) {
            loginParams.stateType = 'link'
            loginParams['state'] = userStore.officialState.state
          }
          else if (userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup) {
            loginParams.stateType = 'notVerify'
          }
          
          // 3.4 调用 getMallUserInfo 完成商城登录
          step(LoginStep.MALL_USER_INFO)
          let resp
          try {
            // 429 限流：同 accountLogin，外层包 retryOn429，单次尝试仍保留 10s 超时
            resp = await retryOn429(
              () => withTimeout(getMallUserInfo(loginParams), 10000, '商城用户信息接口超时'),
              {
                countdownSeconds: RETRY_COUNTDOWN_SECONDS,
              }
            )
          } catch (e) {
            const errorMessage = e instanceof Error ? e.message : String(e)
            if (errorMessage.includes('令牌') || errorMessage.includes('token') || errorMessage.includes('Token') || errorMessage.includes('失效') || errorMessage.includes('过期')) {
              // Token 过期 → 重新获取 token 后重试
              storeUserInfo.setToken(null)
              await getStoreToken()
              loginParams.token = storeUserInfo.token
              resp = await retryOn429(
                () => getMallUserInfo(loginParams),
                {
                  countdownSeconds: RETRY_COUNTDOWN_SECONDS,
                }
              )
            } else {
              // 其他错误 → 抛出
              throw e
            }
          }
          
          // 3.5 登录成功，更新用户信息
          step(LoginStep.UPDATE_USER_INFO)
          await randomSleep(100, 150)
          await afterLogin(resp)  // 更新 userStore.token 和 userInfo
          await randomSleep(100, 150)
          
          // 3.6 设置登录成功标志
          isShowCourseDetailRef.value = true
          
          // 特殊处理：如果头像仍是默认头像且开启了商城授权 → 跳转补充信息页面
          if((result.value === 'true' && !isMessage && resp.img == defaultAvatarImg)){
            isShowCourseDetailRef.value = false
            isSupplementaryUserFlow.value = true
            await navigateTo({
              url: RouteName.SWebView,
              props: {
                isUserMsg: 1,
              }
            });
            return  // 跳转补充信息页面，终止后续流程
          }
        } catch (e) {
          // 登录流程异常
          // 可能原因：
          // 1. getStoreToken 失败（网络错误、code 无效等）
          // 2. getMallUserInfo 失败（参数错误、服务器错误等）
          // 3. afterLogin 执行异常
          throw new Error(`接口 [getMallUserInfo] 异常: ${JSON.stringify(e)}`)
        }
      }
      catch (e) {
        // sgLogin 主体逻辑异常（convertActualState 或登录流程失败）
        // 可能原因：
        // 1. convertActualState 失败（接口报错、state 无效等）
        // 2. 内层 try-catch 抛出的异常（getMallUserInfo 等）
        return Promise.reject(e);
      }

    }
    catch (e) {
      // 最外层异常（参数校验失败、DP 配置解析失败等）
      // 可能原因：
      // 1. miniProgramState 为空
      // 2. QrLink_ 解析失败
      // 3. sg_ 格式无效
      return Promise.reject(e);
    }
  }
  // const getIsUserMsg = (isOpenMallAuth, isMessage, img) => {
  //   if((isOpenMallAuth === 'true' && !isMessage && img == defaultAvatarImg)){
  //     navigateTo({
  //       url: RouteName.SWebView,
  //       props: {
  //         isUserMsg: 1,
  //       }
  //     });
  //   }
  //   return
  // }
  /**
   * handleAfterLogin - 登录后路由分发函数
   * 
   * 功能：根据 officialState.scene 的值，跳转到对应的页面
   * 
   * 路由规则：
   * 1. DPScene.Course (1)：
   *    - courseDto.playType == 1 → 跳转 StoreLive（直播）
   *    - 有 dealerId/groupMgrId 或允许引流 → 跳转 Demo（试听）
   *    - 其他 → throw Error（无权限）
   * 
   * 2. DPScene.MemberSignup (2) / DealerSignup (3) / MgrSignup (4)：
   *    - 跳转 Signup（报名页）
   * 
   * 3. 其他：
   *    - throw Error（未知场景类型）
   * 
   * @throws Error - 无权限或未知场景类型，由调用方（Check.vue）catch 并处理
   */
  async function handleAfterLogin() {
    const userStore = useUserStoreWithoutSetup();
    let isAllowDrainageFlag = true
    let isDPMode = false
    
    // 检查是否为 DP 模式
    try {
        isDPMode = userStore.officialState.isDPMode
      }
      catch (e) {
        isDPMode = false
      }
      
      // 非 DP 模式：检查是否允许引流（带 8s 超时保护）
      if (!isDPMode) {
        try {
          step(LoginStep.CHECK_DRAINAGE)
          // 使用 Promise.race 防止 isAllowDrainage 接口挂起导致永久卡死
          const resp = await Promise.race([
            isAllowDrainage(),
            new Promise<string>((resolve) => setTimeout(() => resolve('true'), 3000))
          ])
          isAllowDrainageFlag = resp === 'true' ? true : false
        }
        catch (e) {
          // 检查引流接口失败 → 默认允许引流
          isAllowDrainageFlag = true
        }
      }
      else {
        // DP 模式：默认允许引流
        isAllowDrainageFlag = true
      }
      
      // 场景匹配：scene 可能因 sessionStorage 序列化从数字变为字符串（如 1 → "1"）
      // 显式 Number() 转换确保类型一致，避免 "1" != DPScene.Course(1) 导致误入未知场景
      const sceneVal = Number(userStore.officialState.scene)
      
      // 根据 scene 类型跳转对应页面
      step(LoginStep.NAVIGATING)
      if (sceneVal == DPScene.Course) {
        // if (!isMessage && userStore.userInfo.avatarImg && userStore.userInfo.avatarImg == 'https://thirdwx.qlogo.cn/mmopen/vi_32/5VyzJw8GtQycSjzaMvGeb1wELy5z260OYl8kXa7Mq9PicQ9gAybibFUFUAiafUDjEYiciaK8Dr2M7r6MibafZPAVbrmA/132') {
        //   navigateTo({
        //     url: RouteName.SupplementaryInfo,
        //     props: {
        //       isStoreLive: userStore.officialState.courseDto && userStore.officialState.courseDto.playType == 1 ? 1 : 0,
        //       isDemo: (userStore.userInfo.dealerId && userStore.userInfo.groupMgrId && userStore.userInfo.groupMgrId !== '1000') || isAllowDrainageFlag ? 1 : 0,
        //     },
        //   });
        //   return
        // }
        if (userStore.officialState.courseDto && userStore.officialState.courseDto.playType == 1) {
          const courseDto = userStore.officialState.courseDto || {}
          const actualState = userStore.officialState.state
          const state = isWebCourseState(actualState)
            ? actualState
            : userStore.miniProgramState
          const liveId = courseDto.id

          if (!state && !liveId) {
            uni.showToast({
              title: '直播参数缺失，请重试',
              icon: "none",
            });
            throw new Error('直播参数缺失，请重试');
          }

          await redirectTo({
            url: RouteName.JTLive,
            props: state ? { state } : { liveId },
          });
          return;
        } else if ((userStore.userInfo.dealerId && userStore.userInfo.groupMgrId && userStore.userInfo.groupMgrId !== '1000') || isAllowDrainageFlag) {
          await redirectTo({
            url: RouteName.Demo,
          });
          return;
        }
        else {
          codeStorage.remove()
          // 无权限 → throw 让调用方（Check.vue 的 onLoad）catch 并更新其 errorInfoRef
          throw new Error('您当前无权限观看该内容');
        }
      }
      else if (sceneVal == DPScene.MemberSignup || sceneVal == DPScene.DealerSignup || sceneVal == DPScene.MgrSignup) {
        await redirectTo({
          url: RouteName.Signup,
        });
        return
      }else{
        // 场景：scene 不匹配任何已知类型（如 DPScene 未定义的值或 undefined）
        // 常见原因：scene 经 sessionStorage 序列化后类型变为字符串（如 "1" 而非数字 1）
        // 或后端返回了 DPScene 枚举以外的新场景值
        //
        // 【重要】此处不再抛出异常，改为跳转首页，防止 errorInfoRef 停留在"正在加载中..."
        console.error('[handleAfterLogin] 未知的场景类型，强制跳转首页:', {
          sceneVal,
          typeofRawScene: typeof sceneVal,
          rawSceneJSON: JSON.stringify(sceneVal),
          dpCourse: DPScene.Course,
          dpMemberSignup: DPScene.MemberSignup,
          dpMgrSignup: DPScene.MgrSignup,
          dpDealerSignup: DPScene.DealerSignup,
          compareCourse: sceneVal == DPScene.Course,
          compareMember: sceneVal == DPScene.MemberSignup,
        })
        throw new Error(`未知的场景类型(scene): ${sceneVal} (类型: ${typeof sceneVal})，无法跳转`);
      }
  }
  
  const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

  /**
   * getStoreToken - 获取商城 token
   * 
   * 功能：通过微信登录 code 获取商城的用户信息和 token
   * 
   * 执行流程：
   * 1. 调用 getLoginCode() 获取微信登录 code
   * 2. 调用 accountLogin() 完成商城登录
   * 3. 保存用户信息、unionId、token 到 storeUserInfo
   * 
   * @throws 获取商城token失败：网络错误、code 无效、服务器错误等
   * 
   * 注意：此函数会更新 storeUserInfo 中的 userInfo、unionId、token
   */
  async function getStoreToken(retryCount = 0) {
    try {
      step(LoginStep.WX_LOGIN_CODE)
      // wx.login() 在某些 iOS 场景下可能不返回，增加 15s 超时保护
      const _loginCode = await withTimeout(getLoginCode(), 10000, '获取微信登录码超时');
      step(LoginStep.MALL_LOGIN)
      // accountLogin 接口挂起保护，10s 超时
      // 429 限流：外层包 retryOn429（每次尝试独立计时），等待期间由 Check.vue 展示倒计时
      const userInfo: any = await retryOn429(
        () => withTimeout(accountLogin({
          code: _loginCode,
          sharingType: 1
        }), 10000, '商城登录接口超时'),
        {
          countdownSeconds: RETRY_COUNTDOWN_SECONDS,
        }
      )
      storeUserInfo.setUserInfo(userInfo)
      storeUserInfo.setUnionId(userInfo.encryptUnionId)
      storeUserInfo.setToken(userInfo.token)
    } catch (error) {
      const errorMsg = extractErrorMsg(error)
      // 只处理异常（ERR_CERT_AUTHORITY_INVALID），其他错误照常抛出 
      // 微信小程序登录登录出错 重试一次
      if (errorMsg.includes('ERR_CERT_AUTHORITY_INVALID') || errorMsg.includes('微信小程序登录登录出错')){
        // 首次遇到 → 重试一次
        if (retryCount < 1) {
          await delay(1000)
          return getStoreToken(retryCount + 1)
        }
        // 只有ERR_CERT_AUTHORITY_INVALID 才进入授权，其余是第二次任何正常抛异常
        if(errorMsg.includes('ERR_CERT_AUTHORITY_INVALID')){
          // 重试后仍失败 → 跳转公众号授权页面
          isShowCourseDetailRef.value = false
          isSupplementaryUserFlow.value = true
          navigateTo({
            url: RouteName.SWebView,
            props: {
              isUserMsg: 1,
            }
          });
          step(LoginStep.WX_LOGIN_OFFICIAL)
          return
        }else{
          throw (`获取商城token失败: ${errorMsg}`)
        }
      }
      //正常抛出
      throw (`获取商城token失败: ${errorMsg}`)
    }
  }
  
  /**
   * convertActualState - 转换并获取实际 state
   * 
   * 功能：解析 miniProgramState，获取公众号配置（officialState）
   * 
   * 执行流程：
   * 1. 解析 miniProgramState 格式（QrLink_ 或 sg_）
   * 2. 获取 actualState（DP 模式从缓存读取，非 DP 模式调用 getActualState 接口）
   * 3. 调用 getOfficialState 获取公众号配置
   * 4. 合并配置并设置到 userStore.officialState
   * 
   * @param miniProgramState - 小程序状态参数
   *   - QrLink_{dpState}: DP 模式，从缓存读取配置
   *   - sg_{项目}_{编码state}: 非 DP 模式，调用接口获取配置
   * 
   * @returns totalState - 合并后的公众号配置
   * 
   * @throws 各种异常：
   *   - 无效的state格式
   *   - 获取actualState失败
   *   - state值为空
   *   - 课程已过期
   *   - 接口 [getActualState] 报错
   *   - 接口 [getOfficialState] 报错
   * 
   * 注意：此函数会设置 userStore.officialState 和 userStore.courseState
   */
  async function convertActualState(miniProgramState: string) {
    try {
      let actualStateResp
      const dpStorage = createCacheStorage(CacheConfig.DPConfig)
      const dpStorageCache = dpStorage.get() || {}
      const apiInfo = dpStorageCache.api || '未知API'

      // 解析 miniProgramState 格式并获取 actualState
      if (miniProgramState.startsWith('QrLink_')) {
        // DP 模式：从缓存中读取配置
        actualStateResp = {
          isDPMode: true,
          state: dpStorageCache.state,
          domain: dpStorageCache.m,
          mixLogin: true,
          qwCode: dpStorageCache.qwCode,
          createType: isNullStringOrNullOrUnDef(dpStorageCache.qwCode) ? 'wx' : 'qw',
          scene: dpStorageCache.scene,
          officalAuthMap: dpStorageCache.officalAuthMap || {},
          subDomain: dpStorageCache.subDomain
        }
      }
      else if (miniProgramState.startsWith('sg_')) {
        // 非 DP 模式：调用接口获取 actualState
        try {
          step(LoginStep.ACTUAL_STATE)
          actualStateResp = await withTimeout(getActualState(miniProgramState), 10000, '获取课程状态接口超时')
        } catch (e) {
          throw new Error(`接口 [getActualState] 报错: ${extractErrorMsg(e)}，API: ${apiInfo}`)
        }

      }
      else {
        throw new Error(`无效的state format，API: ${apiInfo}`)
      }

      // 校验 actualStateResp
      if (!actualStateResp) {
        throw new Error(`获取actualState失败，API: ${apiInfo}`)
      }

      if (actualStateResp.state == 'null' || !actualStateResp.state) {
        throw new Error(`state值为空，API: ${apiInfo}`)
      }

      // 获取公众号配置（officialState）
      try {
        step(LoginStep.OFFICIAL_STATE)
        let stateResp
        try {
          stateResp = await withTimeout(getOfficialState(actualStateResp.state), 10000, '获取公众号配置接口超时')
        } catch (e) {
          throw new Error(`接口 [getOfficialState] 报错: ${extractErrorMsg(e)}，API: ${apiInfo}`)
        }

        // 校验 stateResp 是否为有效对象
        if (!isObject(stateResp)) {
          uni.showToast({
            title: "课程已过期，请重新生成",
            icon: "none",
          });
          return Promise.reject(`课程已过期，请重新生成，API: ${apiInfo}`);
        }

        // 合并配置
        const {
          id,
          wxappid,
          wxappImg,
          name,
          corpId,
          agentId,
          qwId,
          gmName,
          courseDto,
          dealerId,
          gmId,
          gmImg,
          isShowMgrInfo,
        } = stateResp;
        const totalState = {
          id,
          appId: wxappid.trim(),
          wxappImg,
          name,
          corpId,
          agentId,
          qwId,
          gmName,
          courseDto,
          dealerId,
          gmId,
          gmImg,
          isShowMgrInfo,
          listColumnName: userStore.officialState.listColumnName,
          domain: userStore.officialState.domain,
          isMessage: dpStorageCache?.officalAuthMap?.config?.isMessage || false,
          ...actualStateResp
        }
        
        // 设置到 userStore
        userStore.setOfficialState(totalState);
        userStore.setCourseState(actualStateResp.state);
        return totalState
      }
      catch (e) {
        uni.showToast({
          title: extractErrorMsg(e) || "转换实际state失败",
          icon: "none",
        });
        throw new Error(`转换实际state失败: ${extractErrorMsg(e)}`)
      }
    }
    catch (e) {
      // 最外层异常捕获
      uni.showToast({
        title: extractErrorMsg(e) || "获取state失败",
        icon: "none",
      });
      throw new Error(`获取state失败: ${extractErrorMsg(e)}`)
    }
  }

  /**
   * hydrateOfficialState - 水合 officialState（录播 / Web 课程 state 场景）
   *
   * @description
   * 与 `subPackages/JTLive/pages/check` 内的同名实现保持同语义：state 不是短链
   * （sg_ / QrLink_）时，它本身已是可直接查 officialState 的课程 state，无需走
   * getActualState / getDPStateDetail 解析。
   *
   * 背景：分享卡片落地页（S/WebView/Check）此前只认短链，非短链 state 会直接抛
   * 「无效的state format」，导致从 H5 / 外部链接进入的用户分享出去的卡片点开必挂。
   *
   * @throws state 无效或课程已过期时抛错，由调用方 catch 后展示错误页
   */
  async function hydrateOfficialState(state: string) {
    const current: any = userStore.officialState || {}
    const currentState = current?.state ? String(current.state) : ""
    const currentAppId = current?.appId ? String(current.appId).trim() : ""

    // 已有匹配的 officialState，跳过（重复进入同一课程时省一次请求）
    if (currentState === state && currentAppId) return

    const stateResp: any = await getOfficialState(state)
    if (!isObject(stateResp)) {
      throw new Error("课程已过期，请重新进入")
    }

    const {
      id,
      wxappid,
      wxappImg,
      name,
      corpId,
      agentId,
      qwId,
      gmName,
      courseDto,
      dealerId,
      gmId,
      gmImg,
      isShowMgrInfo,
      scene,
    } = stateResp

    // 以下三个字段不由 getOfficialState 返回，但与 sgLogin 内的 totalState 对齐补齐：
    // - domain / listColumnName 继承自当前 officialState
    // - isMessage 来自 DP 缓存（非 DP 场景为 undefined）
    // 缺失 domain 会让录播课程（courseDto.playType != 1）跳到 SWebView 时拼出
    // `undefined/mc?state=undefined` 白屏，进而落到「登录信息已失效」错误页。
    const dpStorageCache: any = createCacheStorage(CacheConfig.DPConfig).get() || {}

    userStore.setOfficialState({
      ...current,
      id,
      appId: String(wxappid || "").trim(),
      wxappImg,
      name,
      corpId,
      agentId,
      qwId,
      gmName,
      courseDto,
      dealerId,
      gmId,
      gmImg,
      isShowMgrInfo,
      listColumnName: current.listColumnName,
      domain: current.domain,
      isMessage: dpStorageCache?.officalAuthMap?.config?.isMessage || false,
      scene: scene ?? current.scene ?? DPScene.Course,
      state,
    } as any)
    userStore.setCourseState(state)
  }

  return {
    extractErrorMsg,
    sgLogin,
    hydrateOfficialState,
    getStoreToken,
    handleAfterLogin,
    isShowCourseDetailRef,
    isSupplementaryUserFlow,
    resetSupplementaryUserFlow
  }
}
