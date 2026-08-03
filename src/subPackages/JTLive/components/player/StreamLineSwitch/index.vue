<!--
  直播线路切换组件

  紧跟经营信息入口右侧，点击弹出线路选择弹层。
  仅在直播模式（非回放/录播）且存在多线路时显示。

  协议开关 ENABLE_PROTOCOL_SWITCH 开启（可切 FLV）时，弹层按格式分组：
  「M3U8流格式」「FLV流格式」两组，每组横排所有线路（高清/超清）；
  关闭（不可切 FLV）时，维持纯线路竖排形态。
-->
<template>
  <view v-if="visible" class="stream-line-switch" :style="positionStyle" @tap.stop="openSheet">
    <text class="stream-line-switch__label">当前线路：{{ currentLabel }}</text>
    <view class="stream-line-switch__icon">
      <van-icon name="arrow-down" size="12px" color="#fff" />
    </view>
  </view>

  <view v-if="showSheet" class="stream-line-sheet-mask" :class="{ 'stream-line-sheet-mask--show': sheetVisible }"
    @tap.stop="closeSheet">
    <view class="stream-line-sheet" :class="{ 'stream-line-sheet--show': sheetVisible }" @tap.stop>
      <view class="stream-line-sheet__header">
        <text class="stream-line-sheet__title">切换线路</text>
      </view>
      <!-- 可切 FLV：按格式分组矩阵（M3U8 流格式 / FLV 流格式，每组横排线路） -->
      <view v-if="protocolSwitchEnabled" class="stream-line-sheet__body">
        <view v-for="group in formatGroups" :key="group.format" class="stream-line-sheet__group">
          <text class="stream-line-sheet__group-title">{{ group.title }}</text>
          <view class="stream-line-sheet__tags">
            <view v-for="opt in group.lines" :key="opt.key" class="stream-line-sheet__tag"
              :class="{ 'stream-line-sheet__tag--active': opt.active }" @tap="handleSelect(opt.lineIdx, group.format)">
              <text class="stream-line-sheet__tag-label">{{ opt.label }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 不可切 FLV：原有纯线路竖排 -->
      <view v-else class="stream-line-sheet__body">
        <view v-for="opt in lineOptions" :key="opt.key" class="stream-line-sheet__item"
          :class="{ 'stream-line-sheet__item--active': opt.active }" @tap="handleSelect(opt.lineIdx)">
          <text class="stream-line-sheet__item-label">{{ opt.label }}</text>
          <view v-if="opt.active" class="stream-line-sheet__item-check" />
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
const selectSource = pageContext.selectSource
const isLiveMode = pageContext.isLiveMode
const isNotStarted = pageContext.isNotStarted
const liveCourseDetailReactive = pageContext.liveCourseDetailReactive
const playbackFormat = pageContext.playbackFormat
const protocolSwitchEnabled = pageContext.protocolSwitchEnabled
const isAutoRetrying = pageContext.isAutoRetrying

const showSheet = ref(false)
const sheetVisible = ref(false)

/** 仅真直播 + 多线路 + 已开播 + 非自动重试时显示（重试中隐藏入口，避免与 retry 竞态） */
const visible = computed(() => {
  return PlayerConfig.ENABLE_STREAM_LINE_SWITCH && isLiveMode.value && hasMultipleLines.value && !isNotStarted.value && !isAutoRetrying.value
})

/** 分组矩阵中的单个线路按钮 */
interface GroupLine {
  key: string
  lineIdx: number
  label: string
  active: boolean
}

/** 格式分组（可切 FLV 时使用）：一个格式对应一组横排线路 */
interface FormatGroup {
  format: 'flv' | 'm3u8'
  title: string
  lines: GroupLine[]
}

/**
 * 按格式分组的线路矩阵（可切 FLV 时使用）：
 * M3U8 流格式组 + FLV 流格式组，每组横排所有线路（高清/超清…）。
 * 选中态 = 线路命中 && 格式命中当前播放组合。
 */
const formatGroups = computed<FormatGroup[]>(() => {
  const lines = streamLines.value
  const curIdx = currentLineIndex.value
  const curFmt = playbackFormat.value
  const buildGroup = (format: 'flv' | 'm3u8', title: string): FormatGroup => ({
    format,
    title,
    lines: lines.map((line, idx) => ({
      key: `${line.lineId}-${format}`,
      lineIdx: idx,
      label: line.label,
      active: idx === curIdx && curFmt === format,
    })),
  })
  return [buildGroup('m3u8', 'M3U8流格式'), buildGroup('flv', 'FLV流格式')]
})

/** 纯线路竖排选项（不可切 FLV 时使用，保持原有形态） */
const lineOptions = computed<GroupLine[]>(() => {
  const lines = streamLines.value
  const curIdx = currentLineIndex.value
  return lines.map((line, idx) => ({
    key: line.lineId,
    lineIdx: idx,
    label: line.label,
    active: idx === curIdx,
  }))
})

/** 当前线路标签（入口胶囊显示）：可切 FLV 时附带当前格式后缀，如「高清 · M3U8」 */
const currentLabel = computed(() => {
  const idx = currentLineIndex.value
  const lineLabel = streamLines.value[idx]?.label ?? '线路'
  if (protocolSwitchEnabled) {
    return `${lineLabel} · ${playbackFormat.value.toUpperCase()}`
  }
  return lineLabel
})

/**
 * 选中某项：
 * - 可切 FLV：传线路 + 目标格式（所属分组的 format）
 * - 不可切 FLV：仅切线路，格式沿用当前 playbackFormat
 * 命中当前播放组合时仅关闭弹层，避免重复切源。
 */
async function handleSelect(lineIdx: number, format?: 'flv' | 'm3u8') {
  const targetFormat = format || playbackFormat.value
  if (lineIdx === currentLineIndex.value && targetFormat === playbackFormat.value) {
    closeSheet()
    return
  }
  await selectSource(lineIdx, targetFormat)
  closeSheet()
}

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

  &__body {
    padding-bottom: 8rpx;
  }

  &__group {
    padding: 8rpx 0;
  }

  &__group-title {
    display: block;
    padding: 16rpx 32rpx;
    font-size: 26rpx;
    font-weight: 500;
    color: #999;
  }

  &__tags {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 20rpx;
    padding: 0 32rpx 8rpx;
  }

  &__tag {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 72rpx;
    background: #f5f7fa;
    border-radius: 12rpx;
    box-sizing: border-box;

    &--active {
      background: #1677ff;
    }
  }

  &__tag-label {
    font-size: 28rpx;
    color: #333;
  }

  &__tag--active &__tag-label {
    color: #fff;
    font-weight: 500;
  }
}
</style>
