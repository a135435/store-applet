<!--
 * @Component: PlayerErrorOverlay
 * @Description: 播放器错误覆盖层组件
 * @Features:
 *   - 显示错误提示文案
 *   - 提供刷新按钮重试播放
 *   - 区分"直播未开始"和"播放错误"两种状态
 * @Date: 2026-04-17
 * @Version: 1.0.0
-->
<template>
  <view v-if="visible" class="player-error-overlay">
    <view class="error-content">
      <!-- 错误提示文案 -->
      <!-- <view class="error-icon">
        <text class="icon-text">{{ isLiveNotStarted ? '⏰' : '⚠️' }}</text>
      </view> -->
      <view class="error-text">
        {{ '直播回放正在生成中' }}
      </view>
      <view class="error-text">
        {{ '生成后会自动播放' }}
      </view>
      <!-- 自动重试提示（静默重试进行中） -->
      <!-- <view v-if="isAutoRetrying" class="retry-hint">
        正在尝试恢复...
      </view> -->
      <!-- 刷新按钮（直播未开始时不显示） -->
      <view class="refresh-btn-wrapper">
        <button class="refresh-btn" @click="handleRefresh">
          刷新
        </button>
      </view>
      <!-- 直播未开始提示 -->
      <!-- <view v-else class="waiting-text">
        请稍后等待直播开始
      </view> -->
    </view>
  </view>
</template>

<script setup lang="ts">
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'

interface PlayerErrorOverlayProps {
  /** 显示状态 */
  visible: boolean
  /** 错误提示文案 */
  message: string
  /** 课程状态（用于判断是否为直播未开始） */
  courseStatus?: CourseStatusEnum
  /** 是否正在自动重试中 */
  isAutoRetrying?: boolean
}

const props = withDefaults(defineProps<PlayerErrorOverlayProps>(), {
  visible: false,
  message: '直播回放正在生成中',
  isAutoRetrying: false,
})

const emit = defineEmits<{
  (e: 'refresh'): void
}>()

/**
 * 刷新按钮点击
 */
function handleRefresh() {
  emit('refresh')
}
</script>

<style scoped>
.player-error-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 1);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 20;
}

.error-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx;
}

.error-icon {
  margin-bottom: 24rpx;
}

.icon-text {
  font-size: 80rpx;
}

.error-text {
  font-size: 32rpx;
  color: #fff;
  font-weight: 500;
  text-align: center;
  margin-bottom: 32rpx;
  line-height: 1.5;
}

.refresh-btn-wrapper {
  margin-top: 16rpx;
}

.refresh-btn {
  background-color: #fff;
  color: #333;
  font-size: 28rpx;
  border-radius: 48rpx;
  border: none;
  outline: none;
}

.refresh-btn:active {
  background-color: #f5f5f5;
}

.retry-hint {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.6);
  text-align: center;
  margin-top: 8rpx;
}

.waiting-text {
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.7);
  text-align: center;
  margin-top: 16rpx;
}
</style>
