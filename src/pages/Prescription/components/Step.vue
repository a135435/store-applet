<template>
  <view class="prescription-schedule" :style="customStyle">
    <view class="schedule-box">
      <view :class="['schedule-images',static>=1?'check':'',static==1?'checkImage':'']">
        1
      </view>
      <view>
        填写信息
      </view>
    </view>
    <view class="schedule-box images">
      <van-image
          width="112rpx"
          height="112rpx"
          fit="contain"
          src="../../../static/images/prescription/step1.png"
      />
    </view>
    <view class="schedule-box">
      <view :class="['schedule-images',static>=2?'check':'',static==2?'checkImage':'']">
        2
      </view>
      <view>
        医生开方
      </view>
    </view>
    <view class="schedule-box images">
      <van-image
          width="112rpx"
          height="112rpx"
          fit="contain"
          :src="static>=2?'../../../static/images/prescription/step1.png':'../../../static/images/prescription/step2.png'"
      />
    </view>
    <view class="schedule-box">
      <view :class="['schedule-images',static==3?'check':'',static==3?'checkImage':'']">
        3
      </view>
      <view>
        下单购买
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import userRectInfo from '@/hooks/useRectInfo'
import {onLoad} from "@dcloudio/uni-app";
import {computed} from "vue";
const { getRectSizeInfo, rectInfo } = userRectInfo()
const customStyle = computed(() => {
  return {
    top: `${rectInfo.value.mTSize + 108 + rectInfo.value.mBSize}rpx`,
  }
})
onLoad(async () => {
  //获取头部信息
  getRectSizeInfo()
})
type AdverProps={
  static:number
}
const props = withDefaults(defineProps<AdverProps>(),{
  static:1,
})
</script>

<style scoped lang="scss">
.prescription-schedule{
  position: fixed;
  display: flex;
  align-items: center;
  width: 90vw;
  padding: 0 5vw;
  height: 120rpx;
  grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
  overflow: hidden !important;
  z-index: 200;
  .schedule-box{
    width: 20%;
    .schedule-images{
      text-align: center;
      line-height: 56rpx;
      font-weight: 500;
      font-size: 32rpx;
      margin: 8rpx 8rpx 8rpx calc(50% - 32rpx);
      width: 56rpx;
      height: 56rpx;
      background-color:  #99CBFF;
      border-radius: 100%;
      color: #ECF5FF;
    }
  }
  .images{
    margin-bottom: 5%;
  }
}
.check{
  background: #4DA4FF !important;
}
.checkImage{
  line-height: 64rpx;
  border: 8rpx solid #99CBFF;
  margin: 0 8rpx 0 calc(50% - 40rpx) !important;
}
</style>