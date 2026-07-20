<!--
  直播线路切换组件

  紧跟经营信息入口右侧，点击弹出线路选择弹层。
  仅在直播模式（非回放/录播）且存在多线路时显示。
-->
<template>
  <view v-if="visible" class="stream-line-switch" :style="positionStyle" @tap.stop="openSheet">
    <text class="stream-line-switch__label">当前线路：{{ currentLabel }}</text>
    <view class="stream-line-switch__icon">
      <van-icon name="arrow-down" size="12px" color="#fff" />
    </view>
  </view>

  <view v-if="showSheet" class="stream-line-sheet-mask" :class="{ 'stream-line-sheet-mask--show': sheetVisible }" @tap.stop="closeSheet">
    <view class="stream-line-sheet" :class="{ 'stream-line-sheet--show': sheetVisible }" @tap.stop>
      <view class="stream-line-sheet__header">
        <text class="stream-line-sheet__title">切换线路</text>
      </view>
      <view
        v-for="(line, idx) in streamLines"
        :key="line.lineId"
        class="stream-line-sheet__item"
        :class="{ 'stream-line-sheet__item--active': idx === currentLineIndex }"
        @tap="handleSelect(idx)"
      >
        <text class="stream-line-sheet__item-label">{{ line.label }}</text>
        <view v-if="idx === currentLineIndex" class="stream-line-sheet__item-check" />
      </view>

      <!-- 播放格式切换（独立协议项，仅开启协议切换 + 真直播 + 多线路时显示） -->
      <view v-if="showProtocolSwitch" class="stream-line-sheet__protocol">
        <view class="stream-line-sheet__sub-title">播放格式</view>
        <view
          class="stream-line-sheet__item"
          :class="{ 'stream-line-sheet__item--active': playbackFormat === 'flv' }"
          @tap="handleSelectFormat('flv')"
        >
          <text class="stream-line-sheet__item-label">FLV（低延迟直播）</text>
          <view v-if="playbackFormat === 'flv'" class="stream-line-sheet__item-check" />
        </view>
        <view
          class="stream-line-sheet__item"
          :class="{ 'stream-line-sheet__item--active': playbackFormat === 'm3u8' }"
          @tap="handleSelectFormat('m3u8')"
        >
          <text class="stream-line-sheet__item-label">M3U8（兼容模式）</text>
          <view v-if="playbackFormat === 'm3u8'" class="stream-line-sheet__item-check" />
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { PlayerConfig } from '@/subPackages/JTLive/hooks/config'

const pageContext = useLiveRoomPageContext()

const streamLines = pageContext.streamLines
const currentLineIndex = pageContext.streamLineCurrentIndex
const hasMultipleLines = pageContext.hasMultipleLines
const switchLineTo = pageContext.streamLineSwitchTo
const isLiveMode = pageContext.isLiveMode
const isNotStarted = pageContext.isNotStarted
const liveCourseDetailReactive = pageContext.liveCourseDetailReactive
const playbackFormat = pageContext.playbackFormat
const switchPlaybackFormat = pageContext.switchPlaybackFormat
const protocolSwitchEnabled = pageContext.protocolSwitchEnabled
const isAutoRetrying = pageContext.isAutoRetrying

const showSheet = ref(false)
const sheetVisible = ref(false)

/** 仅真直播 + 多线路 + 已开播时显示，且开关开启（开关集中在 PlayerConfig.ENABLE_STREAM_LINE_SWITCH） */
const visible = computed(() => {
  return PlayerConfig.ENABLE_STREAM_LINE_SWITCH && isLiveMode.value && hasMultipleLines.value && !isNotStarted.value
})

/** 是否显示播放格式切换项（独立协议项，与线路入口同门禁 + 协议开关开启；自动重试中隐藏，避免与 retry 竞态） */
const showProtocolSwitch = computed(() => {
  return protocolSwitchEnabled && isLiveMode.value && hasMultipleLines.value && !isAutoRetrying.value
})

/** 切换播放协议格式（flv ↔ m3u8），切换后关闭弹层 */
function handleSelectFormat(format: 'flv' | 'm3u8') {
  if (playbackFormat.value === format) {
    closeSheet()
    return
  }
  switchPlaybackFormat(format)
  closeSheet()
}

