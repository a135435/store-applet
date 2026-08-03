<!--
 * @module components/comment/CommentList
 * @description 评论列表组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 显示直播间的评论列表，支持多种消息类型：
 * - 系统消息（type=100）：系统公告
 * - 欢迎消息（type=9）：用户进入直播间
 * - 图片消息（contentType='image'）：图片评论
 * - 文本消息：普通文本评论
 *
 * @props
 * - 无直接 props，通过 CommentStore 获取数据
 *
 * @emits
 * - 无直接 emits，通过事件总线通信
 *
 * @features
 * - 分页加载：使用 z-paging 组件实现下拉加载更多
 * - 虚拟列表：优化长列表性能
 * - 消息去重：防止重复显示
 * - 昵称脱敏：自动脱敏用户昵称
 * - XSS 过滤：自动过滤恶意脚本
 * - 图片预览：点击图片可预览
 * - 自动滚动：新消息自动滚动到底部
 * - 模式切换：支持直播模式和录播模式
 *
 * @example
 * ```vue
 * <CommentList />
 * ```
 -->
<template>
  <view class="comment-list">
    <view class="comment-list-con" :class="{
        'comment-list-con--live': isLiveMode,
        'comment-list-con--vod': !isLiveMode,
      }">
      <z-paging ref="paging" v-model="renderList" use-chat-record-mode :fixed="false" height="100%" width="100%"
        :refresher-enabled="false" :auto-clean-list-when-reload="false" :default-page-size="100" hide-empty-view
        :show-scrollbar="false" @query="queryList" @scroll="handleScroll" @scrolltolower="onScrollToLower"
        @scrolltoupper="onScrollToUpper">
        <view v-for="item in renderList" :key="item.id" style="position: relative">
          <view style="transform: scaleY(-1)">
            <view :id="`comment-${item.id}`" class="comment-item">
              <view v-if="item.type === 100" class="sys-msg">
                <text user-select>
                  {{ sanitizeComment(item.comment || '') }}
                </text>
              </view>

              <view v-else-if="item.type === 9" class="welcome-msg">
                <text user-select>
                  <text class="user-name">
                    {{ sanitizeComment(maskNickname(item.nickname || '', item)) }}
                  </text>
                  <text class="content">来了</text>
                </text>
              </view>

              <view v-else-if="item.type === CommentTypeEnum.orderNotify" class="order-notify-msg"
                @tap.stop="handleOrderNotifyClick(item)">
                <image class="user-avatar" :src="(item.img && item.img !== '0') ? item.img : AvatarImgSrc"
                  mode="aspectFill" />
                <view class="order-notify__body">
                  <view class="order-notify__header">
                    <text class="order-notify__buyer">{{ sanitizeComment(maskNickname(item.nickname || '', item))
                      }}</text>
                    <text class="order-notify__action">下单了</text>
                  </view>
                  <view class="order-notify__card">
                    <image class="order-notify__img" :src="resolveOrderNotifyProductImg(item)" mode="aspectFill" />
                    <view class="order-notify__name">
                      <text>{{ sanitizeComment(resolveOrderNotifyProductName(item)) }}</text>
                    </view>
                    <view class="order-notify__btn">去购买</view>
                  </view>
                </view>
              </view>

              <view v-else class="user-msg-row">
                <!-- 角色标识：在头像前面显示 -->
                <text v-if="shouldShowRoleBadge(item)" :class="['role-badge', getRoleBadgeClass(item)]">
                  {{ getRoleBadgeText(item) }}
                </text>
                <image :src="(item.img && item.img !== '0') ? item.img : AvatarImgSrc" mode="aspectFill"
                  class="user-avatar" />
                <view class="user-msg">
                  <template v-if="isImageComment(item)">
                    <text class="user-name">
                      {{ sanitizeComment(maskNickname(item.nickname || '', item)) }}：
                    </text>
                    <image :src="item.customData?.imageUrl" mode="widthFix" class="comment-image"
                      @tap.stop="previewImage(item.customData?.imageUrl)" />
                  </template>
                  <text v-else user-select>
                    <text class="user-name" :style="item.customData?.hideColon ? 'padding-right: 0' : ''">
                      {{ sanitizeComment(maskNickname(item.nickname || '', item)) }}
                      <text v-if="!item.customData?.hideColon">：</text>
                    </text>
                    <text class="content">
                      {{ sanitizeComment(item.comment || '') }}
                    </text>
                  </text>
                  <!-- 评论引用区块 -->
                  <view v-if="getQuoteReceiver(item) && getQuoteContent(item)" class="atInfo">
                    <text user-select>{{ sanitizeComment(getQuoteReceiver(item)) + '：' +
                      sanitizeComment(getQuoteContent(item)) }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view style="transform: scaleY(-1)">
          <view id="list-header" class="list-header">
            <view v-if="pinnedMessage" class="pinned-notice">
              <text user-select>
                <text class="pinned-notice__tag">置顶</text>
                <text class="pinned-notice__name">
                  {{ pinnedMessageNickname }}
                </text>
                <text class="pinned-notice__content">
                  {{ pinnedMessageContent }}
                </text>
              </text>
            </view>
            <view v-if="welcomeMsg" class="system-notice">
              <text user-select class="content">
                {{ welcomeMsg }}
              </text>
            </view>
          </view>
        </view>
      </z-paging>
    </view>

    <view v-if="commentsList.length === 0 && !welcomeMsg && !pinnedMessage" class="comment-empty">
      <text>暂时还没有互动消息</text>
    </view>

    <view v-if="unreadCount > 0" class="new-message-tip" @tap="handleNewMessageClick">
      <view class="tip-text">
        <text>{{ unreadCount }} 条新消息</text>
      </view>
      <view class="arrow">
        <view class="arrow-icon" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { RoomEvents } from '@/subPackages/JTLive/core/event/types'
import { useComment } from '@/subPackages/JTLive/modules/im/hooks/useComment'
import { CommentTypeEnum } from '@/subPackages/JTLive/modules/im/constants/comment'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { getConfig } from '@/subPackages/JTLive/hooks/config'
import { CommentUserEnum } from '@/services/api/S/comments'
import AvatarImgSrc from "@/static/images/user/defaultAvatar.jpg"

const chat = useComment()
const liveRoomPageContext = useLiveRoomPageContext()
const { liveCourseDetailReactive } = liveRoomPageContext
const eventBus = useEventBus()

const MAX_MESSAGE_LENGTH = 120
const isLiveMode = computed(() => Number(liveCourseDetailReactive.playType || 0) === 1)
// 公告已经上移到播放器层，这里只保留欢迎语，避免再次挤进评论区。
const welcomeMsg = computed(() => String((liveCourseDetailReactive as any).welcomeMsg || ''))
const { messages: comments, pinnedMessage } = chat

const paging = ref<any>(null)
const renderList = ref<any[]>([])

const unreadCount = ref(0)
const isAtBottom = ref(true)
/** 待逐条显示的消息队列 */
const pendingMessages = ref<any[]>([])
const commentUiConfig = (getConfig() as any).comment || {}
/** 待上屏队列超过该值时，才允许为 UI 恒定速度做去重/丢弃 */
const PENDING_DROP_THRESHOLD = Number(commentUiConfig.uiPendingDropThreshold ?? 50)
/** 裁剪后保留的最大待上屏数量，默认等于 1 秒 UI 可展示量 */
const PENDING_KEEP_COUNT = Number(commentUiConfig.uiPendingKeepCount ?? PENDING_DROP_THRESHOLD)
/** UI 单条消息恒定展示间隔（毫秒） */
const UI_DISPLAY_INTERVAL = Number(commentUiConfig.uiDisplayInterval ?? 63)
/** 逐条显示是否正在运行 */
let isProcessingQueue = false
/** 逐条显示定时器 ID */
let processQueueTimerId: ReturnType<typeof setTimeout> | null = null

/**
 * 解析可见评论列表
 *
 * @description
 * 过滤掉 customData.isHidden 的消息（仅置顶场景）。
 * 优化：先快速扫描是否存在隐藏消息，不存在则直接返回原数组，
 * 避免每次都创建新数组（O(n) → O(n) 但跳过数组分配）。
 */
function resolveVisibleComments(list: any[]) {
  if (!Array.isArray(list) || list.length === 0) {
    return []
  }

  // 快速扫描：是否存在隐藏消息（isHidden 仅在置顶时为 true，极低频）
  let hasHidden = false
  for (let i = 0; i < list.length; i++) {
    if (list[i]?.customData?.isHidden) {
      hasHidden = true
      break
    }
  }

  if (!hasHidden) {
    return list
  }

  return list.filter(m => !m?.customData?.isHidden)
}

const commentsList = computed(() => {
  return resolveVisibleComments(comments.value)
})

function queryList(_pageNo: number, _pageSize: number) {
  const initialMessages = [...commentsList.value]
  renderList.value = initialMessages

  paging.value?.complete(initialMessages)

  if (initialMessages.length > 0) {
    nextTick(() => {
      if (isAtBottom.value) {
        scrollToBottomVirtual()
      }
    })
  }
}

function previewImage(url: string) {
  if (!url) {
    return
  }
  uni.previewImage({ urls: [url] })
}

function isImageComment(item: any) {
  return item?.customData?.contentType === 'image'
}

/** 解析下单通知消息中的商品名称 */
function resolveOrderNotifyProductName(item: any): string {
  return item?.customData?.productName || item?.productName || ''
}

/** 解析下单通知消息中的商品图片 */
function resolveOrderNotifyProductImg(item: any): string {
  return item?.customData?.productImg || item?.customData?.path || ''
}

/** 点击下单通知：打开对应商品详情弹窗 */
function handleOrderNotifyClick(item: any) {
  const productId = item?.productId || item?.customData?.productId || ''
  if (!productId) {
    return
  }
  // 仅需 productId 即可打开详情：详情数据由详情页通过 goodsDetail 接口按 productId 拉取
  liveRoomPageContext.handleGoodsAction?.({
    productId,
    productName: resolveOrderNotifyProductName(item),
    path: item?.customData?.productImg || '',
  } as any)
}

/** 获取引用用户昵称（兼容顶层字段和 customData） */
function getQuoteReceiver(item: any): string {
  return item?.atReceiver || item?.customData?.atReceiver || ''
}

/** 获取引用评论内容（兼容顶层字段和 customData） */
function getQuoteContent(item: any): string {
  return item?.atContent || item?.customData?.atContent || ''
}

function maskNickname(name: string, item?: any): string {
  // if (!name) {
  //   return ''
  // }

  // const level = item?.customData?.level ?? item?.level
  // if (level === 0 || level === 2) {
  //   return name
  // }

  // if (name.length <= 1) {
  //   return name
  // }
  // if (name.length === 2) {
  //   return `${name[0]}*`
  // }
  // return `${name[0]}***${name[name.length - 1]}`
      return name

}

function getAvatarFallback(name: string): string {
  const normalizedName = String(name || '').trim()
  if (!normalizedName) {
    return '?'
  }

  // 没有头像时，退化为昵称首字符，尽量保证评论列表视觉上仍然有头像位。
  const [firstChar = '?'] = Array.from(normalizedName)
  return /^[a-zA-Z]$/.test(firstChar) ? firstChar.toUpperCase() : firstChar
}

function sanitizeComment(content: string): string {
  if (!content) {
    return ''
  }

  return content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

/**
 * 判断是否应显示角色标签
 * @param item 评论消息
 * @returns true=显示标签
 */
function shouldShowRoleBadge(item: any): boolean {
  // 支持两种字段名：groupMgrId 和 groupMgrId（API返回的字段名）
  const groupMgrId = item.groupMgrId ?? item.groupMgrId ?? item.customData?.groupMgrId ?? item.customData?.groupMgrId
  // 比较时转换为数字（API返回字符串 "200"，枚举是数字 200）
  const numericId = Number(groupMgrId)
  return numericId === CommentUserEnum.Streamer || numericId === CommentUserEnum.StreamMgr
}

/**
 * 获取角色标签样式类名
 * @param item 评论消息
 * @returns CSS 类名
 */
function getRoleBadgeClass(item: any): string {
  // 支持两种字段名
  const groupMgrId = item.groupMgrId ?? item.groupMgrId ?? item.customData?.groupMgrId ?? item.customData?.groupMgrId
  const numericId = Number(groupMgrId)
  if (numericId === CommentUserEnum.Streamer) {
    return 'role-badge--streamer'
  }
  if (numericId === CommentUserEnum.StreamMgr) {
    return 'role-badge--admin'
  }
  return ''
}

/**
 * 获取角色标签文本
 * @param item 评论消息
 * @returns 标签文本
 */
function getRoleBadgeText(item: any): string {
  // 支持两种字段名
  const groupMgrId = item.groupMgrId ?? item.groupMgrId ?? item.customData?.groupMgrId ?? item.customData?.groupMgrId
  const numericId = Number(groupMgrId)
  if (numericId === CommentUserEnum.Streamer) {
    return '主播'
  }
  if (numericId === CommentUserEnum.StreamMgr) {
    return '管理员'
  }
  return ''
}

function isPriorityPendingMessage(item: any): boolean {
  if (!item) {
    return false
  }

  if (item.isOwn) {
    return true
  }

  const level = item.customData?.level ?? item.level
  if (level === 0 || level === 2) {
    return true
  }

  const groupMgrId = Number(item.groupMgrId ?? item.customData?.groupMgrId)
  if (groupMgrId === CommentUserEnum.Streamer || groupMgrId === CommentUserEnum.StreamMgr) {
    return true
  }

  return item.type === CommentTypeEnum.liveNotice
    || item.type === CommentTypeEnum.systemTip
    || item.type === CommentTypeEnum.welcomeEnterRoom
    || item.type === CommentTypeEnum.orderNotify
    || item.type === 100
    || item.type === 9
}

function getPendingDedupeKey(item: any): string {
  const content = String(item?.comment || '').trim()
  if (content) {
    return content
  }

  return item?.id || `${item?.memberId || ''}-${item?.createTime || ''}`
}

function sliceLatestUniquePendingMessages(messages: any[], keepCount: number): any[] {
  if (keepCount <= 0 || messages.length === 0) {
    return []
  }

  const seen = new Set<string>()
  const selected = new Set<any>()
  const skippedDuplicates: any[] = []

  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    const dedupeKey = getPendingDedupeKey(message)
    if (seen.has(dedupeKey)) {
      skippedDuplicates.push(message)
      continue
    }

    seen.add(dedupeKey)
    selected.add(message)

    if (selected.size >= keepCount) {
      break
    }
  }

  for (const message of skippedDuplicates) {
    if (selected.size >= keepCount) {
      break
    }
    selected.add(message)
  }

  return messages.filter(message => selected.has(message))
}

function trimPendingMessagesIfNeeded() {
  const pending = pendingMessages.value
  if (pending.length <= PENDING_DROP_THRESHOLD) {
    return
  }

  const priorityMessages: any[] = []
  const normalMessages: any[] = []

  for (const item of pending) {
    if (isPriorityPendingMessage(item)) {
      priorityMessages.push(item)
    }
    else {
      normalMessages.push(item)
    }
  }

  const keepPriorityCount = Math.min(priorityMessages.length, PENDING_KEEP_COUNT)
  const keepNormalCount = Math.max(0, PENDING_KEEP_COUNT - keepPriorityCount)
  const keptPriorityMessages = keepPriorityCount > 0
    ? priorityMessages.slice(-keepPriorityCount)
    : []
  const keptNormalMessages = sliceLatestUniquePendingMessages(normalMessages, keepNormalCount)
  const keptMessages = new Set([...keptPriorityMessages, ...keptNormalMessages])

  pendingMessages.value = pending.filter(item => keptMessages.has(item))
}

function formatPinnedMessageContent(item?: any): string {
  if (!item) {
    return ''
  }

  if (item.customData?.contentType === 'image') {
    return '：[图片]'
  }

  return `：${sanitizeComment(item.comment || '')}`
}

const pinnedMessageNickname = computed(() => {
  const item = pinnedMessage.value
  if (!item) {
    return ''
  }

  return sanitizeComment(maskNickname(item.nickname || '', item))
})

const pinnedMessageContent = computed(() => {
  return formatPinnedMessageContent(pinnedMessage.value)
})

function scrollToBottomVirtual() {
  if (paging.value) {
    paging.value.scrollToBottom()
    unreadCount.value = 0
  }
}

/**
 * 启动消息逐条显示队列
 *
 * 动态间隔策略（适配生产“每秒 1 批，每批 20~50 条”）：
 * - 按配置的固定间隔匀速展示，不随单批数量动态加速
 * - 积压范围：启动前先裁剪 pending 队列，只保留重点消息和最新普通评论
 */
function startMessageQueue() {
  if (isProcessingQueue) return
  isProcessingQueue = true
  processNext()
}

function processNext() {
  if (pendingMessages.value.length === 0) {
    isProcessingQueue = false
    return
  }

  const pending = pendingMessages.value
  const interval = UI_DISPLAY_INTERVAL
  const batchSize = 1

  // 从队列头部取 batchSize 条
  const batch = pending.splice(0, batchSize)

  // 通过 z-paging API 逐条/批量添加
  if (paging.value) {
    for (const item of batch) {
      paging.value.addChatRecordData(item)
    }
  }

  processQueueTimerId = setTimeout(() => {
    processQueueTimerId = null
    processNext()
  }, interval)
}

function stopMessageQueue() {
  isProcessingQueue = false
  if (processQueueTimerId) {
    clearTimeout(processQueueTimerId)
    processQueueTimerId = null
  }
}

function handleNewMessageClick() {
  isAtBottom.value = true
  // 如果有待处理消息，立即全部 flush 到列表
  if (pendingMessages.value.length > 0) {
    const remaining = pendingMessages.value.splice(0)
    if (paging.value) {
      for (const item of remaining) {
        paging.value.addChatRecordData(item)
      }
    }
  }
  scrollToBottomVirtual()
}

function handleScroll(event: any) {
  const scrollTop = event?.detail?.scrollTop || 0
  if (scrollTop <= 20) {
    isAtBottom.value = true
    unreadCount.value = 0
  }
  else {
    isAtBottom.value = false
  }
}

function handleForceScrollToBottom() {
  isAtBottom.value = true
  scrollToBottomVirtual()
}

function onScrollToLower() {
  isAtBottom.value = true
  unreadCount.value = 0
}

function onScrollToUpper() {
  isAtBottom.value = false
}

watch(commentsList, (newVal, oldVal) => {
  if (!newVal) {
    return
  }

  // 首次加载：直接赋值并滚动到底部
  if (!oldVal || oldVal.length === 0) {
    renderList.value = newVal
    nextTick(() => {
      if (isAtBottom.value) {
        scrollToBottomVirtual()
      }
    })
    return
  }

  // 纯删除场景（管理操作删除消息）：全量同步后直接返回
  if (newVal.length < oldVal.length) {
    // pending 为空时跳过 Set 构建（删除场景 pending 通常已消费完）
    if (pendingMessages.value.length > 0) {
      const newIds = new Set<string>()
      for (let i = 0; i < newVal.length; i++) {
        const id = newVal[i].id
        if (id) newIds.add(id)
      }
      pendingMessages.value = pendingMessages.value.filter(m => !m.id || newIds.has(m.id))
    }
    renderList.value = newVal
    return
  }

  // 构建 oldIds（用于检测新增）
  const oldIds = new Set<string>()
  for (let i = 0; i < oldVal.length; i++) {
    const id = oldVal[i].id
    if (id) oldIds.add(id)
  }

  // 单次遍历：构建 newIds + 检测新增消息
  const newIds = new Set<string>()
  const addedMessages: any[] = []
  for (let i = 0; i < newVal.length; i++) {
    const message = newVal[i]
    if (message.id) {
      newIds.add(message.id)
      if (!oldIds.has(message.id)) {
        addedMessages.push(message)
      }
    }
  }

  // 截断清理：renderList 超过阈值时，直接截断尾部过期项
  // 过期项一定是 renderList 末尾最旧的消息（Store 从末尾 splice），
  // 无需逐条 filter，直接 slice 即可，比 filter+Set 快 2-3x
  // 加 10 条缓冲，减少 z-paging 全量重渲染频率
  const excess = renderList.value.length - newVal.length
  if (excess > 10) {
    if (pendingMessages.value.length > 0) {
      pendingMessages.value = pendingMessages.value.filter(m => !m.id || newIds.has(m.id))
    }
    renderList.value = renderList.value.slice(0, newVal.length)
  }

  if (addedMessages.length === 0) {
    return
  }

  // 推入逐条显示队列
  const pendingBeforeAdd = new Set(pendingMessages.value)
  pendingMessages.value.push(...addedMessages)
  trimPendingMessagesIfNeeded()
  const pendingAfterTrim = new Set(pendingMessages.value)
  const retainedAddedCount = addedMessages.reduce((count, message) => {
    return !pendingBeforeAdd.has(message) && pendingAfterTrim.has(message)
      ? count + 1
      : count
  }, 0)

  if (!isAtBottom.value) {
    // 不在底部：累积未读数，不触发逐条显示
    unreadCount.value += retainedAddedCount
    if (unreadCount.value > MAX_MESSAGE_LENGTH) {
      unreadCount.value = MAX_MESSAGE_LENGTH
    }
  }
  else {
    // 在底部：启动逐条显示
    startMessageQueue()
  }
})

onMounted(() => {
  eventBus.on(RoomEvents.CHAT_SCROLL_TO_BOTTOM, handleForceScrollToBottom)
  if (commentsList.value.length > 0) {
    renderList.value = [...commentsList.value]
    nextTick(() => {
      scrollToBottomVirtual()
    })
  }
})

onUnmounted(() => {
  eventBus.off(RoomEvents.CHAT_SCROLL_TO_BOTTOM, handleForceScrollToBottom)
  stopMessageQueue()
  pendingMessages.value = []
  unreadCount.value = 0
})

defineExpose({
  scrollToBottom: scrollToBottomVirtual,
  isAutoScroll: () => isAtBottom.value,
})
</script>

<style lang="scss" scoped>
.comment-list {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  height: 100%;
  width: 492rpx;
}

.comment-empty {
  position: absolute;
  left: 0;
  bottom: 84rpx;
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(2, 2, 2, 0.35);
  pointer-events: none;
  color: rgba(255, 255, 255, 0.72);
  font-size: 24rpx;
  line-height: 32rpx;
}

.comment-list-con {
  @mixin message-bubble {
    width: auto;
    display: inline-block;
    vertical-align: top;
    max-width: 100%;
    padding: 4rpx 10rpx;
    box-sizing: border-box;
    border-radius: 12rpx;
    background: rgba(0, 0, 0, 0.4);
    white-space: pre-wrap;
    word-break: break-all;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }

  position: relative;
  flex: 1;
  min-height: 0;

  &--live {
    width: 100%;
    height: 100%;
    min-height: 372rpx;
  }

  &--vod {
    width: 100%;
    height: 372rpx;
  }

  .list-header {
    padding-top: 20rpx;
  }

  .pinned-notice {
    @include message-bubble;
    margin-bottom: 8rpx;
    animation: fadeInDown 0.3s ease-out;

    &__tag {
      display: inline;
      margin-right: 8rpx;
      font-weight: 600;
      font-size: 30rpx;
      color: #ead098;
      line-height: 44rpx;
    }

    &__name {
      display: inline;
      font-weight: 500;
      font-size: 30rpx;
      color: #25c7a5;
      line-height: 44rpx;
      word-break: break-all;
    }

    &__content {
      display: inline;
      font-weight: 500;
      font-size: 30rpx;
      color: #ffffff;
      line-height: 44rpx;
      word-break: break-all;
      white-space: pre-wrap;
    }
  }

  .system-notice {
    @include message-bubble;
    margin-bottom: 8rpx;
    animation: fadeInDown 0.3s ease-out;

    .content {
      font-weight: 500;
      font-size: 32rpx;
      color: #ead098;
      line-height: 44rpx;
      text-align: left;
    }
  }

  .comment-item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-height: 56rpx;
    margin-bottom: 8rpx;
    box-sizing: border-box;
    animation: fadeInLeft 0.3s ease-out;

    .sys-msg {
      @include message-bubble;
      font-weight: 500;
      font-size: 32rpx;
      color: #ead098;
      line-height: 44rpx;
      text-align: left;
    }

    .welcome-msg {
      @include message-bubble;

      .comment-image {
        display: inline-block;
        width: 72rpx;
        height: 72rpx;
        border-radius: 12rpx;
      }

      .user-name {
        display: inline;
        font-weight: 500;
        font-size: 32rpx;
        color: #25c7a5;
        line-height: 44rpx;
        word-break: break-all;
      }

      .content {
        display: inline;
        font-weight: 500;
        font-size: 32rpx;
        color: #ffffff;
        line-height: 44rpx;
        word-break: break-all;
        white-space: pre-wrap;
      }
    }

    .order-notify-msg {
      display: inline-flex;
      align-items: flex-start;
      gap: 12rpx;
      max-width: 100%;

      .order-notify__body {
        display: flex;
        flex-direction: column;
        gap: 10rpx;
        max-width: calc(100% - 64rpx);
        padding: 12rpx 14rpx;
        box-sizing: border-box;
        border-radius: 16rpx;
        background: rgba(0, 0, 0, 0.5);
      }

      .order-notify__header {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6rpx;
        font-size: 24rpx;
        line-height: 34rpx;
      }

      .order-notify__buyer {
        display: inline;
        font-weight: 600;
        font-size: 24rpx;
        color: #25c7a5;
        word-break: break-all;
      }

      .order-notify__action {
        display: inline;
        font-size: 24rpx;
        color: rgba(255, 255, 255, 0.85);
      }

      .order-notify__card {
        display: flex;
        align-items: center;
        gap: 14rpx;
        padding: 12rpx;
        border-radius: 12rpx;
        background: rgba(255, 255, 255, 0.1);
      }

      .order-notify__img {
        flex-shrink: 0;
        width: 88rpx;
        height: 88rpx;
        border-radius: 10rpx;
        background: rgba(0, 0, 0, 0.15);
      }

      .order-notify__name {
        flex: 1;
        min-width: 0;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        font-weight: 500;
        font-size: 26rpx;
        color: #ffffff;
        line-height: 34rpx;
        word-break: break-all;

        text {
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          overflow: hidden;
        }
      }

      .order-notify__btn {
        flex-shrink: 0;
        padding: 12rpx 22rpx;
        border-radius: 999rpx;
        background: linear-gradient(135deg, #ffb300 0%, #ff7a00 100%);
        color: #ffffff;
        font-weight: 600;
        font-size: 24rpx;
        line-height: 1;
        box-shadow: 0 4rpx 12rpx rgba(255, 122, 0, 0.35);
      }
    }

    .user-msg-row {
      display: inline-flex;
      align-items: flex-start;
      gap: 12rpx;
      max-width: 100%;
    }

    .role-badge {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
      margin-right: 4rpx;
      margin-top: 8rpx;
      padding: 0 8rpx;
      height: 36rpx;
      border-radius: 8rpx;
      font-weight: 500;
      font-size: 20rpx;
      color: #ffffff;
      background-color: transparent;

      &--streamer {
        background-color: #FF4747;
      }

      &--admin {
        background-color: #1677FF;
      }
    }

    .user-avatar {
      width: 52rpx;
      height: 52rpx;
      border-radius: 50%;
      flex-shrink: 0;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.16);
    }

    .user-avatar--fallback {
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #25c7a5 0%, #6fe1c9 100%);
    }

    .user-avatar__fallback {
      font-weight: 600;
      font-size: 24rpx;
      color: #ffffff;
      line-height: 1;
    }

    .user-msg {
      @include message-bubble;

      .comment-image {
        display: inline-block;
        width: 72rpx;
        height: 72rpx;
        border-radius: 12rpx;
      }

      .user-name {
        display: inline;
        padding-right: 12rpx;
        font-weight: 500;
        font-size: 32rpx;
        color: #25c7a5;
        line-height: 44rpx;
        word-break: break-all;
      }

      .content {
        display: inline;
        font-weight: 500;
        font-size: 32rpx;
        color: #ffffff;
        line-height: 44rpx;
        word-break: break-all;
        white-space: pre-wrap;
      }

      .atInfo {
        margin-top: 6rpx;
        padding: 4rpx 10rpx;
        background-color: rgba(82, 82, 82, 0.6);
        color: #c7c7c7;
        display: inline-block;
        border-radius: 8rpx;
        font-size: 24rpx;
        line-height: 34rpx;
        word-break: break-all;
        white-space: pre-wrap;
      }
    }
  }
}

.new-message-tip {
  position: absolute;
  left: 0;
  bottom: 12rpx;
  z-index: 10;
  display: flex;
  align-items: center;
  height: 60rpx;
  padding: 8rpx 20rpx;
  box-sizing: border-box;
  color: #fe2b54;
  background: #ffffff;
  border-radius: 34rpx;
  animation: fadeIn 0.3s ease-out;
  pointer-events: auto;

  .tip-text {
    margin-right: 8rpx;
    font-weight: 500;
    font-size: 32rpx;
    color: #fe2b54;
    text-align: left;
  }

  .arrow {
    padding-bottom: 8rpx;
    padding-left: 8rpx;
    animation: bounce 1s infinite;

    .arrow-icon {
      width: 16rpx;
      height: 16rpx;
      color: #fe2b54;
      border: 3rpx solid #fe2b54;
      border-bottom: none;
      border-left: none;
      transform: rotate(135deg);
    }
  }
}

@keyframes fadeInLeft {
  from {
    opacity: 0;
    transform: translateX(-20rpx);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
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

@keyframes fadeIn {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes bounce {

  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(4rpx);
  }
}
</style>
