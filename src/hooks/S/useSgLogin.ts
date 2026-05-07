
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/S/cache/config";
import { navigateTo, switchTab } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import {
  getActualState,
  getIsOpenMallAuth,
  getMallUserInfo,
  getOfficialState,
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
import { afterLogin } from "@/utils/S/accountUtils";
import { ref } from "vue";
const isShowCourseDetailRef = ref(false)
export function useSgLogin() {
  const userStore = useUserStoreWithoutSetup()
  const codeStorage = createCacheStorage(CacheConfig.Code)
  const defaultAvatarImg = 'https://thirdwx.qlogo.cn/mmopen/vi_32/5VyzJw8GtQycSjzaMvGeb1wELy5z260OYl8kXa7Mq9PicQ9gAybibFUFUAiafUDjEYiciaK8Dr2M7r6MibafZPAVbrmA/132'
  // 商城用户信息
  const storeUserInfo = useUserInfoStoreWithoutSetup()
  let configIsMessage: any = {};
  const sgLogin = async (miniProgramState: string) => {
    console.log('sgLogin', miniProgramState);
    try {
      if (!miniProgramState) {
        throw new Error('state参数为空')
      }
      else {
        userStore.setMiniProgramState(miniProgramState)
        const SaStorage = createCacheStorage(CacheConfig.SApi)
        const splitArray = miniProgramState.split('_')
        
        if (miniProgramState.startsWith('QrLink_')) {
          try {
            let dpStateDetail
            try {
              dpStateDetail = await getDPStateDetail(miniProgramState)
            } catch (e) {
              throw new Error(`接口 [getDPStateDetail] 报错: ${JSON.stringify(e)}`)
            }

            const { scene, state, settingJson: { api, m, subDomain, ...officalAuthMap }, qwCode, relationJumpAppletJson, csNo } = dpStateDetail
            configIsMessage = {...officalAuthMap}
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
          } catch (e) {
            throw e
          }
        }
        else {
          if (splitArray[1]) {
            SaStorage.set(splitArray[1])
          }
        }
      }
      try {
        const isMessage = configIsMessage?.config?.isMessage || userStore.officialState?.isMessage || false
        await convertActualState(miniProgramState)
        const authStorage = createCacheStorage(CacheConfig.Token);
        const _token = authStorage.get("value");
        if (_token && userStore.token && userStore.userInfo) {
          console.log('存在社群用户信息，直接走后续流程')
          isShowCourseDetailRef.value = true
          if(userStore.userInfo.avatarImg == defaultAvatarImg && !isMessage){
            const result = await getIsOpenMallAuth();            
            // getIsUserMsg(result.value, isMessage, userStore.userInfo.avatarImg)
            if((result.value === 'true' )){
              isShowCourseDetailRef.value = false
              navigateTo({
                url: RouteName.SWebView,
                props: {
                  isUserMsg: 1,
                }
              });
              return
            }
          }
          return
        }
        try {
          if (!storeUserInfo.token) {
            console.log('商城token为空，需要重新获取')
            await getStoreToken()
          }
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
          let resp
          try {
            resp = await getMallUserInfo(loginParams)
          } catch (e) {
            const errorMessage = e instanceof Error ? e.message : String(e)
            if (errorMessage.includes('令牌') || errorMessage.includes('token') || errorMessage.includes('Token') || errorMessage.includes('失效') || errorMessage.includes('过期')) {
              console.log('商城token已过期，重新获取token')
              storeUserInfo.setToken(null)
              await getStoreToken()
              loginParams.token = storeUserInfo.token
              resp = await getMallUserInfo(loginParams)
            } else {
              throw e
            }
          }
          await randomSleep(100, 150)
          await afterLogin(resp)
          await randomSleep(100, 150)
          isShowCourseDetailRef.value = true
          if((result.value === 'true' && !isMessage && resp.img == defaultAvatarImg)){
            isShowCourseDetailRef.value = false
            navigateTo({
              url: RouteName.SWebView,
              props: {
                isUserMsg: 1,
              }
            });
            return
          }
        } catch (e) {
          console.log("====静默登录异常前往授权===")
          console.log(e)
          throw new Error(`接口 [getMallUserInfo] 异常: ${JSON.stringify(e)}`)
        }
      }
      catch (e) {
        console.log('e=================', e);
        return Promise.reject(e);
      }

    }
    catch (e) {
      console.log('e2=================', e);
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
  async function handleAfterLogin() {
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
      // const isMessage = userStore.officialState.officalAuthMap.config?.isMessage || userStore.officialState?.isMessage || false
      // 场景匹配：scene 可能因 sessionStorage 序列化从数字变为字符串（如 1 → "1"）
      // 显式 Number() 转换确保类型一致，避免 "1" != DPScene.Course(1) 导致误入未知场景
      const sceneVal = Number(userStore.officialState.scene)
      console.log('sceneVal', sceneVal)
      if (sceneVal === DPScene.Course) {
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
          navigateTo({
            url: RouteName.StoreLive,
          });
        } else if ((userStore.userInfo.dealerId && userStore.userInfo.groupMgrId && userStore.userInfo.groupMgrId !== '1000') || isAllowDrainageFlag) {
          navigateTo({
            url: RouteName.Demo,
          });
        }
        else {
          codeStorage.remove()
          // 无权限 → throw 让调用方（Check.vue 的 onLoad）catch 并更新其 errorInfoRef
          throw new Error('您当前无权限观看该内容');
        }
      }
      else if (sceneVal === DPScene.MemberSignup || sceneVal === DPScene.DealerSignup || sceneVal === DPScene.MgrSignup) {
        navigateTo({
          url: RouteName.Signup,
        });
        return
      }
      // 场景：scene 不匹配任何已知类型（如 DPScene 未定义的值或 undefined）
      // 常见原因：scene 经 sessionStorage 序列化后类型变为字符串（如 "1" 而非数字 1）
      // 或后端返回了 DPScene 枚举以外的新场景值
      // 静默退出会导致调用方 Check.vue 的 errorInfoRef 停留在"正在加载中..."
      const rawScene = userStore.officialState?.scene
      console.error('[handleAfterLogin] 未知的场景类型:', {
        rawScene,
        typeofRawScene: typeof rawScene,
        rawSceneJSON: JSON.stringify(rawScene),
        dpCourse: DPScene.Course,
        dpMemberSignup: DPScene.MemberSignup,
        dpMgrSignup: DPScene.MgrSignup,
        dpDealerSignup: DPScene.DealerSignup,
        compareCourse: rawScene == DPScene.Course,
        compareMember: rawScene == DPScene.MemberSignup,
      })
      throw new Error(`未知的场景类型(scene): ${rawScene} (类型: ${typeof rawScene})，无法跳转`);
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
      throw (`获取商城token失败: ${JSON.stringify(error)}`)
    }
  }
  async function convertActualState(miniProgramState: string) {
    try {
      let actualStateResp
      const dpStorage = createCacheStorage(CacheConfig.DPConfig)
      const dpStorageCache = dpStorage.get() || {}
      const apiInfo = dpStorageCache.api || '未知API'

      if (miniProgramState.startsWith('QrLink_')) {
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
        try {
          actualStateResp = await getActualState(miniProgramState)
        } catch (e) {
          throw new Error(`接口 [getActualState] 报错: ${JSON.stringify(e)}，API: ${apiInfo}`)
        }

      }
      else {
        throw new Error(`无效的state格式，API: ${apiInfo}`)
      }

      if (!actualStateResp) {
        throw new Error(`获取actualState失败，API: ${apiInfo}`)
      }

      if (actualStateResp.state == 'null' || !actualStateResp.state) {
        throw new Error(`state值为空，API: ${apiInfo}`)
      }

      try {
        let stateResp
        try {
          stateResp = await getOfficialState(actualStateResp.state)
        } catch (e) {
          throw new Error(`接口 [getOfficialState] 报错: ${JSON.stringify(e)}，API: ${apiInfo}`)
        }

        if (!isObject(stateResp)) {
          uni.showToast({
            title: "课程已过期，请重新生成",
            icon: "none",
          });
          return Promise.reject(`课程已过期，请重新生成，API: ${apiInfo}`);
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
          listColumnName: userStore.officialState.listColumnName,
          domain: userStore.officialState.domain,
          isMessage: dpStorageCache?.officalAuthMap?.config?.isMessage || false,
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
        throw e
      }
    }
    catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      uni.showToast({
        title: errorMessage || "获取state失败",
        icon: "none",
      });
      throw new Error(`获取state失败: ${errorMessage}`)
    }
  }

  return {
    sgLogin,
    getStoreToken,
    handleAfterLogin,
    isShowCourseDetailRef
  }
}
