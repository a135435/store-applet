<template>
  <!-- 直播公告组件：横条公告栏样式 -->
  <view v-if="isShowAnnouncement" class="announcement-wrapper" :style="announcementStyle">
    <!-- 公告图标 -->
    <view class="announcement-icon">
      <text class="announcement-icon__text">📢</text>
    </view>
    <!-- 公告内容 -->
    <view class="announcement-content">
      <text class="announcement-content__text">{{ announcementContent }}</text>
    </view>
    <!-- 关闭按钮 -->
    <view class="announcement-close" @tap.stop="handleClose">
      <text class="announcement-close__text">X</text>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * AnnouncementWidget - 直播公告组件
 *
 * @description
 * 用于显示直播间公告通知，采用横条公告栏样式。
 * 通过事件总线监听 ROOM_NOTICE 事件，接收并展示公告内容。
 * 同时监听评论列表中的 liveNotice 类型消息作为备用触发源。
 *
 * @features
 * - 实时显示直播间公告
 * - 横条蓝色背景样式（与考试模块风格统一）
 * - 支持用户手动关闭
 * - 事件驱动 + 评论列表监听双触发机制
 * - 自动清理组件卸载时的状态
 *
 * @events
 * - ROOM_NOTICE: 接收公告内容事件
 * - liveNotice: 评论列表中的公告类型消息
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { RoomEvents } from '@/subPackages/JTLive/core/event/types'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment'
import { CommentTypeEnum } from '@/subPackages/JTLive/modules/im/constants/comment'

const eventBus = useEventBus()
const { liveCourseDetailReactive } = useLiveRoomPageContext()
const commentStore = useCommentStore()

/** 公告文本内容 */
const announcementContent = ref('')
/** 是否显示公告 */
const isShowAnnouncement = ref(false)
/** 公告获取防抖定时器 */
let announcementTimer: ReturnType<typeof setTimeout> | null = null

/** 状态栏高度 */
const statusBarHeight = (() => {
  try {
    const systemInfo = uni.getSystemInfoSync()
    return Number(systemInfo.statusBarHeight || systemInfo.safeAreaInsets?.top || 0)
  }
  catch {
    return 0
  }
})()

/** 是否为直播模式 */
const isLiveMode = computed(() => Number(liveCourseDetailReactive.playType || 0) === 1)

/** 公告栏样式（考虑状态栏和经营信息组件高度） */
const announcementStyle = computed(() => {
  // 经营信息组件高度估算：
  // - 用户卡片: padding 8px + avatar 40px + margin 8px = ~56px
  // - margin-bottom: 12px
  // - 经营信息入口: height 26px
  // 总计约 94px，换算为 rpx 约 188rpx
  const managementInfoHeight = 188 // rpx
  const gap = 12 // 与经营信息组件的间距 rpx

  return {
    top: `calc(${statusBarHeight}px + ${managementInfoHeight}rpx + ${gap}rpx)`,
  }
})

/** 评论列表中的最新公告消息（computed 在 setup 顶层定义） */
const latestNoticeMessage = computed(() => {
  const messages = commentStore.messages
  if (!messages || messages.length === 0) {
    return null
  }

  // 从后往前找最新的 liveNotice 消息
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (msg?.type === CommentTypeEnum.liveNotice) {
      return msg
    }
  }
  return null
})

/**
 * 同步公告内容
 * @description 设置公告内容并更新显示状态
 * @param content - 公告内容，为空时关闭公告
 */
function syncAnnouncement(content?: string) {
  const trimmedContent = String(content || '').trim()
  announcementContent.value = trimmedContent
  isShowAnnouncement.value = trimmedContent.length > 0
}

/**
 * 获取公告（首屏兜底）
 * @description 从课程详情的 advertising 字段获取公告（仅直播模式）
 */
function getAnnouncement() {
  if (!isLiveMode.value) {
    return
  }

  try {
    if (announcementTimer) {
      clearTimeout(announcementTimer)
      announcementTimer = null
    }

    announcementTimer = setTimeout(() => {
      // 首屏兜底：使用课程详情中的 advertising 字段
      syncAnnouncement(liveCourseDetailReactive.advertising)
    }, 200)
  }
  catch (e) {
    console.warn('[AnnouncementWidget] getAnnouncement error:', e)
  }
}

/**
 * 关闭公告
 * @description 清空公告内容，隐藏公告组件
 */
function handleClose() {
  syncAnnouncement('')
}

/**
 * 处理房间公告事件
 * @description 接收 ROOM_NOTICE 事件并更新公告文本
 * @param event - 公告事件对象，包含 content 字段
 */
function handleRoomNotice(event?: { content?: string }) {
  const content = event?.content
  if (content) {
    // 有内容：显示公告
    syncAnnouncement(content)
  }
  else {
    // 无内容：公告取消，关闭公告
    syncAnnouncement('')
  }
}

/**
 * 监听评论列表中的公告消息
 * @description 评论列表中出现 liveNotice 类型消息时触发公告
 * @remarks watch 在 setup 顶层调用，避免函数内创建监听器
 */
watch(
  latestNoticeMessage,
  (newMsg) => {
    if (newMsg && newMsg.comment) {
      syncAnnouncement(newMsg.comment)
    }
  },
  { immediate: true }
)

// 组件挂载：订阅房间公告事件 + 首屏获取
onMounted(() => {
  // 1. 监听 ROOM_NOTICE 事件
  eventBus.on(RoomEvents.ROOM_NOTICE, handleRoomNotice)

  // 2. 首屏获取公告（兜底）
  getAnnouncement()
})

// 组件卸载：取消订阅并清理状态
onUnmounted(() => {
  eventBus.off(RoomEvents.ROOM_NOTICE, handleRoomNotice)

  if (announcementTimer) {
    clearTimeout(announcementTimer)
    announcementTimer = null
  }

  announcementContent.value = ''
  isShowAnnouncement.value = false
})
</script>

<style lang="scss" scoped>
.announcement-wrapper {
  position: fixed;
  left: 0;
  width: 100%;
  z-index: 8;
  display: flex;
  align-items: center;
  padding: 14rpx 26rpx;
  box-sizing: border-box;
  background: rgba(231, 241, 255, 0.95);
  animation: fadeInDown 0.3s ease-out;
}

.announcement-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: 6rpx;
}

.announcement-icon__text {
  font-size: 28rpx;
  line-height: 1;
}

.announcement-content {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.announcement-content__text {
  font-size: 24rpx;
  line-height: 32rpx;
  color: #1677FF;
  word-break: break-all;
  white-space: pre-wrap;
}

.announcement-close {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-left: 10rpx;
  padding: 4rpx 8rpx;
  cursor: pointer;
}

.announcement-close__text {
  font-size: 28rpx;
  color: #999;
  line-height: 1;
}

@keyframes fadeInDown {
  from {
    opacity: 0;
    transform: translateY(-10rpx);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>