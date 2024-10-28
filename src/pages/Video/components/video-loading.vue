<template>
  <view v-if="props.loading" class="loading-box">
    <view class="loading-wrap">
      <view class="dot dot-spin">
        <view class="dot-item"></view>
        <view class="dot-item"></view>
        <view class="dot-item"></view>
        <view class="dot-item"></view>
      </view>
      <!-- 加载中 -->
      <view class="loading-text">加载中...</view>
    </view>
  </view>
</template>

<script setup lang="ts" name="Loading">
/** props */
const props = defineProps<{
    loading: boolean
}>()
</script>

<style scoped>
.loading-box {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: #000000;
}
.loading-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 98rpx;
}
.dot {
  position: relative;
  box-sizing: border-box;
  display: inline-block;
  width: 64rpx;
  height: 64rpx;
  font-size: 32rpx;
  transform: rotate(45deg);
  animation: rotate 1.2s infinite linear;
}
.dot-item {
  position: absolute;
  display: block;
  width: 24rpx;
  height: 24rpx;
  background-color: #999999;
  border-radius: 100%;
  opacity: 0.3;
  transform: scale(0.75);
  transform-origin: 50% 50%;
  animation: spin-move 1s infinite linear alternate;
}
.dot-item:nth-child(1) {
  top: 0;
  left: 0;
}
.dot-item:nth-child(2) {
  top: 0;
  right: 0;
  animation-delay: 0.4s;
}
.dot-item:nth-child(3) {
  right: 0;
  bottom: 0;
  animation-delay: 0.8s;
}
.dot-item:nth-child(4) {
  bottom: 0;
  left: 0;
  animation-delay: 1.2s;
}
.loading-text {
  font-weight: 400;
  font-size: 32rpx;
  color: #a8a8a8;
  margin-top: 24rpx;
}

@keyframes rotate {
  to {
    transform: rotate(405deg);
  }
}

@keyframes spin-move {
  to {
    opacity: 1;
  }
}
</style>
