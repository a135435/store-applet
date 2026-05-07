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
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { CacheConfig as SCacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import { CacheConfig as MallCacheConfig } from "@/utils/cache/config";
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import {navigateBack, navigateTo, switchTab} from "@/routes/utils/navigateUtils";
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
import { useSgLogin } from "@/hooks/S/useSgLogin";
import { DPScene } from "@/services/api/S/dp";
const { sgLogin,  getStoreToken, handleAfterLogin, isShowCourseDetailRef} = useSgLogin();
const errorInfoRef = ref<string | null>('正在加载中...');
// 社群用户信息
const userStore = useUserStoreWithoutSetup()
// 商城用户信息
const storeUserInfo = useUserInfoStoreWithoutSetup()
// const { changeOpenLoginDialogShow } = useOpenLoginDialog()
const codeStorage = createCacheStorage(SCacheConfig.Code)

onLoad(async (options) => {
    console.log(options,'options=====')
    try { // 顶层 try/catch 兜底：防止未捕获的同步异常导致 errorInfoRef 永远停留在"正在加载中..."
    if (options.state) {
        try{
            await sgLogin(options.state);
        }
        catch(e){
            errorInfoRef.value = `${e}`;
            isShowCourseDetailRef.value = false;
        }
        if (!isShowCourseDetailRef.value){
          return
        }

    }else if (options.scene) {
      if (options.scene.substring(0, 3) == "sg_" || options.scene.startsWith('QrLink_')) {
        try{
            await sgLogin(options.scene);
        }
        catch(e){
            errorInfoRef.value = `${e}`;
            isShowCourseDetailRef.value = false;
        }
        if (!isShowCourseDetailRef.value){
          return
        }
      }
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
    if (_token && _wxappid == userStore.officialState.appId) {
        try {
            const resp = await refreshUserInfo()
            await afterLogin(resp)
            // await updateMemberIpInfo()
            if (options.userColumn === 'true'){
              await switchTab({
                url: RouteName.User,
              });
            }else{
              await handleAfterLogin()
              // await updateMemberIpInfo()
            }
            return
        }
        catch (e) {
            console.log(e)
            codeStorage.remove()
            authStorage.remove()
            const result = await getIsOpenMallAuth();
            if (result.value === 'false' || !result.value) {
              navigateTo({
                  url: RouteName.SWebView,
              });
            }else{
              isShowCourseDetailRef.value = false
              try{
                await sgLogin(userStore.miniProgramState);
                if (options.userColumn === 'true'){
                  await switchTab({
                    url: RouteName.User,
                  });
                  // 场景：refreshUserInfo 异常后重试 sgLogin 成功且已 switchTab
                  // 如果 switchTab 未生效（如页面配置问题），下方兜底会捕获
                  return
                }else{
                  await handleAfterLogin()
                  // 场景：refreshUserInfo 异常后重试 sgLogin + handleAfterLogin 均成功
                  // handleAfterLogin 内部应已 navigateTo，若未跳转则可能是静默成功
                  return
                }
              }
              catch(e){
                // 场景：refreshUserInfo 失败清除 token 后，重试 sgLogin 或 handleAfterLogin 抛异常
                errorInfoRef.value = `${e}`;
              }
            }
        }



    }
    else {
        // const isMessage = userStore.officialState.officalAuthMap.config?.isMessage || userStore.officialState?.isMessage || false
        // let result;
        // if(!isMessage){
        //   result = await getIsOpenMallAuth();
        // }
        if (code) {
            try {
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
                const resp = await getWXUserInfo(loginParams)
                await randomSleep(100, 150)
                await afterLogin(resp)
                if (options.userColumn === 'true'){
                  await switchTab({
                    url: RouteName.User,
                  });
                }else{
                  await handleAfterLogin()
                }
            }
            catch (e) {
                codeStorage.remove()
                uni.showToast({
                    title: `err:${e}`,
                    icon: "none",
                });
                console.log(e, "登录失败");
                // changeOpenLoginDialogShow(false)
                errorInfoRef.value = `登录异常，请刷新小程序重试:${e}`;
                // navigateTo({
                //     url: RouteName.Home,
                // });
            }
        }
        else {
            const result = await getIsOpenMallAuth();
            if (result.value === 'false' || !result.value) {
              navigateTo({
                url: RouteName.SWebView,
              });
            }else{
              isShowCourseDetailRef.value = false
              try{
                await sgLogin(userStore.miniProgramState);
                if (options.userColumn === 'true'){
                  await switchTab({
                    url: RouteName.User,
                  });
                  // 场景：无 code 无 token，通过 sgLogin 完成登录后 switchTab
                  return
                }else{
                  await handleAfterLogin()
                  // 场景：无 code 无 token，sgLogin + handleAfterLogin 均成功
                  // handleAfterLogin 内部应已 navigateTo
                  return
                }
              }
              catch(e){
                // 场景：无 code 无 token 路径下 sgLogin 或 handleAfterLogin 抛异常
                errorInfoRef.value = `${e}`;
              }
            }
        }
    }
    // 常见原因：handleAfterLogin 内部 navigateTo 目标页面不存在/路由未配置
    // 或 sgLogin 成功后二次流程（refreshUserInfo/handleAfterLogin）正常结束但无跳转
    if (errorInfoRef.value === '正在加载中...') {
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
      errorInfoRef.value = `加载异常: ${e}`;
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