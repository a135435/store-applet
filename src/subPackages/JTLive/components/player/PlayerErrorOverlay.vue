<!--
 * @Component: PlayerErrorOverlay
 * @Description: 播放器错误覆盖层组件
 * @Features:
 *   - 显示错误提示文案
 *   - 提供刷新按钮重试播放
 *   - 区分"推流未就绪（轮询中）"和"播放错误"两种状态
 *   - 推流未就绪时显示等待提示，不显示刷新按钮
 *   - ✅ v2.1.2 修复：移除 debounce，直接响应 visible 变化，避免隐藏前切换内容
 * @Date: 2026-04-17
 * @Version: 2.1.2
-->
<template>
  <!-- ✅ v2.1.2 修改：移除 debounce，直接使用 shouldDisplay -->
  <!-- visible=false 时立即隐藏，避免 mode 变化导致内容先切换 -->
  <view v-if="shouldDisplay" class="player-error-overlay">
    <view class="error-content">
      <!-- 初始化未成功：等待提示 -->
      <template v-if="mode === 'stream_pending' || !hasPlaybackHistory">
        <view class="error-text">
          等待直播流准备就绪...
        </view>
      </template>

      <!-- 播放过程中出错 -->
      <template v-else>
        <view class="error-text">
          直播回放正在生成中
        </view>
        <view class="error-text">
          生成后会自动播放
        </view>
      </template>
      <!-- ✅ v2.1.2 修复：刷新按钮只在 fatal 模式下显示 -->
      <!-- 组件内部判断，不依赖外部 props 的默认值 -->
      <view v-if="shouldShowRefreshButton" class="refresh-btn-wrapper">
        <button class="refresh-btn" @click="handleRefresh">
          刷新
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface PlayerErrorOverlayProps {
  /** 显示状态（由外部 healthMonitor 状态控制） */
  visible: boolean
  /** 覆盖层模式 */
  mode?: 'none' | 'stream_pending' | 'recovering' | 'fatal'
  /** 错误提示文案 */
  message: string
  /** 是否正在自动重试中 */
  isAutoRetrying?: boolean
  /** 是否显示手动刷新按钮（外部控制） */
  showRefreshButton?: boolean
  /** ✅ 播放器是否真正在播放（playState=PLAYING 且无错误） */
  isActuallyPlaying?: boolean
  /** ✅ 画面是否已显示 */
  hasVideoFrame?: boolean
  /** ✅ 是否曾经成功播放过（区分初始化失败和播放中断） */
  hasPlaybackHistory?: boolean
}

const props = withDefaults(defineProps<PlayerErrorOverlayProps>(), {
  visible: false,
  mode: 'fatal',
  message: '直播正在调整中，请稍后',
  isAutoRetrying: false,
  showRefreshButton: true,
  isActuallyPlaying: false,
  hasVideoFrame: false,
  hasPlaybackHistory: false,
})

const emit = defineEmits<{
  (e: 'refresh'): void
}>()

// ✅ v2.1.2 修复：简化显示逻辑，移除 debounce
// visible=false 时立即隐藏，避免 mode 变化导致内容先切换
const shouldDisplay = computed(() => {
  // 1. 基础条件：visible=true 才可能显示
  if (!props.visible) return false

  // 2. STREAM_PENDING 模式强制显示（不检查播放状态）
  if (props.mode === 'stream_pending') return true

  // 3. 其他模式：播放正常时隐藏
  const isPlaybackNormal = props.isActuallyPlaying && props.hasVideoFrame
  if (isPlaybackNormal) return false

  // 4. 其他情况：显示弹层
  return true
})

// ✅ v2.1.2 新增：组件内部判断刷新按钮显示
// 只在 fatal 模式下显示刷新按钮，不依赖外部 props 默认值
const shouldShowRefreshButton = computed(() => {
  // STREAM_PENDING 模式：不显示刷新按钮（正在自动轮询）
  if (props.mode === 'stream_pending') return false
  // RECOVERING 模式：不显示刷新按钮（正在自动恢复）
  if (props.mode === 'recovering') return false
  // FATAL 模式且不在自动重试中：显示刷新按钮
  if (props.mode === 'fatal' && !props.isAutoRetrying) return true
  // 其他情况：根据外部 props 决定
  return props.showRefreshButton && props.mode === 'fatal'
})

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
