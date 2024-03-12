<template>
  <van-nav-bar
      custom-style="background-color: rgba(255, 255, 255, 0);z-index: 200;
        position: fixed;
        width: 100vw;
        height:108rpx;
        top: 0rpx;"
  >
    <view slot="title">
      <text style="font-size:32rpx;line-height:102rpx;font-weight: 600">{{ title }}</text>
    </view>
    <view slot="left" @click="jumpBack">
      <van-icon name="arrow-left" style="font-size:32rpx;line-height:102rpx;color: #14232B"/>
    </view>
  </van-nav-bar>

</template>
<script setup lang="ts">
type AdverProps={
  title:String
}
const props = withDefaults(defineProps<AdverProps>(),{
  title:'标题',
})
const jumpBack = () => {
  uni.navigateBack()
}
</script>
<style scoped lang="scss">

</style>