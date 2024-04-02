<template>
  <van-nav-bar
      :customStyle="customStyle"
  >
<!--    custom-style="background-color: rgba(255, 255, 255, 0);z-index: 200;-->
<!--    position: fixed;-->
<!--    width: 100vw;-->
<!--    height:108rpx;-->
<!--    top: 0rpx;"-->
    <view slot="title">
      <text style="font-size:32rpx;font-weight: 400">{{ title }}</text>
    </view>
    <view slot="left" @click="jumpBack">
      <van-icon name="arrow-left" style="font-size:32rpx;color: #14232B"/>
    </view>
  </van-nav-bar>

</template>
<script setup lang="ts">
/*
title:标题
scr:跳转链接
 */
import { userRectInfo } from "../../User/hooks/index"
import {onLoad} from "@dcloudio/uni-app";
import {computed} from "vue";
import { navigateBack } from '@/routes/utils/navigateUtils';
const { getRectSizeInfo, rectInfo } = userRectInfo()
type AdverProps={
  title:string
  src:string
}
const customStyle = computed(() => {
  return {
    position: 'fixed',
    width: '100vw',
    height: '108rpx',
    top: '0',
    backgroundColor: 'transparent',
    zIndex: 200,
    paddingTop: `${rectInfo.value.mTSize}px`,
    paddingBottom: `${rectInfo.value.mBSize}px`,
    paddingLeft: `${rectInfo.value.mLSize}px`,
    paddingRight:`${rectInfo.value.rectbtnWidth + (rectInfo.value.mLSize*2)}px`,
  }
})
onLoad(async () => {
  //获取头部信息
  getRectSizeInfo()
})
const props = withDefaults(defineProps<AdverProps>(),{
  title:'标题',
  src:''
})
const jumpBack = () => {
  // if (props.src){
  //   uni.navigateTo({
  //     url:props.src
  //   })
  // }else {
  //   uni.navigateBack()
  // }
  navigateBack()
}
</script>
<style scoped lang="scss">

</style>