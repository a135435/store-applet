<!--
 * @Component: PlayerErrorOverlay
 * @Description: 播放器错误覆盖层组件
 * @Features:
 *   - 显示错误提示文案
 *   - 提供刷新按钮重试播放
 *   - 区分"推流未就绪（轮询中）"和"播放错误"两种状态
 *   - 推流未就绪时显示等待提示 + 轮询指示器，不显示刷新按钮
 * @Date: 2026-04-17
 * @Version: 2.0.0
-->
<template>
  <view v-if="visible" class="player-error-overlay">
    <view class="error-content">
      <!-- 推流未就绪：等待提示 -->
      <template v-if="mode === 'stream_pending'">
        <view class="error-text">
          等待直播流准备就绪...
        </view>
        <!-- <view class="retry-hint">
          正在自动重连中
        </view> -->
      </template>

      <!-- <template v-else-if="mode === 'recovering'">
        <view class="error-text">
          直播回放正在生成中
        </view>
        <view class="error-text">
          生成后会自动播放
        </view>
      </template> -->

      <!-- 播放错误：刷新按钮 -->
      <template v-else>
        <view class="error-text">
          直播回放正在生成中
        </view>
        <view class="error-text">
          生成后会自动播放
        </view>
      </template>
      <view v-if="showRefreshButton" class="refresh-btn-wrapper">
        <button class="refresh-btn" @click="handleRefresh">
          刷新
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
interface PlayerErrorOverlayProps {
  /** 显示状态 */
  visible: boolean
  /** 覆盖层模式 */
  mode?: 'none' | 'stream_pending' | 'recovering' | 'fatal'
  /** 错误提示文案 */
  message: string
  /** 是否正在自动重试中 */
  isAutoRetrying?: boolean
  /** 是否显示手动刷新按钮 */
  showRefreshButton?: boolean
}

const props = withDefaults(defineProps<PlayerErrorOverlayProps>(), {
  visible: false,
  mode: 'fatal',
  message: '直播正在调整中，请稍后',
  isAutoRetrying: false,
  showRefreshButton: true,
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
  min-width: 440rpx;
  max-width: 560rpx;
  box-sizing: border-box;
  background: rgba(255, 255, 255, 1);
  border: 1px solid rgba(255, 255, 255, 1);
  border-radius: 24rpx;
  box-shadow: 0 16rpx 48rpx rgba(0, 0, 0, 0.28);
}

.error-text {
  font-size: 32rpx;
  color: #1f2937;
  font-weight: 500;
  text-align: center;
  line-height: 1.5;
}

.refresh-btn-wrapper {
  margin-top: 32rpx;
}

.refresh-btn {
  background-color: #61a0ff;
  color: #fff;
  font-size: 28rpx;
  border-radius: 48rpx;
  border: none;
  outline: none;
}

.refresh-btn:active {
  background-color: #374151;
}

.retry-hint {
  font-size: 24rpx;
  color: rgba(31, 41, 55, 0.65);
  text-align: center;
  margin-top: 8rpx;
}
</style>