/** 当前线路标签 */
const currentLabel = computed(() => {
  const idx = currentLineIndex.value
  return streamLines.value[idx]?.label ?? '线路'
})

/**
 * 经营信息入口是否展示（与 AnnouncementWidget / useManagementInfo 保持一致的判断逻辑）
 */
const showManagementInfoEntry = computed(() => {
  return !!(liveCourseDetailReactive.studioOperateInfoId || liveCourseDetailReactive.studioOperateInfoDTO)
})

/**
 * 定位计算：
 * - 与经营信息入口（.manager-info-icon-wrapper）同行
 * - 纵向：statusBarHeight + 用户卡片高度 68px（与 AnnouncementWidget baseTopOffset 一致）
 * - 横向：经营信息入口宽度 88px，无经营信息时贴左
 */
const statusBarHeight = (() => {
  try {
    const info = uni.getSystemInfoSync()
    return Number(info.statusBarHeight || info.safeAreaInsets?.top || 0)
  }
  catch {
    return 0
  }
})()

/** 用户卡片区总高度 = padding + avatar(40) + margin-bottom(12) ≈ 68px */
const USER_CARD_HEIGHT = 68
/** 经营信息入口宽度 */
const MANAGEMENT_ENTRY_WIDTH = 88

const positionStyle = computed(() => {
  const leftOffset = showManagementInfoEntry.value ? MANAGEMENT_ENTRY_WIDTH : 0
  return { top: `${statusBarHeight + USER_CARD_HEIGHT}px`, left: `${leftOffset}px` }
})

let closeTimer: ReturnType<typeof setTimeout> | null = null

function openSheet() {
  console.log('[StreamLineSwitch] openSheet, lines:', streamLines.value.length, 'current:', currentLineIndex.value)
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = null }
  showSheet.value = true
  nextTick(() => { sheetVisible.value = true })
}

function closeSheet() {
  sheetVisible.value = false
  closeTimer = setTimeout(() => { showSheet.value = false; closeTimer = null }, 250)
}

async function handleSelect(idx: number) {
  const target = streamLines.value[idx]
  console.log('[StreamLineSwitch] select:', idx, target?.label, target?.url)
  await switchLineTo(idx)
  closeSheet()
}
</script>

<style lang="scss" scoped>
.stream-line-switch {
  position: fixed;
  z-index: 22;
  display: flex;
  align-items: center;
  height: 26px;
  padding: 0 8px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 12px;
  box-sizing: border-box;

  &__label {
    font-weight: 500;
    font-size: 13px;
    color: #fff;
    line-height: 13px;
    white-space: nowrap;
    margin-right: 2px;
  }

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 26px;
  }
}

.stream-line-sheet-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 999;
  background: rgba(0, 0, 0, 0);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  transition: background 0.25s ease;

  &--show {
    background: rgba(0, 0, 0, 0.5);
  }
}

.stream-line-sheet {
  width: 100%;
  max-height: 50vh;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  overflow: hidden;
  padding-bottom: 68rpx;
  transform: translateY(100%);
  transition: transform 0.25s ease;

  &--show {
    transform: translateY(0);
  }

  &__header {
    padding: 32rpx 32rpx 16rpx;
    text-align: center;
  }

  &__title {
    font-size: 30rpx;
    font-weight: 600;
    color: #333;
  }

  &__protocol {
    margin-top: 16rpx;
    padding-top: 8rpx;
    border-top: 1rpx solid #f0f0f0;
  }

  &__sub-title {
    padding: 16rpx 32rpx 8rpx;
    font-size: 24rpx;
    color: #999;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 28rpx 32rpx;

    &--active {
      background: #f5f7fa;
    }
  }

  &__item-label {
    font-size: 28rpx;
    color: #333;
  }

  &__item--active &__item-label {
    color: #1677ff;
    font-weight: 500;
  }

  &__item-check {
    width: 36rpx;
    height: 36rpx;
    border-radius: 50%;
    background: #1677ff;
    position: relative;

    &::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 16rpx;
      height: 10rpx;
      border-left: 4rpx solid #fff;
      border-bottom: 4rpx solid #fff;
      transform: translate(-50%, -65%) rotate(-45deg);
    }
  }
}
</style>
