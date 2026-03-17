import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { createCacheStorage } from "@/utils/S/cache/storage";
import { CacheConfig } from "@/utils/S/cache/config";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { getAuditMode, isAllowDrainage, miniAppLogin, getActualState, getOfficialState } from "@/services/api/S";
import { afterLogin } from "@/utils/S/accountUtils";
import { getLoginCode } from "@/utils/wxSdkUtils/account";
import { getDPStateDetail } from "@/services/api/S/dp";
import { isNullStringOrNullOrUnDef } from "@/utils/S/isUtils";
import {isObject} from "@/utils/isUtils";

export function useSgLogin(){
    const userStore = useUserStoreWithoutSetup()
    async function sgLogin(miniProgramState: string){
        console.log('sgLogin',miniProgramState);
        try{
            if(!miniProgramState){
                throw new Error('state参数为空')
            }
            else{              
              userStore.setMiniProgramState(miniProgramState)
              const SaStorage = createCacheStorage(CacheConfig.SApi)
              const splitArray = miniProgramState.split('_')
              if(miniProgramState.startsWith('QrLink_')){
                  try {
                      let dpStateDetail
                      try {
                          dpStateDetail = await getDPStateDetail(miniProgramState)
                      } catch (e) {
                          throw new Error(`接口 [getDPStateDetail] 报错: ${e instanceof Error ? e.message : String(e)}`)
                      }

                      const {scene,state,settingJson:{api,m,...officalAuthMap},qwCode,relationJumpAppletJson} = dpStateDetail
                      const dpStorage = createCacheStorage(CacheConfig.DPConfig)
                      dpStorage.set({
                          state,
                          api,
                          m,
                          qwCode,
                          officalAuthMap,
                          scene,
                          relationJumpAppletJson
                      })
                      SaStorage.set('dp')
                  } catch (e) {
                      throw e
                  }
              }
              else{
                if(splitArray[1]){
                  SaStorage.set(splitArray[1])
                }
              }               
            }
            
            let isAuditMode = false
            if(miniProgramState.startsWith('QrLink_')){
              isAuditMode = false
            }
            else{
              isAuditMode = await getAuditMode()
            }
            
            if(isAuditMode == 'true' || isAuditMode === true){
              throw new Error('madeFalse')
            }
            else{
              try{
                uni.showToast({
                  title: "正在处理中...",
                  icon: "none",
                });
                const totalState = await convertActualState(miniProgramState)
                if(totalState.mixLogin){
                  const authStorage = createCacheStorage(CacheConfig.Token);
                  const _token = authStorage.get("value");
                  const _wxappid = authStorage.get("wxappid");
                  if(_token && _wxappid && _wxappid === totalState.appId){
                    navigateTo({
                      url: RouteName.Check,
                    });
                  }
                  else{
                    authStorage.remove()
                    navigateTo({
                      url: RouteName.SWebView,
                    });
                  }
                  return
                }
                else{
                  try{
                    const loginCode = await getLoginCode()
                    const params = {
                      code: loginCode,
                      miniProgramState: miniProgramState
                    }
                    const resp = await miniAppLogin(params)
                    afterLogin(resp)
                    let isAllowDrainageFlag = true
                    try{
                      const resp = await isAllowDrainage()
                      isAllowDrainageFlag = resp === 'true'?true:false
                    }
                    catch(e){
                      isAllowDrainageFlag = true
                    }
                    if ((resp.dealerId && resp.groupMgrId && resp.groupMgrId !=='1000') || isAllowDrainageFlag) {
                      // changeOpenLoginDialogShow(true)
                      navigateTo({
                        url: RouteName.Demo,
                      });
                    }
                  }
                  catch(err){
                    try{
                      if (err.message.includes('madeFalse')) {
                        return
                      }
                      uni.showToast({
                        title: `登录失败:${err}`,
                        icon: "none",
                      });
                      console.log(err, "登录失败");
                    }
                    catch(e){}
                  }
                }
              }
              catch(e){}
            }
          }
          catch(e){}
    }

    async function convertActualState(miniProgramState: string) {
        try{
          let actualStateResp
            const dpStorage = createCacheStorage(CacheConfig.DPConfig)
            const dpStorageCache = dpStorage.get() || {}
            const apiInfo = dpStorageCache.api || '未知API'
            if (miniProgramState.startsWith('QrLink_')) {
            actualStateResp = {
              isDPMode:true,
              scene:dpStorageCache.scene,
              state:dpStorageCache.state,
              domain:dpStorageCache.m,
              mixLogin:true,
              qwCode:dpStorageCache.qwCode,
              createType:isNullStringOrNullOrUnDef(dpStorageCache.qwCode)?'wx':'qw',
              officalAuthMap:dpStorageCache.officalAuthMap || {}
            }
          }
          else{
            actualStateResp = await getActualState(miniProgramState)
           
          }
          if(actualStateResp.state == 'null' || !actualStateResp.state){
            throw new Error(`state值为空，API: ${apiInfo}`)
          }
          try{
            let stateResp
            try {
                stateResp = await getOfficialState(actualStateResp.state)
            } catch (e) {
                throw new Error(`接口 [getOfficialState] 报错: ${e instanceof Error ? e.message : String(e)}，API: ${apiInfo}`)
            }

            if(!isObject(stateResp)){
                uni.showToast({
                    title:  "课程已过期，请重新生成",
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
                ...actualStateResp
              }
              userStore.setOfficialState(totalState);
              userStore.setCourseState(actualStateResp.state);
              return totalState
          }
          catch(e){
            uni.showToast({
              title: e || "转换实际state失败",
              icon: "none",
            });
            throw e
          }
        }
        catch(e){
            const errorMessage = e instanceof Error ? e.message : String(e);
            uni.showToast({
                title: errorMessage || "获取state失败",
                icon: "none",
            });
            throw new Error(`获取state失败: ${errorMessage}`)
        }
      }

      return {
        sgLogin
      }
}
