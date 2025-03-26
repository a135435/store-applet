<template>
    <web-view :src="srcRef" @message='handleMessage'></web-view>
</template>
<script setup lang="ts">
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { isArray } from "@/utils/isUtils";
import { CacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { ref,onMounted } from "vue";
import { redirectTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";

let srcRef = ref('')
const userStore = useUserStoreWithoutSetup()


function handleMessage(e){
    console.log(e)
    if(isArray(e.detail.data) && e.detail.data.length){
        const data = e.detail.data[0]
        if(data.type === 'login'){
            const codeStorage = createCacheStorage(CacheConfig.Code)
            codeStorage.set(data.code)
            redirectTo({url:RouteName.Check})
        }
    }

    // if()
}



onShow((options)=>{
    srcRef.value = `${userStore.officialState.domain}/mc?state=${userStore.officialState.state}`
})
</script>