/**
 * JTLive 专用登录 Hook（重构版）
 *
 * @description
 * 服务于 JTLive 原生直播入口的中转页（check/index.vue）。
 * 职责拆分为三个独立环节：
 *
 * 1. resolveShortLinkState — 短链 state 解析（getActualState / getDPStateDetail）
 * 2. ensureCommunityToken  — 统一 Token 获取（商城 Token → 社群 Token）
 * 3. handleAfterLogin      — 登录后跳转（直播走 JTLive 原生，录播走 Demo）
 *
 * 所有 Token 获取均通过小程序原生 API 完成，不依赖 WebView。
 *
 * @version 2.0.0
 * @date 2026-04-16
 */

import { createCacheStorage } from "@/utils/cache/storage"
import { CacheConfig } from "@/utils/S/cache/config"
import { navigateTo } from "@/routes/utils/navigateUtils"
import { RouteName } from "@/routes/enums/routeNameEnum"
import {
  getActualState,
  getMallUserInfo,
  getOfficialState,
  isAllowDrainage,
  refreshUserInfo,
  type GetUserInfoParams,
  getWXUserInfo,
} from "@/services/api/S"
import { DPScene, getDPStateDetail } from "@/services/api/S/dp"
import { isNullStringOrNullOrUnDef, isObject } from "@/utils/isUtils"
import { useUserStoreWithoutSetup } from "@/stores/S/user"
import { getLoginCode } from "@/utils/wxSdkUtils/account"
import { accountLogin } from "@/services/api/account"
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user"
import { afterLogin } from "@/utils/S/accountUtils"
import { ref } from "vue"
import { isWebCourseState } from "@/utils/JTLive/state"

/**
 * 默认头像 URL（微信默认灰色头像）
 */
const DEFAULT_AVATAR =
  "https://thirdwx.qlogo.cn/mmopen/vi_32/5VyzJw8GtQycSjzaMvGeb1wELy5z260OYl8kXa7Mq9PicQ9gAybibFUFUAiafUDjEYiciaK8Dr2M7r6MibafZPAVbrmA/132"

/** 是否需要展示课程详情（短链 sgLogin 中间状态） */
const isShowCourseDetailRef = ref(false)

/**
 * JTLive 专用登录 Hook
 */
