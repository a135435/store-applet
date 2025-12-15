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

export function useSgLogin(){
    const userStore = useUserStoreWithoutSetup()
    async function sgLogin(miniProgramState: string){
        console.log('sgLogin',miniProgramState);
        try{
            if(!miniProgramState){                
              throw new Error('no state')
            }
            else{              
              userStore.setMiniProgramState(miniProgramState)
              const SaStorage = createCacheStorage(CacheConfig.SApi)
              const splitArray = miniProgramState.split('_')
              if(miniProgramState.startsWith('QrLink_')){
                const {scene,state,settingJson:{api,m,...officalAuthMap},qwCode,relationJumpAppletJson} = await getDPStateDetail(miniProgramState)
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
          if(miniProgramState.startsWith('QrLink_')){
            const dpStorage = createCacheStorage(CacheConfig.DPConfig)
            const dpStorageCache = dpStorage.get() || {}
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
            throw new Error('state is null')
          }
          try{
            const stateResp = await getOfficialState(actualStateResp.state) 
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
            throw new Error('get official state error')
          }
        }
        catch(e){
          uni.showToast({
              title: e || "get state error",
              icon: "none",
          });
          throw new Error('get state error')
        }
      }

      return {
        sgLogin
      }
}
