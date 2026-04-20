<template>
  <web-view :src="srcRef" @message='handleMessage'></web-view>
  <button :open-type="state ? 'share' : ''"></button>
</template>
<script setup lang="ts">
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { isArray, isObject } from "@/utils/isUtils";
import { CacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import {onHide, onLoad, onShareAppMessage, onShow} from "@dcloudio/uni-app";
import { ref, onMounted } from "vue";
import { redirectTo, navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { encryption } from "@/utils/S/crypto";
import { getDescUrl } from "@/services/api/S";
let srcRef = ref('')
let state = ref('')
const userStore = useUserStoreWithoutSetup()
const storeUserInfo = useUserInfoStoreWithoutSetup() //商城
const userColumn = ref('')
function handleMessage(e) {
  console.log(e)
  if (isArray(e.detail.data) && e.detail.data.length) {
    const data = e.detail.data[0]
    if (data.type === 'login') {
      const codeStorage = createCacheStorage(CacheConfig.Code)
      codeStorage.set(data.code)
      redirectTo({
        url: RouteName.Check,
        props: {
          userColumn: userColumn.value,
        }
      })
    }
    console.log(data, 'data')
    if (data.type === 'pay') {
      console.log('跳转支付')
      navigateTo({
        url: RouteName.Pay,
        props: {
          orderCode: data.orderCode,
          isLiveStream: data.isLiveStream,
        }
      })
    }
    if (data.type === 'order') {
      console.log('跳转订单')
      navigateTo({
        url: RouteName.Order,
        props: {
          isLiveStream: data.isLiveStream,
        }
      })
    }
  }
}

onLoad((e) => {
  userColumn.value = e.userColumn || ''
})

// 修改分享事件，添加校验码逻辑
onShareAppMessage(() => {
  const promise = new Promise((resolve, reject) => {
    // 校验通过，执行分享
    const shareData = {
      title: userStore.officialState?.courseDto?.title,
      imageUrl: userStore.officialState?.courseDto?.img,
      path: `subPackages/S/WebView/Check?state=${userStore.miniProgramState}`,
    }
    resolve(shareData)
  })
  return { promise }
})
onHide( ()=> {
  wx.setKeepScreenOn({ keepScreenOn: false }); // 页面隐藏时关闭，节省电量
})
onShow((options) => {
  wx.setKeepScreenOn({ keepScreenOn: true });
  console.log('webview onShow')
  const appId = userStore.officialState.appId
  console.log(appId)
  state.value = ''
  console.log(userStore.officialState.officalAuthMap)
  if (options?.pay === 'true') {
    return;
  }
  let _mobile = (storeUserInfo.userInfo?.mobileEncrypt || userStore.userInfo?.encryptMobile)
    ? `${storeUserInfo.userInfo.mobileEncrypt || userStore.userInfo.encryptMobile}`
    : '';

  let _state = userStore.officialState.state
  let _token = userStore.token

  getDescUrl({
    state: _state,
    token: _token,
    mobile: _mobile,
  }).then((res) => {
    console.log('getDescUrl', res)
    srcRef.value = `${userStore.officialState.subDomain ? userStore.officialState.subDomain : userStore.officialState.domain}/c?desc=${res.key}`
    state.value = _state
  }).finally(() => {
    console.log('finally')
  })

})
</script>