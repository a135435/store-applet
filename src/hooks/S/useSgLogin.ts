
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/S/cache/config";
import {navigateTo, switchTab} from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import {
  getActualState,
  getIsOpenMallAuth,
  getMallUserInfo,
  getOfficialState,
  getWXUserInfo,
  isAllowDrainage
} from "@/services/api/S";
import {DPScene, getDPStateDetail} from "@/services/api/S/dp";
import { isNullStringOrNullOrUnDef, isObject } from "@/utils/isUtils";
import {useUserStoreWithoutSetup} from "@/stores/S/user";
import {getLoginCode} from "@/utils/wxSdkUtils/account";
import {accountLogin} from "@/services/api/account";
import {useUserInfoStoreWithoutSetup} from "@/stores/modules/user";
import {randomSleep} from "@/utils/S/commonUtils";
import {afterLogin} from "@/utils/S/accountUtils";
import {ref} from "vue";
const isShowCourseDetailRef = ref(false)
export function useSgLogin() {
  const userStore = useUserStoreWithoutSetup()
  const codeStorage = createCacheStorage(CacheConfig.Code)
  // 商城用户信息
  const storeUserInfo = useUserInfoStoreWithoutSetup()
  const errorInfoRef = ref<string | null>('正在加载中...');
  const sgLogin = async (miniProgramState: string) => {
    console.log('sgLogin', miniProgramState);
    try {
      if (!miniProgramState) {
        throw new Error('no state')
      }
      else {
        userStore.setMiniProgramState(miniProgramState)
        const SaStorage = createCacheStorage(CacheConfig.SApi)
        const splitArray = miniProgramState.split('_')
        if (miniProgramState.startsWith('QrLink_')) {
          const {scene,state,settingJson:{api,m,subDomain,...officalAuthMap},qwCode,relationJumpAppletJson,csNo} = await getDPStateDetail(miniProgramState)
          const dpStorage = createCacheStorage(CacheConfig.DPConfig)
          console.log('data===>', {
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
          });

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
        }
        else {
          if (splitArray[1]) {
            SaStorage.set(splitArray[1])
          }
        }
      }
      try {
        await convertActualState(miniProgramState)
        // if(userStore.token && userStore.userInfo){
        try {
          await getStoreToken()
          const result = await getIsOpenMallAuth();
          if (result.value === 'false' || !result.value) {
            isShowCourseDetailRef.value = true
            return
          }
          const loginParams = {
            type: 'wx',
            appId: userStore.officialState.appId,
            token: storeUserInfo.token,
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
          const resp = await getMallUserInfo(loginParams)
          await randomSleep(100, 150)
          await afterLogin(resp)
          await randomSleep(100, 150)
          isShowCourseDetailRef.value = true
        }catch (e) {
          console.log("====静默登录异常前往授权===")
          console.log(e)
          isShowCourseDetailRef.value = false
          navigateTo({
            url: RouteName.SWebView,
          });
        }
      }
      catch (e) {
        return Promise.reject(e);
        console.log('e=================', e);

      }

    }
    catch (e) {
       return Promise.reject(e);
      console.log('e2=================', e);
    }
  }
  async function handleAfterLogin() {
    try {
      const userStore = useUserStoreWithoutSetup();
      let isAllowDrainageFlag = true
      let isDPMode = false
      try {
        isDPMode = userStore.officialState.isDPMode
      }
      catch (e) {
        isDPMode = false
      }
      if (!isDPMode) {
        try {
          const resp = await isAllowDrainage()
          isAllowDrainageFlag = resp === 'true' ? true : false
        }
        catch (e) {
          isAllowDrainageFlag = true
        }
      }
      else {
        isAllowDrainageFlag = true
      }
      if(userStore.officialState.scene == DPScene.Course){
        if (userStore.officialState.courseDto && userStore.officialState.courseDto.playType == 1) {
          navigateTo({
            url: RouteName.StoreLive,
          });
        } else if ((userStore.userInfo.dealerId && userStore.userInfo.groupMgrId && userStore.userInfo.groupMgrId !== '1000') || isAllowDrainageFlag) {
          navigateTo({
            url: RouteName.Demo,
          });
        }
        else {
          uni.showToast({
            title: `您当前无权限观看该内容`,
            icon: "none",
          });
          codeStorage.remove()
          // changeOpenLoginDialogShow(false)
          errorInfoRef.value = '您当前无权限观看该内容';
          // navigateTo({
          //     url: RouteName.Home,
          // });
        }
      }
      else if(userStore.officialState.scene == DPScene.MemberSignup || userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup){
        navigateTo({
          url: RouteName.Signup,
        });
        return
      }
    }
    catch (e) {

    }
  }
  async function getStoreToken() {
    try {
      const _loginCode = await getLoginCode();
      const userInfo: any = await accountLogin({
        code: _loginCode,
        sharingType: 1
      })
      storeUserInfo.setUserInfo(userInfo)
      storeUserInfo.setUnionId(userInfo.encryptUnionId)
      storeUserInfo.setToken(userInfo.token)
    } catch (error) {
      throw new Error(error)
    }
  }
  async function convertActualState(miniProgramState: string) {
    try {
      let actualStateResp
      const dpStorage = createCacheStorage(CacheConfig.DPConfig)
      if (miniProgramState.startsWith('QrLink_')) {
        const dpStorageCache = dpStorage.get() || {}
        actualStateResp = {
          isDPMode: true,
          state: dpStorageCache.state,
          domain: dpStorageCache.m,
          mixLogin: true,
          qwCode: dpStorageCache.qwCode,
          createType: isNullStringOrNullOrUnDef(dpStorageCache.qwCode) ? 'wx' : 'qw',
          scene: dpStorageCache.scene,
          officalAuthMap: dpStorageCache.officalAuthMap || {},
          subDomain:dpStorageCache.subDomain
        }
      }
      else if (miniProgramState.startsWith('sg_')) {
        actualStateResp = await getActualState(miniProgramState)

      }
      if (actualStateResp.state == 'null' || !actualStateResp.state) {
        throw new Error('state is null')
      }
      try {
        const stateResp = await getOfficialState(actualStateResp.state)
         if(!isObject(stateResp)){
                uni.showToast({
                  title:  "课程已过期，请重新生成",
                  icon: "none",
                });
                return Promise.reject("课程已过期，请重新生成");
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
          listColumnName:userStore.officialState.listColumnName,
          domain: userStore.officialState.domain,
          ...actualStateResp
        }
        userStore.setOfficialState(totalState);
        userStore.setCourseState(actualStateResp.state);
        return totalState
      }
      catch (e) {
        uni.showToast({
          title: e || "转换实际state失败",
          icon: "none",
        });
        throw new Error('get official state error')
      }
    }
    catch (e) {
      uni.showToast({
        title: e || "get state error",
        icon: "none",
      });
      throw new Error('get state error')
    }
  }

  return {
    sgLogin,
    getStoreToken,
    handleAfterLogin,
    isShowCourseDetailRef
  }
}
