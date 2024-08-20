<template>
  <view class='base-page'>
    <van-loading v-if='isLoadingRef' type="spinner" style="position: absolute;top:50%;left: 50%;transform: translate(-50%,-50%);"/>
    <template v-else-if="!isLoadingRef && !userInfo['jtOrderCode']">
      <van-nav-bar :customStyle="customStyle"
      >
        <view slot="left" @click="_navigateBack">
          <van-icon name="arrow-left" size="40rpx" custom-style="color: #000000"/>
        </view>
      </van-nav-bar>
      <van-empty style="position: absolute;top:50%;left: 50%;transform: translate(-50%,-50%);" :image="LoginBackground">
        <template slot="description">
          <span style="white-space: nowrap;">暂无查看权限</span>
        </template>
      </van-empty>
    </template>
  </view>
</template>

<script setup lang="ts">
import LoginBackground from "@/static/images/order/access_denied.png"
import {onLoad, onShow} from '@dcloudio/uni-app';
import {computed, ref} from "vue";
import userRectInfo from "@/hooks/useRectInfo";
import {navigateBack, redirectTo, switchTab} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import {getLoginCode} from "@/utils/wxSdkUtils/account";
import {useUserInfoStoreWithoutSetup} from "@/stores/modules/user";
import {accountjtLogin} from "@/services/api/account";
const { getRectSizeInfo, rectInfo } = userRectInfo()
const userStore = useUserInfoStoreWithoutSetup();
const customStyle = computed(() => {
  return `
  background-color: transparent;
  z-index: 200;
  position: fixed;
  width: 100vw;
  padding-top: ${rectInfo.value.mTSize}px;
  top: -20rpx`
})
const isLoadingRef = ref(true)
const orderCode = ref('')
let userInfo = null
function _navigateBack(){
  navigateBack({
    fail: () => {
      switchTab({
        url: RouteName.Home
      })
    }
  })
}

onLoad(async e => {
  orderCode.value = e.orderCode
  try {
    const _loginCode = await getLoginCode()
    userInfo = await accountjtLogin({code:_loginCode,orderCode:orderCode.value})
    loginSuccess()
  }
  catch (e) {
    userStore.setToken(null)
    uni.showToast({
      title: `${e}，请刷新后重试`,
      icon: "none",
    });
  }
})

function loginSuccess(){
  isLoadingRef.value = false
  userStore.setUserInfo(userInfo)
  userStore.setToken(userInfo.token)
  if (userInfo['jtOrderCode']){
    setTimeout(()=>{
      redirectTo({
        url: RouteName.OrderDetail,
        props: {
          orderCode:orderCode.value,
        }
      })
    },1000)
  }
}

</script>

<style lang='scss' scoped>
.base-page {
  width: 100vw;
  height: 100vh;
  box-sizing: border-box;
  background-color: #FFFFFF;
  background-repeat: no-repeat;
  background-size: 100vw;
  text-align: center;
  .loginImg{
    position: fixed;
    top: 354rpx;
    margin: 0 auto;
    width: 100vw;
  }
  .title-wrapper{
    text-align: left;
    margin-top: 32rpx;
    font-weight: 400;
    font-size: 28rpx;
    color: #666666;
    line-height: 33rpx;
    font-style: normal;
    text-transform: none;
  }
  .btn-wrapper {
    position: fixed;
    top: 808rpx;
    width: calc(100vw - 144rpx);
    margin: 0 72rpx;
  }
}
.content{
  color: #666666;
  padding: 20rpx 20rpx 48rpx 20rpx;
  .tip{
    text-align: left;
    font-size: 28rpx;
    margin: 0 20rpx 50rpx;
  }
}
.message-box {
  position: relative;
  padding: 12rpx 24rpx;
  border-radius: 4rpx;
  font-weight: 400;
  font-size: 24rpx;
  line-height: 32rpx;
  text-align: left;
  font-style: normal;
  text-transform: none;
  background-color: #333333;
  color:#FFFFFF;
  right: 16rpx;
  display: inline-block;
  float: left;
  .triangle {
    position: absolute;
    top: -16rpx;
    width: 0; height: 0;
    border-bottom: 16rpx solid #333333;
    border-left: 10rpx solid transparent;
    border-right: 10rpx solid transparent;
  }
}

::v-deep .checkbox-index--van-checkbox{
  align-items: unset !important;
}
::v-deep .checkbox-index--van-checkbox__label{
  padding-left: 4rpx;
}
::v-deep .checkbox-index--van-checkbox__icon--round{
  margin-top: 4rpx;
}
::v-deep .van-hairline--bottom:after{
  border-bottom-width: 0;
}
</style>
