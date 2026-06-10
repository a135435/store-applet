<template>
    <View class="onboarding-wrapper" :style="{ 'background': `#fff`, }
        ">
        <van-loading vertical>
            <p style="word-break: break-all;">{{ errorInfoRef }}</p>
        </van-loading>
        <!-- <view v-else class='blur-wrapper'></view> -->
        <!-- <OpenLoginDialog></OpenLoginDialog> -->
    </View>

</template>
<script setup lang="ts">
/**
 * Check.vue - 登录状态检查与路由守卫组件
 * 
 * 功能：根据用户进入小程序的方式（state/scene/code/token），完成登录流程并跳转到目标页面
 * 
 * 整体流程：
 * 1. 检查进入参数（options.state / options.scene）
 * 2. 如果有无需登录的参数 → 调用 sgLogin 完成登录
 * 3. 检查本地 token 是否存在且匹配当前公众号
 * 4. 根据 token 状态选择不同的登录路径
 * 5. 登录成功后调用 handleAfterLogin() 跳转到目标页面
 * 6. 如果所有路径都未正常跳转 → 触发兜底逻辑清除缓存
 * 
 * 关键变量说明：
 * - isShowCourseDetailRef：控制页面是否显示课程详情，false 时显示错误信息
 * - errorInfoRef：错误信息显示，初始值为"正在加载中..."，正常流程会被覆盖
 * - authStorage.get("value")：社群 token（_token）
 * - authStorage.get("wxappId")：当前登录的公众号 appId（_wxappid）
 * 
 * 可能导致"正在加载中"卡住的原因：
 * 1. handleAfterLogin() 内部 navigateTo 目标页面不存在或路由未配置
 * 2. sgLogin 成功后，后续的 refreshUserInfo/handleAfterLogin 流程未正确跳转
 * 3. 所有分支都进入了 catch 但未正确设置 errorInfoRef
 * 4. scene 类型不匹配任何已知类型，导致 handleAfterLogin 抛异常但未正确处理
 */
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { CacheConfig as SCacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import { CacheConfig as MallCacheConfig } from "@/utils/cache/config";
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import {navigateBack, navigateTo, redirectTo, switchTab} from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { getLoginCode } from '@/utils/wxSdkUtils/account';
import { accountLogin } from '@/services/api/account';
import { ref, onMounted, nextTick } from "vue";
import {
  getWXUserInfo,
  isAllowDrainage,
  getOfficialState,
  refreshUserInfo,
  updateMemberIpInfo,
  completeUserInfoV2,
  getIsOpenMallAuth
} from "@/services/api/S";
import { afterLogin } from "@/utils/S/accountUtils";
// import { useOpenLoginDialog } from "../Demo/components/OpenLoginDialog/hooks/useOpenLoginDialog";
import { onShow, onLoad } from "@dcloudio/uni-app";
// import OpenLoginDialog from "@/pages/S/Demo/components/OpenLoginDialog/index.vue"
import { isObject,isString,isEmpty } from "@/utils/isUtils";
import { randomSleep } from "@/utils/S/commonUtils";
import { useSgLogin, LoginStep } from "@/hooks/S/useSgLogin";
import { DPScene } from "@/services/api/S/dp";
const { sgLogin,  getStoreToken, handleAfterLogin, isShowCourseDetailRef,extractErrorMsg} = useSgLogin({
  onStep: (step: string) => { errorInfoRef.value = step; }
});
const errorInfoRef = ref<string | null>(LoginStep.INIT);

// 社群用户信息
const userStore = useUserStoreWithoutSetup()
// 商城用户信息
const storeUserInfo = useUserInfoStoreWithoutSetup()
// const { changeOpenLoginDialogShow } = useOpenLoginDialog()
const codeStorage = createCacheStorage(SCacheConfig.Code)

onLoad(async (options) => {
    /**
     * onLoad 生命周期 - 登录状态检查与路由分发
     * 
     * 执行顺序：
     * 1. 检查 URL 参数（state/scene）→ 调用 sgLogin 完成登录
     * 2. 获取本地 token 和 wxappid
     * 3. 根据 token 状态选择登录路径：
     *    - 有 token 且匹配 → refreshUserInfo 路径
     *    - 无 token 但有 code → code 登录路径
     *    - 无 token 无 code → sgLogin(miniProgramState) 路径
     * 4. 所有路径都失败时 → 兜底清除缓存
     * 
     * 正常流程的终点：
     * - handleAfterLogin() 内部调用 navigateTo 跳转
     * - switchTab() 跳转 Tab 页面
     * - navigateTo(RouteName.SWebView) 跳转 WebView
     * 如果以上都没有执行 → errorInfoRef 保持"正在加载中..."→ 触发兜底
     */
    console.log(options,'options=====')
    errorInfoRef.value = LoginStep.PARSE_PARAM
    try { // 顶层 try/catch 兜底：防止未捕获的同步异常导致 errorInfoRef 永远停留在"正在加载中..."
    // ========== 分支 1: 通过分享链接进入（带 state 参数）==========
    // 触发场景：用户通过微信群/朋友圈分享的链接打开小程序
    // state 格式：sg_{项目标识}_{编码后的state} 或 QrLink_{dpState}
    // sgLogin 内部完成：convertActualState → getStoreToken → getMallUserInfo → afterLogin
    // 注意：sgLogin 成功后不 return，需要继续往下走 refreshUserInfo + handleAfterLogin
    if (options.state) {
        try{
            await sgLogin(options.state);
            // sgLogin 成功：
            // - isShowCourseDetailRef.value = true（在 getMallUserInfo 成功后设置）
            // - 用户信息已通过 afterLogin() 写入 userStore
            // - 不 return，继续往下执行 refreshUserInfo + handleAfterLogin
        }
        catch(e){
            // sgLogin 失败的可能原因：
            // 1. state 参数为空
            // 2. getDPStateDetail 接口报错（QrLink_ 格式）
            // 3. getActualState 接口报错（sg_ 格式）
            // 4. getOfficialState 接口报错或返回非对象
            // 5. getMallUserInfo 接口报错且非 token 过期
            errorInfoRef.value = extractErrorMsg(e);
            isShowCourseDetailRef.value = false;
        }
        // sgLogin 失败 → 显示错误信息和"重新进入小程序"按钮
        if (!isShowCourseDetailRef.value){
          return  // 终止执行，页面显示 errorInfoRef
        }
    }
    
    // ========== 分支 2: 通过扫码/小程序码进入（带 scene 参数）==========
    // 触发场景：用户扫描小程序码或二维码打开小程序
    // scene 格式：
    // - sg_{项目标识}_{编码后的state}：社群分享码
    // - QrLink_{dpState}：DP 模式分享码
    // - 其他格式：不走 sgLogin，可能为普通二维码场景
    else if (options.scene) {
      if (options.scene.substring(0, 3) == "sg_" || options.scene.startsWith('QrLink_')) {
        try{
            await sgLogin(options.scene);
            // 同 state 分支，sgLogin 成功不 return
        }
        catch(e){
            errorInfoRef.value = extractErrorMsg(e);
            isShowCourseDetailRef.value = false;
        }
        if (!isShowCourseDetailRef.value){
          return  // 终止执行，页面显示 errorInfoRef
        }
      }
      // 注意：如果 scene 不是 sg_ 或 QrLink_ 开头 → 不进入 sgLogin
      // 会继续往下走，依赖 code 或 token 完成登录
    }

    const code = codeStorage.get()

    // changeOpenLoginDialogShow(false)

    const authStorage = createCacheStorage(SCacheConfig.Token);
    const _token = authStorage.get("value");
    const _wxappid = authStorage.get("wxappId");

    // debugger
    // if(options.isUserMsg == '1'){
    //   console.log('通过code请求更新数据');
    //   try {
    //     console.log(userStore.officialState.appId,code);
    //     console.log(_token,_wxappid);
        
    //     const res = await completeUserInfoV2({
    //       appId: _wxappid,
    //       code: code,
    //     })
    //     debugger
    //     console.log(res,'res')
    //     await userStore.setUserInfo({
    //       ...userStore.userInfo,
    //       avatarImg: res.img,
    //       name: res.nickname
    //     });
    //     isShowCourseDetailRef.value = true
    //     await handleAfterLogin()
    //     return
    //   } catch (error) {
    //     console.log(error)
    //     throw new Error(`接口 [completeUserInfoV2] 异常: ${JSON.stringify(error)}`)
    //   }finally{
    //     isShowCourseDetailRef.value = true
    //   }
    // }
    console.log(userStore,'userStore')
    
    // ========== 分支 3: 已有 token 且匹配当前公众号 ==========
    // 触发条件：
    // - _token 存在（用户已登录过）
    // - _wxappid == userStore.officialState.appId（token 属于当前公众号）
    // 
    // 注意：如果 sgLogin 已成功（分支1/2），validateCommunityToken 内部
    // 已调用 refreshUserInfo + afterLogin，此处只需 handleAfterLogin 跳转，
    // 无需重复 refreshUserInfo。
    // 
    // 如果没有经过 sgLogin（无 state/scene 或非短链场景），
    // 此分支是唯一的 Token 验证点，必须 refreshUserInfo。
    if (_token && _wxappid == userStore.officialState.appId) {
        try {
            // sgLogin 已验证过 Token → 跳过 refreshUserInfo，直接跳转
            if (isShowCourseDetailRef.value) {
              // 特殊场景：如果从"个人中心"入口进来（userColumn=true），直接跳转 Tab
              if (options.userColumn === 'true'){
                await switchTab({
                  url: RouteName.User,
                });
              }else{
                await handleAfterLogin()
              }
              return
            }

            // 未经 sgLogin → 必须通过 refreshUserInfo 验证 Token 有效性
            errorInfoRef.value = LoginStep.REFRESH_USER_INFO
            const resp = await refreshUserInfo()
            await afterLogin(resp)
            
            // 特殊场景：如果从"个人中心"入口进来（userColumn=true），直接跳转 Tab
            if (options.userColumn === 'true'){
              await switchTab({
                url: RouteName.User,
              });
            }else{
              // 正常场景：根据 scene 类型跳转到对应页面
              // handleAfterLogin 内部会根据 scene 跳转到：
              // - DPScene.Course → StoreLive 或 Demo
              // - DPScene.MemberSignup/DealerSignup/MgrSignup → Signup
              // - 其他 → throw Error（会导致进入下面的 catch）
              await handleAfterLogin()
              // await updateMemberIpInfo()
            }
            return  // 正常跳转后退出
        }
        catch (e) {
            // refreshUserInfo 或 handleAfterLogin 抛异常
            // 可能原因：
            // 1. token 已过期（refreshUserInfo 失败）
            // 2. 无权限观看课程（handleAfterLogin throw "您当前无权限观看该内容"）
            // 3. 未知场景类型（handleAfterLogin throw "未知的场景类型"）
            // 4. navigateTo 目标页面不存在
            console.log(e)
            
            // 清除失效的 token 和 code，准备重新登录
            codeStorage.remove()
            authStorage.remove()
            
            // 检查商城授权是否开启（带 10s 超时保护）
            errorInfoRef.value = LoginStep.CHECK_MALL_AUTH
            const result = await Promise.race([
              getIsOpenMallAuth(),
              new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: 'false' }), 10000))
            ]);
            
            // 商城授权未开启 → 直接跳转 WebView（无需商城登录）
            if (result.value === 'false' || !result.value) {
              redirectTo({
                  url: RouteName.SWebView,
              });
            }else{
              // 商城授权开启 → 尝试通过 sgLogin 重新登录
              isShowCourseDetailRef.value = false
              try{
                // 使用 miniProgramState 重新登录
                await sgLogin(userStore.miniProgramState);
                
                // sgLogin 成功 → 根据入口跳转
                if (options.userColumn === 'true'){
                  await switchTab({
                    url: RouteName.User,
                  });
                  return
                }else{
                  await handleAfterLogin()
                  return
                }
              }
              catch(e){
                // sgLogin 或 handleAfterLogin 也失败 → 显示错误
                // 可能原因：miniProgramState 无效、网络错误等
                errorInfoRef.value = extractErrorMsg(e);
              }
            }
        }



    }
    
    // ========== 分支 4 & 5: 无 token 或 token 不匹配 ==========
    // 触发条件：
    // - _token 不存在（用户未登录过）
    // - _wxappid != userStore.officialState.appId（token 属于其他公众号）
    // 
    // 子分支：
    // - 分支 4：有 code → 通过 code 登录（getWXUserInfo）
    // - 分支 5：无 code → 通过 miniProgramState 登录（sgLogin）
    else {
        // 子分支 4: 有登录 code（微信授权后获取的 code）
        // 触发场景：用户刚完成微信授权，url 中带有 code 参数
        // 注意：此处的 code 是 URL 参数中的 code，不是微信登录的 code（那个叫 loginCode）
        if (code) {
            try {
                errorInfoRef.value = LoginStep.WX_USER_INFO
                // const loginParams = {
                //     type: 'wx',
                //     appId: userStore.officialState.appId,
                //     code: code,
                //     stateType: 'course',
                //     state: userStore.officialState.state
                // }
                const loginParams = {
                    type: 'wx',
                    appId: userStore.officialState.appId,
                    code: code,
                    
                }
                if(userStore.officialState.scene == DPScene.Course){
                    loginParams.stateType = 'course'
                    loginParams['state'] = userStore.officialState.state
                }
                else if(userStore.officialState.scene == DPScene.MemberSignup){
                    loginParams.stateType = 'link'
                    loginParams['state'] = userStore.officialState.state
                }
                else if(userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup){
                    loginParams.stateType = 'notVerify'
                }
                // let resp
                // if(!isMessage && result.value === 'true'){
                //   debugger
                //   const { code,...mallLoginParams } = loginParams
                //   const params = {
                //     ...mallLoginParams,
                //     token: storeUserInfo.token
                //   }
                //   try {
                //     resp = await getMallUserInfo(params)
                //   } catch (e) {
                //     const errorMessage = e instanceof Error ? e.message : String(e)
                //     if (errorMessage.includes('令牌') || errorMessage.includes('token') || errorMessage.includes('Token') || errorMessage.includes('失效') || errorMessage.includes('过期')) {
                //       console.log('商城token已过期，重新获取token')
                //       storeUserInfo.setToken(null)
                //       await getStoreToken()
                //       params.token = storeUserInfo.token
                //       resp = await getMallUserInfo(params)
                //     } else {
                //       throw new Error(`接口 [getMallUserInfo] 异常: ${JSON.stringify(e)}`)
                //     }
                //   }
                // }else{
                // }
                await randomSleep(100, 150)
                
                // 调用 getWXUserInfo 完成社群登录
                // 可能异常：
                // 1. 接口报错（网络错误、服务器错误等）
                // 2. loginParams 参数不正确（appId 不匹配、state 无效等）
                const resp = await getWXUserInfo(loginParams)
                
                await randomSleep(100, 150)
                
                // 登录成功，更新用户信息到 userStore
                await afterLogin(resp)
                
                // 根据入口跳转到对应页面
                if (options.userColumn === 'true'){
                  // 从"个人中心"入口进来 → 跳转 Tab 页面
                  await switchTab({
                    url: RouteName.User,
                  });
                }else{
                  // 正常场景 → 根据 scene 跳转到对应页面
                  await handleAfterLogin()
                }
            }
            catch (e) {
                // code 登录失败
                // 可能原因：
                // 1. getWXUserInfo 接口报错
                // 2. afterLogin 执行异常
                // 3. handleAfterLogin 内部跳转失败
                codeStorage.remove()
                uni.showToast({
                    title: `err: ${extractErrorMsg(e)}`,
                    icon: "none",
                });
                console.log(e, "登录失败");
                // changeOpenLoginDialogShow(false)
                errorInfoRef.value = `登录异常，请刷新小程序重试: ${extractErrorMsg(e)}`;
                // navigateTo({
                //     url: RouteName.Home,
                // });
            }
        }
        else {
            // 子分支 5: 无 code 也无 token（全新用户）
            // 触发场景：
            // 1. 用户首次打开小程序，未授权登录
            // 2. 用户清除了所有缓存
            // 3. token 和 code 都失效
            
            // 检查商城授权是否开启（带 10s 超时保护，防止全新用户在此处永久卡死）
            errorInfoRef.value = LoginStep.CHECK_MALL_AUTH
            const result = await Promise.race([
              getIsOpenMallAuth(),
              new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: 'false' }), 10000))
            ]);
            if (result.value === 'false' || !result.value) {
              redirectTo({
                url: RouteName.SWebView,
              });
            }else{
              // 商城授权开启 → 尝试通过 sgLogin 登录
              // 使用之前保存的 miniProgramState（来自 options.state 或 options.scene）
              isShowCourseDetailRef.value = false
              try{
                await sgLogin(userStore.miniProgramState);
                
                // sgLogin 成功 → 根据入口跳转
                if (options.userColumn === 'true'){
                  await switchTab({
                    url: RouteName.User,
                  });
                  return
                }else{
                  await handleAfterLogin()
                  return
                }
              }
              catch(e){
                // sgLogin 或 handleAfterLogin 失败
                // 可能原因：
                // 1. miniProgramState 无效或为空
                // 2. getMallUserInfo 接口报错
                // 3. 未知场景类型
                errorInfoRef.value = extractErrorMsg(e);
              }
            }
        }
    }
    // ========== 兜底逻辑：所有路径都未正常跳转 ==========
    // 触发条件：
    // 1. errorInfoRef 仍为初始值（说明没有进入任何分支）
    // 2. 或者停留在某个加载中的中间步骤（说明异步操作卡住且超时后未被正确处理）
    const terminalStates = [
      '加载异常请点击右上角...重新进入小程序',  // 兜底自身设置的值
    ]
    const loadingKeywords = ['正在', '获取', '检查', '登录', '同步', '更新', '刷新', '跳转', '访问']
    const isTerminalState = terminalStates.some(s => errorInfoRef.value?.includes(s))
    const isLoadingState = loadingKeywords.some(kw => errorInfoRef.value?.includes(kw))
    
    if (!isTerminalState && (errorInfoRef.value === LoginStep.INIT || isLoadingState)) {
      // 清除社群用户信息及登录链条缓存
      userStore.clearLoginStatus()
      // 清除社群 additional 缓存（officialState/courseState/miniProgramState）
      const officialStateStorage = createCacheStorage(SCacheConfig.State)
      const courseStateStorage = createCacheStorage(SCacheConfig.CourseState)
      const miniProgramStateStorage = createCacheStorage(SCacheConfig.MiniProgramState)
      officialStateStorage.remove()
      courseStateStorage.remove()
      miniProgramStateStorage.remove()

      // 清除商城用户信息及缓存
      storeUserInfo.$reset()
      const mallTokenStorage = createCacheStorage(MallCacheConfig.Token)
      const mallUserInfoStorage = createCacheStorage(MallCacheConfig.UserInfo)
      const unionIdStorage = createCacheStorage(MallCacheConfig.UnionId)
      const openIdStorage = createCacheStorage(MallCacheConfig.OpenId)
      const isPaidMemberStorage = createCacheStorage(MallCacheConfig.isPaidMember)
      mallTokenStorage.remove()
      mallUserInfoStorage.remove()
      unionIdStorage.remove()
      openIdStorage.remove()
      isPaidMemberStorage.remove()

      // 清除登录 code 缓存 & 社群 token 缓存
      codeStorage.remove()
      authStorage.remove()

      errorInfoRef.value = '加载异常请点击右上角...重新进入小程序';
    }
    } catch (e) {
      console.error('onLoad 未捕获异常:', e);
      errorInfoRef.value = `加载异常: ${extractErrorMsg(e)}`;
    }
})

</script>
<style lang="less" scoped>
.onboarding-wrapper {
    background-repeat: no-repeat;
    background-position: center;
    background-size: contain;
    height: 100vh;
    width: 100vw;
    display: flex;
    justify-content: center;
    align-items: center;
}

.blur-wrapper {
    width: 100%;
    height: 100%;
    // padding-top: 24%;
    background-color: rgba(153, 153, 153, 0.7);
    display: flex;
    justify-content: center;
    align-items: center;
    box-sizing: border-box;
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
}
</style>