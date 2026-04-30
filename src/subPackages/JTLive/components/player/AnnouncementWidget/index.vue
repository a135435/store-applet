<!--
  直播间顶部信息条组件

  职责：
  1. 展示在线人数
  2. 展示直播公告
  3. 统一处理经营信息、在线人数、公告三者的纵向定位关系
-->
<template>
  <!-- 在线人数：显示时占据顶部第一行 -->
  <view v-if="showOnlineBadge" class="online-count-badge" :style="onlineCountBadgeStyle">
    <text class="online-count-badge__icon">&#x1F525;</text>
    <text class="online-count-badge__label">在线人数</text>
    <text class="online-count-badge__count">{{ onlineCountText }}</text>
  </view>
  <!-- 公告：允许多行换行，避免长文案超出容器 -->
  <view v-if="isShowAnnouncement" class="announcement-wrapper" :style="announcementStyle">
    <view class="announcement-main">
      <view class="announcement-icon">
        <image class="announcement-icon__image" :src="announcementIconSrc" mode="aspectFit" />
      </view>
      <view class="announcement-content">
        <text class="announcement-content__text">{{ announcementContent }}</text>
      </view>
    </view>
    <view class="announcement-close" @tap.stop="handleClose">
      <image class="announcement-close__image" :src="closeIconSrc" mode="aspectFit" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { RoomEvents } from '@/subPackages/JTLive/core/event/types'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { getLiveAnnouncement } from '@/subPackages/JTLive/services/api/live'
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment'
import { CommentTypeEnum } from '@/subPackages/JTLive/modules/im/constants/comment'
import { isNullStringOrNullOrUnDef } from '@/utils/isUtils'
import announcementIconSrc from '@/static/images/player/announcement.png'
import closeIconSrc from '@/static/images/opt/clearable.png'

/**
 * 顶部信息条入参
 * - showOnlineBadge：是否显示在线人数
 * - onlineCount：在线人数文案来源，页面层当前传入虚拟人数
 */
interface Props {
  showOnlineBadge?: boolean
  onlineCount?: number | string
}

const props = withDefaults(defineProps<Props>(), {
  showOnlineBadge: false,
  onlineCount: 0,
})

const eventBus = useEventBus()
const { liveCourseDetailReactive } = useLiveRoomPageContext()
const commentStore = useCommentStore()

/** 当前公告文案 */
const announcementContent = ref('')
/** 是否显示公告 */
const isShowAnnouncement = ref(false)
/** 首屏兜底公告的短延时定时器，避免详情数据尚未同步完成时直接读取为空 */
let announcementTimer: ReturnType<typeof setTimeout> | null = null
/** 初始化阶段是否已经消费过实时公告，避免接口返回覆盖实时消息 */
let hasHandledRealtimeAnnouncement = false
/** 已发起初始化公告拉取的课程模板 ID，避免重复请求 */
let initializedAnnouncementCourseTplId = ''

/** 状态栏高度：作为顶部 fixed 组件的定位基准 */
const statusBarHeight = (() => {
  try {
    const systemInfo = uni.getSystemInfoSync()
    return Number(systemInfo.statusBarHeight || systemInfo.safeAreaInsets?.top || 0)
  }
  catch {
    return 0
  }
})()

/** 仅直播模式才读取 advertising 作为公告兜底内容 */
const isLiveMode = computed(() => Number(liveCourseDetailReactive.playType || 0) === 1)
/** 经营信息入口是否展示：会影响顶部信息条起始位置 */
const showManagementInfoEntry = computed(() => {
  return !!(liveCourseDetailReactive.studioOperateInfoId || liveCourseDetailReactive.studioOperateInfoDTO)
})
/**
 * 顶部信息条统一起始位置：
 * - 状态栏高度
 * - 用户卡片高度
 * - 经营信息入口高度（存在时）
 * - 额外安全间距
 */
const baseTopOffset = computed(() => {
  const managementInfoHeight = 68 + (showManagementInfoEntry.value ? 26 : 0)
  return statusBarHeight + managementInfoHeight + 8
})
/** 模板层统一消费字符串，避免混用 number / string */
const onlineCountText = computed(() => String(props.onlineCount ?? 0))
const showOnlineBadge = computed(() => props.showOnlineBadge)
/** 在线人数胶囊直接占据顶部第一行 */
const onlineCountBadgeStyle = computed(() => ({
  top: `${baseTopOffset.value}px`,
}))
/**
 * 公告定位规则：
 * - 显示在线人数时，下移到在线人数下方
 * - 不显示在线人数时，占用在线人数原位置
 */
const announcementStyle = computed(() => {
  const onlineBadgeOffset = showOnlineBadge.value ? 34 : 0
  return {
    top: `${baseTopOffset.value + onlineBadgeOffset}px`,
  }
})

/** 从评论流中反向扫描最近一条公告消息，优先级高于 advertising 兜底 */
const latestNoticeMessage = computed(() => {
  const messages = commentStore.messages
  if (!messages || messages.length === 0) {
    return null
  }

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (msg?.type === CommentTypeEnum.liveNotice) {
      return msg
    }
  }

  return null
})

/** 同步公告内容，并统一维护显示开关 */
function syncAnnouncement(content?: string) {
  const trimmedContent = String(content || '').trim()
  announcementContent.value = trimmedContent
  isShowAnnouncement.value = trimmedContent.length > 0
}

/**
 * 获取直播公告：
 * 首屏优先调用 API 获取公告；
 * advertising 仅作为接口失败或空内容时的兜底。
 */