export function useJTLiveLogin() {
  const userStore = useUserStoreWithoutSetup()
  const storeUserInfo = useUserInfoStoreWithoutSetup()
  const codeStorage = createCacheStorage(CacheConfig.Code)
  const errorInfoRef = ref<string | null>("正在加载中...")

  // ---------------------------------------------------------------------------
  // 1. 短链 state 解析
  // ---------------------------------------------------------------------------

  /**
   * 解析短链 state，将 sg_/QrLink_ 前缀的 state 转换为实际 state 并水合官方配置。
   *
   * @description
   * 仅负责 state 解析，不涉及任何 Token 获取或登录逻辑。
   * 解析完成后 officialState 已填充，可进入下一步 Token 环节。
   */
  async function resolveShortLinkState(miniProgramState: string) {
    if (!miniProgramState) {
      throw new Error("state 参数为空")
    }

    userStore.setMiniProgramState(miniProgramState)

    // QrLink_ 短链：先获取 DP 详情
    const SaStorage = createCacheStorage(CacheConfig.SApi)
    if (miniProgramState.startsWith("QrLink_")) {
      let dpStateDetail
      try {
        dpStateDetail = await getDPStateDetail(miniProgramState)
      } catch (e) {
        throw new Error(
          `接口 [getDPStateDetail] 报错: ${e instanceof Error ? e.message : String(e)}`
        )
      }

      const {
        scene,
        state,
        settingJson: { api, m, subDomain, ...officalAuthMap },
        qwCode,
        relationJumpAppletJson,
        csNo,
      } = dpStateDetail

      const dpStorage = createCacheStorage(CacheConfig.DPConfig)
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
        csNo,
      })
      SaStorage.set("dp")
    } else if (miniProgramState.startsWith("sg_")) {
      const splitArray = miniProgramState.split("_")
      if (splitArray[1]) {
        SaStorage.set(splitArray[1])
      }
    }

    // 解析实际 state 并水合 officialState
    await convertActualState(miniProgramState)
  }

  /**
   * 短链 → 实际 state → 水合 officialState
   */
  async function convertActualState(miniProgramState: string) {
    const dpStorage = createCacheStorage(CacheConfig.DPConfig)
    const dpStorageCache = dpStorage.get() || {}
    const apiInfo = dpStorageCache.api || "未知API"

    let actualStateResp: any

    if (miniProgramState.startsWith("QrLink_")) {
      actualStateResp = {
        isDPMode: true,
        state: dpStorageCache.state,
        domain: dpStorageCache.m,
        mixLogin: true,
        qwCode: dpStorageCache.qwCode,
        createType: isNullStringOrNullOrUnDef(dpStorageCache.qwCode)
          ? "wx"
          : "qw",
        scene: dpStorageCache.scene,
        officalAuthMap: dpStorageCache.officalAuthMap || {},
        subDomain: dpStorageCache.subDomain,
      }
    } else if (miniProgramState.startsWith("sg_")) {
      try {
        actualStateResp = await getActualState(miniProgramState)
      } catch (e) {
        throw new Error(
          `接口 [getActualState] 报错: ${e instanceof Error ? e.message : String(e)}，API: ${apiInfo}`
        )
      }
    } else {
      throw new Error(`无效的 state 格式，API: ${apiInfo}`)
    }

    if (!actualStateResp || actualStateResp.state == "null" || !actualStateResp.state) {
      throw new Error(`获取 actualState 失败，API: ${apiInfo}`)
    }

    // 用实际 state 获取公众号配置
    let stateResp: any
    try {
      stateResp = await getOfficialState(actualStateResp.state)
    } catch (e) {
      throw new Error(
        `接口 [getOfficialState] 报错: ${e instanceof Error ? e.message : String(e)}，API: ${apiInfo}`
      )
    }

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
    } = stateResp

    const totalState = {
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
      listColumnName: userStore.officialState.listColumnName,
      domain: userStore.officialState.domain,
      isMessage: dpStorageCache?.officalAuthMap?.config?.isMessage || false,
      ...actualStateResp,
    }
    userStore.setOfficialState(totalState)
    userStore.setCourseState(actualStateResp.state)

    return totalState
  }

  // ---------------------------------------------------------------------------
  // 2. 统一 Token 获取
  // ---------------------------------------------------------------------------

  /**
   * 获取商城 Token（wx.login → accountLogin）
   *
   * @description
   * 纯小程序原生 API，不依赖 WebView。
   * 获取后自动存入 storeUserInfo。
   */
  async function ensureMallToken() {
    if (storeUserInfo.token) {
      return storeUserInfo.token
    }

    try {
      const loginCode = await getLoginCode()
      const userInfo: any = await accountLogin({
        code: loginCode,
        sharingType: 1,
      })
      storeUserInfo.setUserInfo(userInfo)
      storeUserInfo.setUnionId(userInfo.encryptUnionId)
      storeUserInfo.setToken(userInfo.token)
      return userInfo.token as string
    } catch (error) {
      throw new Error(
        `获取商城 token 失败: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }

  /**
   * 确保社群 Token 有效
   *
   * @description
   * 统一入口，按优先级尝试以下路径：
   *
   * 1. 已有社群 Token + appId 匹配 → refreshUserInfo
   * 2. 缓存有 code → getWXUserInfo(code)
   * 3. 商城 Token → getMallUserInfo(商城 token)
   *
   * getMallUserInfo Token 过期时自动重试一次。
   */
  async function ensureCommunityToken(state?: string) {
    const authStorage = createCacheStorage(CacheConfig.Token)
    const _token = authStorage.get("value")
    const _wxappid = authStorage.get("wxappId")

    // 路径 1: 已有社群 Token，刷新用户信息
    if (_token && _wxappid === userStore.officialState.appId) {
      try {
        const resp = await refreshUserInfo()
        await afterLogin(resp)
        return
      } catch (e) {
        console.warn("[useJTLiveLogin] refreshUserInfo 失败，清除缓存重新登录:", e)
        codeStorage.remove()
        authStorage.remove()
        // 继续走下面的路径
      }
    }

    // 路径 2: 缓存有 code，用 code 换社群用户信息
    const cachedCode = codeStorage.get()
    if (cachedCode) {
      try {
        await loginWithCode(cachedCode, state)
        return
      } catch (e) {
        console.warn("[useJTLiveLogin] code 登录失败，尝试商城 Token 路径:", e)
        codeStorage.remove()
        // 继续走商城 Token 路径
      }
    }

    // 路径 3: 商城 Token → getMallUserInfo
    await loginWithMallToken(state)
  }

  /**
   * 使用小程序登录 code 换取社群用户信息
   */
  async function loginWithCode(code: string, state?: string) {
    const loginParams: GetUserInfoParams = {
      type: "wx",
      appId: userStore.officialState.appId,
      code,
    }

    const scene = (userStore.officialState as any)?.scene
    if (scene === DPScene.Course) {
      loginParams.stateType = "course"
      loginParams.state = state || userStore.officialState.state
    } else if (scene === DPScene.MemberSignup) {
      loginParams.stateType = "link"
      loginParams.state = state || userStore.officialState.state
    } else if (scene === DPScene.DealerSignup || scene === DPScene.MgrSignup) {
      loginParams.stateType = "notVerify"
    }

    const resp = await getWXUserInfo(loginParams)
    await afterLogin(resp)
  }

  /**
   * 使用商城 Token 换取社群用户信息
   *
   * @description
   * Token 过期时自动重新获取商城 Token 并重试。
   */
  async function loginWithMallToken(state?: string) {
    await ensureMallToken()

    const currentState = state || userStore.officialState.state || ""
    const currentScene = userStore.officialState.scene ?? DPScene.Course

    const loginParams: GetUserInfoParams = {
      type: "wx",
      appId: userStore.officialState.appId,
      token: storeUserInfo.token,
    }

    if (currentScene === DPScene.Course) {
      loginParams.stateType = "course"
      loginParams.state = currentState
    } else if (currentScene === DPScene.MemberSignup) {
      loginParams.stateType = "link"
      loginParams.state = currentState
    } else if (currentScene === DPScene.DealerSignup || currentScene === DPScene.MgrSignup) {
      loginParams.stateType = "notVerify"
    }

    try {
      const resp = await getMallUserInfo(loginParams)
      await afterLogin(resp)
    } catch (e) {
      // 商城 Token 过期，刷新后重试
      const msg = e instanceof Error ? e.message : String(e)
      if (isTokenExpiredError(msg)) {
        console.warn("[useJTLiveLogin] 商城 Token 已过期，重新获取")
        storeUserInfo.setToken(null)
        await ensureMallToken()
        loginParams.token = storeUserInfo.token
        const resp = await getMallUserInfo(loginParams)
        await afterLogin(resp)
      } else {
        throw e
      }
    }
  }

  /**
   * 判断是否为 Token 过期相关错误
   */
  function isTokenExpiredError(message: string): boolean {
    return /令牌|token|Token|失效|过期/.test(message)
  }

  // ---------------------------------------------------------------------------
  // 3. 登录后跳转
  // ---------------------------------------------------------------------------

  /**
   * 登录后跳转（直播走原生 JTLive，录播走 Demo）
   *
   * @description
   * 根据 playType 区分处理：
   * - playType == 1（直播）→ 跳 JTLive 原生直播页面
   * - playType != 1（录播/伪直播）→ 跳 Demo 课程详情页
   */
  async function handleAfterLogin() {
    try {
      let isAllowDrainageFlag = true
      let isDPMode = false
      try {
        isDPMode = userStore.officialState.isDPMode
      } catch {
        isDPMode = false
      }

      if (!isDPMode) {
        try {
          const resp = await isAllowDrainage()
          isAllowDrainageFlag = resp === "true"
        } catch {
          isAllowDrainageFlag = true
        }
      }

      const isMessage =
        userStore.officialState.officalAuthMap?.config?.isMessage ||
        userStore.officialState?.isMessage ||
        false

      // 课程场景
      if (userStore.officialState.scene === DPScene.Course) {
        const courseDto = userStore.officialState.courseDto || {}
        const isLive = courseDto.playType === 1

        // 检查是否需要补充头像/昵称
        if (
          !isMessage &&
          userStore.userInfo?.avatarImg === DEFAULT_AVATAR
        ) {
          navigateTo({
            url: RouteName.SupplementaryInfo,
            props: {
              isStoreLive: isLive ? 1 : 0,
              isDemo:
                (userStore.userInfo.dealerId &&
                  userStore.userInfo.groupMgrId &&
                  userStore.userInfo.groupMgrId !== "1000") ||
                isAllowDrainageFlag
                  ? 1
                  : 0,
            },
          })
          return
        }

        // 权限检查
        const hasPermission =
          (userStore.userInfo.dealerId &&
            userStore.userInfo.groupMgrId &&
            userStore.userInfo.groupMgrId !== "1000") ||
          isAllowDrainageFlag

        if (!hasPermission) {
          uni.showToast({ title: "您当前无权限观看该内容", icon: "none" })
          codeStorage.remove()
          errorInfoRef.value = "您当前无权限观看该内容"
          return
        }

        if (isLive) {
          // ── 直播：跳原生 JTLive ──
          const liveId = courseDto.id
          const actualState = userStore.officialState.state
          const state = isWebCourseState(actualState)
            ? actualState
            : userStore.miniProgramState

          if (!state && !liveId) {
            console.error("[useJTLiveLogin] 缺少 liveId 参数")
            uni.showToast({ title: "直播参数缺失，请重试", icon: "none" })
            return
          }

          navigateTo({
            url: RouteName.JTLive,
            props: state ? { state } : { liveId },
          })
        } else {
          // ── 录播/伪直播：跳 Demo 课程详情页 ──
          navigateTo({ url: RouteName.Demo })
        }
      } else if (
        userStore.officialState.scene === DPScene.MemberSignup ||
        userStore.officialState.scene === DPScene.DealerSignup ||
        userStore.officialState.scene === DPScene.MgrSignup
      ) {
        navigateTo({ url: RouteName.Signup })
      }
    } catch (e) {
      console.error("[useJTLiveLogin] handleAfterLogin error:", e)
    }
  }

  // ---------------------------------------------------------------------------
  // 4. 兼容旧接口
  // ---------------------------------------------------------------------------

  /**
   * 短链登录（兼容旧调用方式，内部拆分为解析 + Token 获取）
   *
   * @description
   * 保持 sgLogin 名称不变，但内部流程已拆分为：
   * 1. resolveShortLinkState — 短链解析
   * 2. ensureCommunityToken — Token 获取
   */
  async function sgLogin(miniProgramState: string) {
    await resolveShortLinkState(miniProgramState)

    // 检查是否已有有效的社群用户信息
    const authStorage = createCacheStorage(CacheConfig.Token)
    const _token = authStorage.get("value")
    if (_token && userStore.token && userStore.userInfo) {
      isShowCourseDetailRef.value = true
      return
    }

    // 统一走商城 Token → 社群 Token 路径
    await loginWithMallToken(userStore.officialState.state)
    isShowCourseDetailRef.value = true
  }

  /**
   * 获取商城 Token（兼容旧接口）
   */
  async function getStoreToken() {
    await ensureMallToken()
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

  return {
    // 新接口（推荐）
    resolveShortLinkState,
    ensureCommunityToken,
    ensureMallToken,
    loginWithMallToken,
    // 兼容旧接口
    sgLogin,
    getStoreToken,
    handleAfterLogin,
    // 状态
    isShowCourseDetailRef,
    errorInfoRef,
    extractErrorMsg
  }
}
