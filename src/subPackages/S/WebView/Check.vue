<template>
    <View 
        class="onboarding-wrapper"
        :style="isShowCourseDetailRef?
            {'background-image':`url(${userStore.officialState.courseDto.shareBaseImg})`} :
            { 'background': `#fff`,}
        ">
        <van-loading v-if="!isShowCourseDetailRef" vertical>
          <p style="word-break: break-all;">{{ errorInfoRef }}</p>
        </van-loading>
        <view v-else class='blur-wrapper'></view>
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
import { onShow } from "@dcloudio/uni-app";
import OpenLoginDialog from "@/components/S/OpenLoginDialog/index.vue"

import { randomSleep } from "@/utils/S/commonUtils";
const userStore = useUserStoreWithoutSetup()
const isShowCourseDetailRef = ref(false)
const errorInfoRef = ref<string | null>('正在加载中...');
onShow(async()=>{
    isShowCourseDetailRef.value = false
    const codeStorage = createCacheStorage(CacheConfig.Code)
    const code = codeStorage.get()
    const { changeOpenLoginDialogShow } = useOpenLoginDialog()
    changeOpenLoginDialogShow(false)
    if(code){
        try {
            const loginParams = {
                type: 'wx',
                appId: userStore.officialState.appId,
                code: code,
                stateType: 'course',
                state: userStore.officialState.state
            }
            randomSleep(100,150)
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
                isShowCourseDetailRef.value = true
                // changeOpenLoginDialogShow(true)
                navigateTo({
                    url: RouteName.Demo,
                });
            }
            else{
                codeStorage.remove()
                changeOpenLoginDialogShow(false)
                errorInfoRef.value = '您当前无权限观看该内容';
                // navigateTo({
                //     url: RouteName.Home,
                // });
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
            errorInfoRef.value = `登录异常，请刷新小程序重试:${e}`;
            // navigateTo({
            //     url: RouteName.Home,
            // });
        }
    }
    else{
        navigateTo({
            url: RouteName.SWebView,
        });
    }
})

</script>
<style lang="less" scoped>
    .onboarding-wrapper{
        background-repeat: no-repeat;
        background-position: center; 
        background-size: contain; 
        height: 100vh;
        width:100vw;
        display:flex;
        justify-content:center;
        align-items:center;
    }
    .blur-wrapper{
        width:100%;
        height:100%;
        // padding-top: 24%;
        background-color: rgba(153,153,153,0.7);
        display: flex;
        justify-content: center;
        align-items: center;
        box-sizing: border-box;
        -webkit-backdrop-filter: blur(10px);
        backdrop-filter: blur(10px);
    }

</style>