async function fetchAnnouncement() {
  const courseTplId = String(liveCourseDetailReactive.courseTplId || '').trim()
  if (!isLiveMode.value || !courseTplId) {
    return
  }

  try {
    const resp = await getLiveAnnouncement(courseTplId)
    if (hasHandledRealtimeAnnouncement) {
      return
    }

    if (!isNullStringOrNullOrUnDef(resp?.content)) {
      syncAnnouncement(resp.content)
      return
    }

    if (!isNullStringOrNullOrUnDef(liveCourseDetailReactive.advertising)) {
      syncAnnouncement(liveCourseDetailReactive.advertising)
    }
  }
  catch (error) {
    if (!hasHandledRealtimeAnnouncement && !isNullStringOrNullOrUnDef(liveCourseDetailReactive.advertising)) {
      syncAnnouncement(liveCourseDetailReactive.advertising)
    }
    console.warn('[AnnouncementWidget] fetchAnnouncement error:', error)
  }
}

/**
 * 首屏公告兜底：
 * 优先走房间事件 / 评论公告；
 * 若首屏尚未收到实时消息，则调用公告接口拉取。
 */
function getAnnouncement() {
  const courseTplId = String(liveCourseDetailReactive.courseTplId || '').trim()
  if (!isLiveMode.value || !courseTplId) {
    return
  }

  try {
    if (announcementTimer) {
      clearTimeout(announcementTimer)
      announcementTimer = null
    }

    announcementTimer = setTimeout(() => {
      void fetchAnnouncement()
    }, 200)
  }
  catch (error) {
    console.warn('[AnnouncementWidget] getAnnouncement error:', error)
  }
}

/** 用户主动关闭公告，仅影响当前显示，不阻止后续新公告进入 */
function handleClose() {
  syncAnnouncement('')
}

/** 处理房间公告事件：空内容视为撤销公告 */
function handleRoomNotice(event?: { content?: string }) {
  hasHandledRealtimeAnnouncement = true
  const content = String(event?.content || '').trim()
  if (content) {
    syncAnnouncement(content)
    return
  }

  syncAnnouncement('')
}

/** 监听评论消息中的 liveNotice，实时覆盖当前公告 */
watch(
  latestNoticeMessage,
  (newMsg) => {
    if (newMsg?.comment) {
      hasHandledRealtimeAnnouncement = true
      syncAnnouncement(newMsg.comment)
    }
  },
  { immediate: true },
)

watch(
  () => `${Number(liveCourseDetailReactive.playType || 0)}:${String(liveCourseDetailReactive.courseTplId || '').trim()}`,
  (key) => {
    const [playType, courseTplId] = key.split(':')
    if (playType !== '1' || !courseTplId || initializedAnnouncementCourseTplId === courseTplId) {
      return
    }

    initializedAnnouncementCourseTplId = courseTplId
    getAnnouncement()
  },
  { immediate: true },
)

/** 建立房间公告订阅，并在挂载时执行一次首屏兜底读取 */
onMounted(() => {
  eventBus.on(RoomEvents.ROOM_NOTICE, handleRoomNotice)
})

/** 页面离开时清理事件与定时器，避免残留状态污染下一次进入 */
onUnmounted(() => {
  eventBus.off(RoomEvents.ROOM_NOTICE, handleRoomNotice)

  if (announcementTimer) {
    clearTimeout(announcementTimer)
    announcementTimer = null
  }

  hasHandledRealtimeAnnouncement = false
  initializedAnnouncementCourseTplId = ''
  announcementContent.value = ''
  isShowAnnouncement.value = false
})
</script>

<style lang="scss" scoped>
/* 在线人数：沿用左侧胶囊样式，与经营信息入口保持统一视觉层级 */
.online-count-badge {
  position: fixed;
  left: 0;
  z-index: 21;
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 0 12px 12px 0;
  box-sizing: border-box;

  &__icon {
    font-size: 13px;
    margin-right: 3px;
  }

  &__label {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.7);
    line-height: 26px;
  }

  &__count {
    margin-left: 4px;
    font-size: 13px;
    font-weight: 600;
    color: #fff;
    line-height: 26px;
  }
}

/* 公告容器：固定宽度 600rpx，允许内容自然换行 */
.announcement-wrapper {
  position: fixed;
  left: 0;
  z-index: 21;
  display: flex;
  align-items: flex-start;
  width: 600rpx;
  min-height: 52rpx;
  padding: 10rpx 20rpx;
  box-sizing: border-box;
  background: rgba(231, 241, 255, 0.95);
  border-radius: 0 16rpx 16rpx 0;
  animation: fadeInDown 0.3s ease-out;
}

/* 公告主体：图标和文案同排，关闭按钮单独占位 */
.announcement-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
}

.announcement-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: 8rpx;
  width: 24rpx;
  height: 24rpx;
}

.announcement-icon__image {
  width: 24rpx;
  height: 24rpx;
  display: block;
}

.announcement-content {
  flex: 1;
  min-width: 0;
}

/* 公告文案：允许多行换行，避免长文案横向溢出 */
.announcement-content__text {
  display: block;
  font-size: 24rpx;
  line-height: 32rpx;
  color: #1677FF;
  white-space: normal;
  word-break: break-all;
}

.announcement-close {
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  flex-shrink: 0;
  width: 24rpx;
  height: 24rpx;
  margin-left: 12rpx;
  margin-top: 4rpx;
}

.announcement-close__image {
  width: 20rpx;
  height: 20rpx;
  display: block;
  opacity: 0.7;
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
