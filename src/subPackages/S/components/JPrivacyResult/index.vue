<template>
  <!-- 隐私结果页面：用于会员审核状态下的统一提示页面 -->
  <view class="privacy-result-wrapper">
    <view class="result-content">
      <!-- 红色圆圈X图标 -->
      <view class="error-icon">
        <text class="icon-x">×</text>
      </view>
      <!-- 提示文字 -->
      <view class="result-text">作品设置隐私，无法查看</view>
    </view>
  </view>
</template>

<script setup lang="ts">
// 隐私结果组件：当用户处于审核状态或无权限时显示
</script>

<style scoped lang="less">
.privacy-result-wrapper {
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 200rpx;
  background-color: #fff;
  box-sizing: border-box;
}

.result-content {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.error-icon {
  width: 160rpx;
  height: 160rpx;
  border-radius: 50%;
  border: 6rpx solid #ff4d4f;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 40rpx;
}

.icon-x {
  font-size: 100rpx;
  color: #ff4d4f;
  font-weight: 400;
  line-height: 1;
}

.result-text {
  font-size: 32rpx;
  color: #333;
  text-align: center;
}
</style>
