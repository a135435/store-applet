<template>
  <web-view :src="srcRef" @message='handleMessage'></web-view>
  <view v-if="errorMsg" class="loading-container">
    {{ errorMsg }}
  </view>
</template>
<script setup lang="ts">
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { isArray, isObject } from "@/utils/isUtils";
import { CacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import {onLoad, onShareAppMessage, onShow,onHide,onUnload} from "@dcloudio/uni-app";
import { ref,onMounted } from "vue";
import { redirectTo,navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { getRandomValByRange } from "@/utils/S/commonUtils";
import { encode as base64Encode } from 'js-base64'
import { completeUserInfoV2 } from "@/services/api/S";
import { useSgLogin } from "@/hooks/S/useSgLogin";
const { handleAfterLogin, isShowCourseDetailRef, isSupplementaryUserFlow, resetSupplementaryUserFlow } = useSgLogin();
let srcRef = ref('')
const userStore = useUserStoreWithoutSetup()
const userColumn = ref('')
const isUserMsg = ref(0)
const errorMsg = ref('')
async function handleMessage(e) {
  console.log(e)
  if (isArray(e.detail.data) && e.detail.data.length) {
    const data = e.detail.data[0]
    if (data.type === 'login') {
      const codeStorage = createCacheStorage(CacheConfig.Code)
      codeStorage.set(data.code)
        if(isUserMsg.value == 1 || isSupplementaryUserFlow.value){
        // console.log('通过code请求更新数据');
        try {
          // console.log(userStore.officialState.appId,data.code,userStore.token);
          const res = await completeUserInfoV2({
            appId: userStore.officialState.appId,
            code: data.code,
          })
          await userStore.setUserInfo({
            ...userStore.userInfo,
            avatarImg: res.img,
            name: res.nickname
          });
          console.log('更新信息成功',res);
          isShowCourseDetailRef.value = true
          resetSupplementaryUserFlow()
          await handleAfterLogin()
          return
        } catch (error) {
          // uni.showToast({
          //   title: `接口 [completeUserInfoV2] 异常: ${JSON.stringify(error)}`,
          //   icon: "none",
          //   duration: 5000,
          // });
          errorMsg.value = `接口 [completeUserInfoV2] 异常: ${JSON.stringify(error)}`
          throw new Error(`接口 [completeUserInfoV2] 异常: ${JSON.stringify(error)}`)
        }finally{
          isShowCourseDetailRef.value = true
          resetSupplementaryUserFlow()
        }
      }
      redirectTo({
        url: RouteName.Check,
        props: {
          userColumn: userColumn.value,
          isUserMsg: isUserMsg.value,
        }
      })
    }
    console.log(data, 'data')
  }
}

onLoad((e)=>{
  isUserMsg.value = e.isUserMsg || 0
  userColumn.value = e.userColumn || ''
})
onHide(() => {
  errorMsg.value = ''
})

onUnload(() => {
  errorMsg.value = ''
})
// const authNameList = ['login','land','landing','auth','ashore','logon','signin','register','signup','homepage']
onShow((options) => {
  errorMsg.value = ''
  console.log('webview onShow')
  const appId = userStore.officialState.appId
  console.log(appId)
  console.log(userStore.officialState.officalAuthMap)
  if (options?.pay === 'true') {
    return;
  }
  else {
    const officalAuthMap: any = userStore.officialState.officalAuthMap
    const oauthList: string[] = isObject(officalAuthMap) ? officalAuthMap[appId] : []
    if (isArray(oauthList) && oauthList.length) {
      const oauthUrl = oauthList[getRandomValByRange(0, oauthList.length - 1)]
      // const timestamp = new Date().getTime().toString()
      // const lastDigit = parseInt(timestamp[timestamp.length - 1])
      const oauthLink = `${oauthUrl}/register.html?state=${base64Encode(JSON.stringify({
        i: appId,
        p: ``,
      }))}`
      console.log(oauthLink)
      srcRef.value = oauthLink
      return
    }
    else {
      // officialState 缺失时（例如分享卡片空 state 兜底进来）不要再拼
      // `undefined/mc?state=undefined`：那是一个纯白 web-view，用户无法自救
      const domain = userStore.officialState.subDomain || userStore.officialState.domain
      if (!domain) {
        srcRef.value = ''
        errorMsg.value = '登录信息已失效，请返回重新进入'
        return
      }
      srcRef.value = `${domain}/mc?state=${userStore.officialState.state}`
      return
    }
  }
})
</script>
<style lang="scss" scoped>
.loading-container {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background-color: rgba(0, 0, 0, 0.7);
  color: #fff;
  padding: 16rpx 24rpx;
  border-radius: 8rpx;
  font-size: 28rpx;
  text-align: center;
  word-wrap: break-word;
  z-index: 9999;
  width: 468rpx;
  max-height: 600rpx;
}
</style>