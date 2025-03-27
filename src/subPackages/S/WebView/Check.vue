<template>
    <View style="height:100vh;width:100vw;display: flex;justify-content: center;align-items: center;">
        <van-loading />
        <OpenLoginDialog></OpenLoginDialog>
    </View>
   
</template>
<script setup lang="ts">
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { CacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import { navigateTo,switchTab } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { ref,onMounted, nextTick } from "vue";
import { getWXUserInfo, isAllowDrainage } from "@/services/api/S";
import { afterLogin } from "@/utils/S/accountUtils";
import { useOpenLoginDialog } from "@/components/S/OpenLoginDialog/hooks/useOpenLoginDialog";
import { onShow, onLoad } from "@dcloudio/uni-app";
import OpenLoginDialog from "@/components/S/OpenLoginDialog/index.vue"

import { randomSleep } from "@/utils/S/commonUtils";
const userStore = useUserStoreWithoutSetup()
const { changeOpenLoginDialogShow } = useOpenLoginDialog()

// onShow(async()=>{
//     const codeStorage = createCacheStorage(CacheConfig.Code)
//     const code = codeStorage.get()
//     const { changeOpenLoginDialogShow } = useOpenLoginDialog()
//     if(code){
//         try {
//             const loginParams = {
//                 type: 'wx',
//                 appId: userStore.officialState.appId,
//                 code: code,
//                 stateType: 'course',
//                 state: userStore.officialState.state
//             }
//             randomSleep(100,300)
//             const resp = await getWXUserInfo(loginParams)
//             afterLogin(resp)
           
//             let isAllowDrainageFlag = false
//             try {
//                 const resp = await isAllowDrainage()
//                 isAllowDrainageFlag = resp === 'true' ? true : false
//             }
//             catch (e) {
//                 isAllowDrainageFlag = false
//             }
//             if ((resp.dealerId && resp.groupMgrId && resp.groupMgrId !== '1000') || isAllowDrainageFlag) {
//                 changeOpenLoginDialogShow(true)
                
//             }
//             else{
//                 codeStorage.remove()
//                 changeOpenLoginDialogShow(false)
//                 navigateTo({
//                     url: RouteName.Home,
//                 });
//             }
//         }
//         catch(e){
//             codeStorage.remove()
//             uni.showToast({
//                 title: `err:${e}`,
//                 icon: "none",
//             });
//             console.log(e, "登录失败");
//             changeOpenLoginDialogShow(false)
//             navigateTo({
//                 url: RouteName.Home,
//             });
//         }
//     }
//     else{
//         navigateTo({
//             url: RouteName.SWebView,
//         });
//     }
// })


onLoad(async(e)=>{
    console.log(e,'e');
    
    if (e.type === 'appletLogin') {
        changeOpenLoginDialogShow(true)
        return
    }
    const codeStorage = createCacheStorage(CacheConfig.Code)
    const code = codeStorage.get()
    if(code){
        try {
            const loginParams = {
                type: 'wx',
                appId: userStore.officialState.appId,
                code: code,
                stateType: 'course',
                state: userStore.officialState.state
            }
            randomSleep(100,300)
            const resp = await getWXUserInfo(loginParams)
            afterLogin(resp)
           
            let isAllowDrainageFlag = false
            try {
                const resp = await isAllowDrainage()
                isAllowDrainageFlag = resp === 'true' ? true : false
            }
            catch (e) {
                isAllowDrainageFlag = false
            }
            if ((resp.dealerId && resp.groupMgrId && resp.groupMgrId !== '1000') || isAllowDrainageFlag) {
                changeOpenLoginDialogShow(true)
                
            }
            else{
                codeStorage.remove()
                changeOpenLoginDialogShow(false)
                navigateTo({
                    url: RouteName.Home,
                });
            }
        }
        catch(e){
            codeStorage.remove()
            uni.showToast({
                title: `err:${e}`,
                icon: "none",
            });
            console.log(e, "登录失败");
            changeOpenLoginDialogShow(false)
            navigateTo({
                url: RouteName.Home,
            });
        }
    }
    else{
        navigateTo({
            url: RouteName.SWebView,
        });
    }
})

</script>