<template>
  <!-- 直播公告组件：显示直播间公告通知，支持关闭操作 -->
  <view v-if="noticeText" class="announcement-widget">
    <!-- 公告内容区域 -->
    <view class="announcement-widget__content">
      <text class="announcement-widget__text">{{ noticeText }}</text>
    </view>
    <!-- 关闭按钮 -->
    <view class="announcement-widget__close" @tap.stop="handleClose">
      <text class="announcement-widget__close-text">X</text>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * AnnouncementWidget - 直播公告组件
 *
 * @description
 * 用于显示直播间公告通知，独立挂载在播放器层避免作为评论消息插入评论区。
 * 通过事件总线监听 ROOM_NOTICE 事件，接收并展示公告内容。
 *
 * @features
 * - 实时显示直播间公告
 * - 支持用户手动关闭
 * - 自动清理组件卸载时的状态
 *
 * @events
 * - ROOM_NOTICE: 接收公告内容事件
 */
import { onMounted, onUnmounted, ref } from 'vue'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { RoomEvents } from '@/subPackages/JTLive/core/event/types'

const eventBus = useEventBus()
/** 公告文本内容 */
const noticeText = ref('')

/**
 * 处理房间公告事件
 * @description 接收 ROOM_NOTICE 事件并更新公告文本
 * @param event - 公告事件对象，包含 content 字段
 */
function handleRoomNotice(event?: { content?: string }) {
  noticeText.value = String(event?.content || '').trim()
}

/**
 * 关闭公告
 * @description 清空公告文本，隐藏公告组件
 */
function handleClose() {
  noticeText.value = ''
}

// 组件挂载：订阅房间公告事件
onMounted(() => {
  eventBus.on(RoomEvents.ROOM_NOTICE, handleRoomNotice)
})

// 组件卸载：取消订阅并清理状态
onUnmounted(() => {
  eventBus.off(RoomEvents.ROOM_NOTICE, handleRoomNotice)
  noticeText.value = ''
})
</script>

<style lang="scss" scoped>
.announcement-widget {
  position: absolute;
  top: 24rpx;
  left: 24rpx;
  right: 24rpx;
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.announcement-widget__content {
  flex: 1;
  min-width: 0;
  max-height: 120rpx;
  padding: 12rpx 18rpx;
  border-radius: 16rpx;
  background: rgba(0, 0, 0, 0.58);
  backdrop-filter: blur(8rpx);
  overflow: hidden;
}

.announcement-widget__text {
  font-weight: 500;
  font-size: 28rpx;
  color: #ead098;
  line-height: 40rpx;
  word-break: break-all;
  white-space: pre-wrap;
}

.announcement-widget__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
}

.announcement-widget__close-text {
  font-size: 28rpx;
  color: rgba(255, 255, 255, 0.9);
  line-height: 1;
}
</style>
