<template>
  <view class="suspend-card">
    <image :src="watchSuspendIcon" mode="aspectFit"></image>
    <view class="card-content">
      <view class="content-title">{{ computedSeconds }}</view>
      <view class="content-desc">观看{{ times }}s后获得奖励</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from "vue";
import watchSuspendIcon from "@/static/images/category/watchSuspend.png";
const props = withDefaults(
  defineProps<{
    times: number;
  }>(),
  {
    times: 0,
  }
);
const emits = defineEmits<{
  (e:'finished'):void
}>()
const countdown = ref<number>(0)
const computedSeconds = computed(() => {
  return countdown.value > 0 ? `${countdown.value}s` : '已完成';
});
//倒计时
const timer = ref<number>(null)
function changeCountDown() {
  if (countdown.value <= 0) {
    clearInterval(timer.value)
    emits('finished')
    return
  }
  countdown.value--;
}
watch(() => props.times, (newVal) => {
  countdown.value = newVal
  timer.value = setInterval(() => {
    changeCountDown();
  }, 1000);
})
onUnmounted(() => {
  console.log('卸载');
  clearInterval(timer.value)
})
</script>

<style scoped lang="scss">
.suspend-card {
  width: 104rpx;
  height: 130rpx;
  position: fixed;
  left: 32rpx;
  top: 330rpx;
  z-index: 1000;

  image {
    width: 100%;
    height: 100%;
  }

  .card-content {
    box-sizing: border-box;
    padding: 20rpx 8rpx 6rpx;
    width: 100%;
    height: 100%;
    position: absolute;
    left: 0;
    top:0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;

    .content-title {
      font-size: 24rpx;
      color: #ff6864;
    }

    .content-desc {
      font-size: 16rpx;
      color: #fff;
      text-align: center;
    }
  }
}
</style>
