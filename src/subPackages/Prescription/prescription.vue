<template>
  <view class="prescription-box">
    <Header title="医生开方"></Header>
    <Step static=2></Step>
    <view class="prescription-subject" :style="customStyle">
      <view class="chat-box left">
        <view class="chat">
          已提交处方申请
          <text class="text-src" @click="viewPres">查看</text>
        </view>
        <view class="head">
          <van-image
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              :src="userImages || '../../../static/images/prescription/defaultAvatar.png'"
          />
        </view>
      </view>
      <view class="chat-box right">
        <view class="head">
          <van-image
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              src="../../../static/images/prescription/doctor.png"
          />
        </view>
        <view class="chat">
          医生确认信息后将为你开处方单，请稍等...
        </view>
      </view>
      <view v-show="preshow" class="right" :class="{'chat-box':preshow}">
        <view class="head">
          <van-image
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              src="../../../static/images/prescription/doctor.png"
          />
        </view>
        <view class="chat">
          处方申请已取消
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">

import Step from "@/subPackages/Prescription/components/Step.vue";
import Header from "@/subPackages/Prescription/components/Header.vue";
import {computed, ref} from "vue"
import userRectInfo from '@/hooks/useRectInfo'
import {onLoad, onUnload} from "@dcloudio/uni-app";
import {PrescriptionGetRecord} from "@/services/api/prescription"
import {createCacheStorage} from "@/utils/cache/storage";
import {CacheConfig} from "@/utils/cache/config";
import { navigateTo, redirectTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
const { getRectSizeInfo, rectInfo } = userRectInfo()
const customStyle = computed(() => {
  return {
    top: `${rectInfo.value.mTSize + 248 + rectInfo.value.mBSize}rpx`,
  }
})
const id = ref<string>('')
const placeOrderKey = ref<string>('')
const preshow = ref<boolean>(false)
const time = ref<any>(null)
const userImages = ref<string>('')
// 跳转处方详情
const viewPres = ()=>{
  redirectTo({
    url: RouteName.PrescriptionDetail,
    props:{
      id:id.value
    }
  })
}
const GetPrescriptionGetRecord = (e:number) => {
  PrescriptionGetRecord(e).then(res=>{
    if (res.status == 1 || res.status == 2){
      clearInterval(time.value)
      redirectTo({
        url: RouteName.PrescriptionPlaceOrder,
        props:{
          id:encodeURIComponent(e),
          placeOrderKey:placeOrderKey.value
        }
      })
    }else if(res.status == 9){
      clearInterval(time.value)
      preshow.value = true
    }
  })
}
onLoad(async (e) => {
  id.value = e.id
  placeOrderKey.value = e.placeOrderKey
  GetPrescriptionGetRecord(e.id)
  time.value =  setInterval(function () {
    GetPrescriptionGetRecord(e.id)
  },5000)
  //获取头部信息
  getRectSizeInfo()
  const userInfoStorage = createCacheStorage(CacheConfig.UserInfo);
  userImages.value = userInfoStorage.get().img;
})
onUnload( ()=>{
  // 页面卸载时清除定时器
  clearInterval(time.value)
})
</script>


<style scoped lang="scss">

::v-deep .bar-index--van-nav-bar{
  background-color: transparent;
}
.prescription-box{
  width: 100vw;
  height: 100vh;
  z-index: -999;
  background-image: linear-gradient(to bottom, #D3E6FF, #F8F8F8);
  .prescription-subject{
    position: fixed;
    background: #F8F8F8;
    border-radius: 32rpx 32rpx 0 0;
    width: 100vw;
    height: calc(100% - 208rpx - 120rpx);
    padding: 24rpx 0 121rpx 0;
    overflow: auto;
    z-index: 200;
    .chat-box{
      display: flex;
      justify-content: space-between;
      padding-bottom: 24rpx;
      .head-right{
        width: calc(20% - 48rpx);
      }
      .chat{
        padding: 20rpx 24rpx 18rpx 24rpx;
        font-weight: 400;
        font-size: 28rpx;
        color: #333333;
        line-height: 33rpx;
        text-align: left;
        background: #FFFFFF;
        border-radius: 8rpx 8rpx 8rpx 8rpx;
        .text-src{
          padding-left: 16rpx;
          color: #1677FF;
        }
      }
    }
    .right{
      float: left;
      .chat{
        margin-right: 70rpx;
      }
    }
    .left{
      float: right;
      .chat{
        margin-left: 70rpx;
      }
    }
  }
}
</style>