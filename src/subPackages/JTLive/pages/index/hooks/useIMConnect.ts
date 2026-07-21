/**
 * @module pages/index/hooks/useIMConnect
 * @description IM 连接 Hook - 直播页与 IM 评论实例之间的桥接层
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 直播页与 IM 评论实例之间的页面级桥接层。
 * 负责连接、断开、接收消息后写入评论 Store，以及发送评论。
 * 页面本身不直接依赖 IM SDK，而是统一经由这里做状态收口。
 *
 * @features
 * - IM连接管理：initIM/disconnectIM/reconnectIM/restoreIMForPageShow
 * - 消息处理：handleIMMessage 接收并转换消息到评论 Store
 * - 评论发送：sendComment 统一处理评论发送
 * - 状态管理：connectionStatus/errorMessage
 * - 消息去重：processedMessageIds LRU缓存防止重复消息
 * - 控制消息：emitControlMessage 转换控制消息到领域事件
 * - 互斥会话：acquireExclusiveIMSession 防止多页面同时连接
 *
 * @interface IMConnectConfig
 * - courseTplId: 课程模板 ID
 * - imGroupId: IM 群组 ID
 * - playEndTime: 直播结束时间
 * - liveType: 直播类型（0=录播，1=直播）
 *
 * @returns
 * - connectionStatus: 连接状态（disconnected/connecting/connected/error）
 * - errorMessage: 错误信息
 * - initIM/disconnectIM: 连接/断开
 * - sendComment: 发送评论
 */

import { onBeforeUnmount, ref, computed } from 'vue'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { IMEvents, InteractionEvents, LiveEvents, ProductEvents, RoomEvents } from '@/subPackages/JTLive/core/event/types'
import { CommentTypeEnum, isCommentMessage, isControlMessage } from '@/subPackages/JTLive/modules/im/constants/comment'
import { IMLiveInstance } from '@/subPackages/JTLive/modules/im/legacy/useIMComment'
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment'
import type { JTLiveCourseDetail } from '@/subPackages/JTLive/types/room'
import type { CommentItem } from '@/subPackages/JTLive/modules/im/types'
import { MessageDispatcher } from '@/subPackages/JTLive/modules/im/core/message-dispatcher'
import { reportInitFail, reportViewException } from '@/subPackages/JTLive/modules/player/liveMonitor'
import {
  ConnectionState,
  ConnectionEvent,
  ConnectionStateMachine,
} from '@/subPackages/JTLive/modules/im/core/connection-state-machine'
import {
  acquireExclusiveIMSession,
  createIMSessionOwnerId,
  releaseExclusiveIMSession,
} from '@/utils/im-session-registry'

/**
 * IM 连接配置
 */
export interface IMConnectConfig {
  /** 课程模板 ID */
  courseTplId: string
  /** IM 群组 ID */
  imGroupId: string
  /** 直播结束时间 */
  playEndTime: string
  /** 直播类型：0=录播，1=直播；当前 JTLive 正常场景为 1 */
  liveType: 0 | 1
  /** 课程详情响应式对象（用于 IM 事件同步禁言状态） */
  liveCourseDetailReactive?: JTLiveCourseDetail
}

/**
 * IM 连接状态
 */
export type IMConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

const MAX_PROCESSED_MESSAGE_IDS = 5000

function normalizeMessageId(value: unknown): string {
  if (value == null) {
    return ''
  }

  return String(value).trim()
}

const DIRECT_INTERACTION_EVENT_MAP: Record<string, InteractionEvents> = {
  winPrizeStart: InteractionEvents.LOTTERY,
  winPrizeFinish: InteractionEvents.LOTTERY,
  winPrizeOther: InteractionEvents.LOTTERY,
  lottery_publish_notify: InteractionEvents.WELFARE_ISSUE,
  lottery_winning_notify: InteractionEvents.WELFARE_ISSUE,
  lottery_cancel_notify: InteractionEvents.WELFARE_ISSUE,
  lottery_participant_update: InteractionEvents.WELFARE_ISSUE,
  check_in_start: InteractionEvents.CHECK_IN,
  check_in_end: InteractionEvents.CHECK_IN,
  check_in_stats: InteractionEvents.CHECK_IN,
}

const STRING_CONTROL_MESSAGE_TYPES = new Set<string>([
  String(CommentTypeEnum.verifyUseridNotify),
  String(CommentTypeEnum.imLoginNotify),
  String(CommentTypeEnum.liveRecordGenerate),
])

/**
 * IM 连接 Hook
 */
export function useIMConnect() {
  /** 当前页面对应的 IM 实例 */
  let imInstance: IMLiveInstance | null = null
  const sessionOwnerId = createIMSessionOwnerId('JTLive')
  let lastConfig: IMConnectConfig | null = null
  let shouldRestoreOnPageShow = false
  let operationQueue: Promise<void> = Promise.resolve()
  let connectAttemptId = 0

  /** IM 连接状态机 */
  const stateMachine = new ConnectionStateMachine(5)

  /** 状态机版本号（每次转换递增，驱动 computed 响应式更新） */
  const fsmVersion = ref(0)

  /** 状态机状态到连接状态的映射 */
  const FSM_TO_STATUS_MAP: Record<ConnectionState, IMConnectionStatus> = {
    [ConnectionState.IDLE]: 'disconnected',
    [ConnectionState.CONNECTING]: 'connecting',
    [ConnectionState.CONNECTED]: 'connected',
    [ConnectionState.DISCONNECTED]: 'disconnected',
    [ConnectionState.RECONNECTING]: 'connecting',
    [ConnectionState.FAILED]: 'error',
  }

  /** 包装状态机转换，同时触发响应式更新 */
  function fsmTransition(event: ConnectionEvent): boolean {
    const result = stateMachine.transition(event)
    if (result) {
      fsmVersion.value++
    }
    return result
  }

  /** IM 连接状态（由状态机派生，通过 fsmVersion 驱动响应式） */
  const connectionStatus = computed<IMConnectionStatus>(() => {
    void fsmVersion.value // 触发依赖收集
    return FSM_TO_STATUS_MAP[stateMachine.getState()] || 'disconnected'
  })

  /** 最近一次连接错误信息 */
  const errorMessage = ref<string | null>(null)

  /** 评论消息存储 */
  const commentStore = useCommentStore()
  const eventBus = useEventBus()
  const userStore = useUserStoreWithoutSetup()
  const processedMessageIds = new Map<string, true>()

  function hasProcessedMessage(messageKey: string): boolean {
    if (!messageKey) {
      return false
    }

    if (!processedMessageIds.has(messageKey)) {
      return false
    }

    // 复用插入顺序实现轻量 LRU，重复命中的消息继续留在最近窗口内。
    processedMessageIds.delete(messageKey)
    processedMessageIds.set(messageKey, true)
    return true
  }

  function markProcessedMessage(messageKey: string): void {
    if (!messageKey) {
      return
    }

    if (processedMessageIds.has(messageKey)) {
      processedMessageIds.delete(messageKey)
    }

    processedMessageIds.set(messageKey, true)

    while (processedMessageIds.size > MAX_PROCESSED_MESSAGE_IDS) {
      const oldestKey = processedMessageIds.keys().next().value
      if (!oldestKey) {
        break
      }
      processedMessageIds.delete(oldestKey)
    }
  }

  function toNumericMessageType(value: unknown): number | null {
    if (typeof value === 'number') {
      return value
    }

    if (typeof value === 'string') {
      const numericValue = Number(value)
      return Number.isNaN(numericValue) ? null : numericValue
    }

    return null
  }

  function getCurrentUserId(): string {
    return normalizeMessageId(userStore.userInfo?.id || userStore.userInfo?.userId)
  }

  function extractPayload(message: Record<string, any>): Record<string, any> {
    const rawPayload = message?.payload
    const candidates = [rawPayload?.data, rawPayload?.userDefinedField]

    for (const candidate of candidates) {
      if (typeof candidate !== 'string' || !candidate.trim()) {
        continue
      }

      try {
        const parsed = JSON.parse(candidate)
        if (parsed && typeof parsed === 'object') {
          return parsed
        }
      }
      catch (error) {
        console.warn('[useIMConnect] 解析 IM payload 失败:', error)
      }
    }

    return {}
  }

  function parseJsonObject(value: unknown): Record<string, any> {
    if (typeof value !== 'string') {
      return {}
    }

    const text = value.trim()
    if (!text || !text.startsWith('{')) {
      return {}
    }

    try {
      const parsed = JSON.parse(text)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, any>
        : {}
    }
    catch {
      return {}
    }
  }

  function createMessageFingerprint(message: Record<string, any>): string {
    return [
      toNumericMessageType(message.type) ?? '',
      normalizeMessageId(message.comment),
      normalizeMessageId(message.memberId),
      normalizeMessageId(message.createTime),
      normalizeMessageId(message.nickname),
    ].join('|')
  }

  function getMessageIdentityKeys(message: Partial<CommentItem> | Record<string, any>): string[] {
    const rawMessage = message as Record<string, any>
    const candidates = [
      message.id,
      message.imCommentId,
      rawMessage.ID,
      rawMessage.commentId,
      rawMessage.customData?.messageID,
    ]

    return [...new Set(candidates.map(normalizeMessageId).filter(Boolean))]
  }

  function resolveMessageKey(message: Record<string, any>): string {
    return getMessageIdentityKeys(message)[0] || createMessageFingerprint(message)
  }

  function resolveDirectInteractionType(message: CommentItem): string {
    const candidates = [
      message.type,
      message.customData?.type,
      message.customData?.eventType,
      message.customData?.msgType,
      message.customData?.subType,
    ]

    return candidates.find((value) => {
      return typeof value === 'string' && !!DIRECT_INTERACTION_EVENT_MAP[value]
    }) || ''
  }

  function emitDirectInteractionMessage(type: string, message: CommentItem) {
    const eventType = DIRECT_INTERACTION_EVENT_MAP[type]
    if (!eventType) {
      return
    }

    eventBus.emit(eventType, {
      data: message,
    })
  }

  function resolveStringControlType(message: CommentItem): string {
    // ✅ 修复：优先从 customData 获取原始字符串类型
    // 因为 normalizeIncomingMessage 中 toNumericMessageType 可能已将 message.type 转为 NaN
    // 导致字符串控制类型（如 'live_record_generate_notify'）无法被识别
    const candidates = [
      message.customData?.type,       // ← 原始类型（最高优先级）
      message.customData?.eventType,
      message.customData?.msgType,
      message.customData?.subType,
      message.type,                   // ← 后备（可能已被转为数字或 NaN）
    ]

    return candidates.find((value) => {
      return typeof value === 'string' && STRING_CONTROL_MESSAGE_TYPES.has(value)
    }) || ''
  }

  function findMessageByAnyId(targetId: string): CommentItem | null {
    const normalizedTargetId = normalizeMessageId(targetId)
    if (!normalizedTargetId) {
      return null
    }

    const messages = commentStore.messages as CommentItem[]
    return messages.find((item) => {
      return getMessageIdentityKeys(item).includes(normalizedTargetId)
    }) || null
  }

  function removeCommentByAnyId(targetId: string): boolean {
    const targetMessage = findMessageByAnyId(targetId)
    if (!targetMessage) {
      return false
    }

    commentStore.removeMessage(targetMessage.id)
    eventBus.emit(IMEvents.COMMENT_DELETE, { commentId: normalizeMessageId(targetId) })
    return true
  }

  function resolveDeleteTargetIds(message: Record<string, any>): string[] {
    const candidates = [
      message.imCommentId,
      message.commentId,
      message.comment,
      message.customData?.messageID,
    ]

    return [...new Set(candidates.map(normalizeMessageId).filter(Boolean))]
  }

  function resolvePinnedTargetId(message: Record<string, any>): string {
    const candidates = [
      message.commentId,
      message.customData?.messageID,
      message.imCommentId,
      message.comment,
    ]

    return candidates.map(normalizeMessageId).find(Boolean) || ''
  }

  function isCurrentUserTarget(message: Record<string, any>): boolean {
    const currentUserId = getCurrentUserId()
    if (!currentUserId) {
      return false
    }

    return [
      message.memberId,
      message.comment,
      message.targetUserId,
    ].some(value => normalizeMessageId(value) === currentUserId)
  }

  function resolveProductId(payload: Record<string, any>): string {
    // 商品上下架消息中，商品 ID 可能位于以下位置：
    // 1. payload 顶层：goodsId, productId
    // 2. payload.customData：goodsId, productId（normalizeIncomingMessage 后的商品字段）
    // 3. payload.comment 或 payload.content（部分旧消息格式）
    const customData = payload?.customData || {}
    const commentGoods = parseJsonObject(payload.comment || customData.comment)
    const contentGoods = parseJsonObject(payload.content || customData.content)
    const productId = payload.goodsId
      || payload.productId
      || customData.goodsId
      || customData.productId
      || commentGoods.goodsId
      || commentGoods.productId
      || contentGoods.goodsId
      || contentGoods.productId
      || ''
    return String(productId || '')
  }

  /**
   * 解析商品售罄状态（type 24），取值位置与 resolveProductId 对齐：
   * 顶层 → customData → comment/content JSON。返回 0=售罄 1=未售罄，缺失时默认 1（未售罄）。
   */
  function resolveIsSoldOut(payload: Record<string, any>): number {
    const customData = payload?.customData || {}
    const commentGoods = parseJsonObject(payload.comment || customData.comment)
    const contentGoods = parseJsonObject(payload.content || customData.content)
    const raw = payload.isSoldOut ?? customData.isSoldOut ?? commentGoods.isSoldOut ?? contentGoods.isSoldOut
    if (raw === undefined || raw === null || raw === '') {
      return 1
    }
    return Number(raw) === 0 ? 0 : 1
  }

  function resolveKickOutContent(message: Record<string, any>, fallbackContent: string): string {
    return String(
      message.customData?.content
      || message.customData?.reason
      || message.reason
      || fallbackContent,
    ).trim() || fallbackContent
  }

  function resolvePopupPayload(message: Record<string, any>): { title: string, content: string } {
    const title = String(
      message.customData?.title
      || message.customData?.popupTitle
      || '',
    ).trim()
    const content = String(
      message.customData?.content
      || message.customData?.popupContent
      || message.comment
      || '',
    ).trim()

    return { title, content }
  }

  function resolvePlaybackUrl(message: Record<string, any>): string {
    // ✅ 修复：后端返回的字段名是 m3u8Url，需要添加此字段检查
    return String(
      message.customData?.playbackUrl
      || message.customData?.m3u8Url         // ← 新增：后端实际返回的字段名
      || message.customData?.livePlaybackUrl
      || message.customData?.playBackUrl
      || message.playbackUrl
      || message.m3u8Url                     // ← 新增：顶层字段检查
      || message.livePlaybackUrl
      || '',
    ).trim()
  }

  function emitStringControlMessage(type: string, message: CommentItem) {
    eventBus.emit(IMEvents.CONTROL_MESSAGE, {
      type,
      data: message,
    })

    switch (type) {
      case CommentTypeEnum.liveRecordGenerate: {
        const playbackUrl = resolvePlaybackUrl(message)
        if (!playbackUrl) {
          return
        }

        eventBus.emit(LiveEvents.PLAYBACK_READY, {
          playbackUrl,
          data: message,
        })
        break
      }
      default:
        break
    }
  }

  function handlePinnedMessage(message: Record<string, any>) {
    const targetId = resolvePinnedTargetId(message)
    if (!targetId) {
      return
    }

    const targetMessage = findMessageByAnyId(targetId)
    if (!targetMessage) {
      return
    }

    const currentPinned = commentStore.pinnedMessage as CommentItem | null
    if (currentPinned?.id && currentPinned.id !== targetMessage.id) {
      const restored = commentStore.showMessage(currentPinned.id)
      // 降级处理：原消息已被截断（超过上限被清理），将旧置顶消息转为普通消息重新插入列表
      if (!restored) {
        const normalMessage = {
          ...currentPinned,
          isPinned: false,
          customData: { ...currentPinned.customData, isHidden: false },
        }
        commentStore.addMessages([normalMessage as CommentItem])
      }
    }

    commentStore.hideMessage(targetMessage.id)
    commentStore.setPinnedMessage({
      ...targetMessage,
      isPinned: true,
    })
  }

  function normalizeIncomingMessage(rawMessage: Record<string, any>): CommentItem | null {
    if (!rawMessage || typeof rawMessage !== 'object') {
      return null
    }

    const payload = extractPayload(rawMessage)
    const rawBusinessType = payload.type ?? payload.msgType ?? payload.messageType ?? rawMessage.type
    const type = toNumericMessageType(rawBusinessType)
    const messageId = normalizeMessageId(
      rawMessage.id || rawMessage.ID || payload.id || payload.imCommentId,
    )
    const imCommentId = normalizeMessageId(
      rawMessage.imCommentId || rawMessage.ID || payload.imCommentId || rawMessage.id || payload.id,
    )
    const createTime = rawMessage.createTime
      || payload.createTime
      || (rawMessage.time ? new Date(Number(rawMessage.time) * 1000).toISOString() : new Date().toISOString())

    return {
      id: messageId || imCommentId || `msg-${Date.now()}-${Math.random()}`,
      courseId: String(payload.courseId || rawMessage.courseId || ''),
      type: type ?? rawBusinessType ?? 0,
      comment: String(payload.comment || rawMessage.comment || payload.content || rawMessage.content || ''),
      nickname: String(payload.nickName || payload.nickname || rawMessage.nickName || rawMessage.nickname || rawMessage.nick || payload.memberName || rawMessage.memberName || '匿名用户'),
      img: String(payload.img || rawMessage.img || payload.avatar || rawMessage.avatar || payload.memberImg || rawMessage.memberImg || '').replace(/^0$/, ''),
      memberId: String(payload.memberId || rawMessage.memberId || payload.sender || rawMessage.sender || rawMessage.from || ''),
      // 支持两种字段名：groupMgrId 和 groupMgrId（API返回的字段名）
      groupMgrId: payload.groupMgrId ?? rawMessage.groupMgrId ?? payload.groupMgrId ?? rawMessage.groupMgrId,
      createTime: String(createTime),
      imCommentId: imCommentId || messageId || undefined,
      // 评论引用字段
      atReceiver: payload.atReceiver || rawMessage.atReceiver || undefined,
      atContent: payload.atContent || rawMessage.atContent || undefined,
      customData: {
        ...(payload.customData || {}),
        ...(rawMessage.customData || {}),
        ...payload,
        ...rawMessage,
        level: payload.level ?? rawMessage.level ?? 1,
        // 支持两种字段名
        groupMgrId: payload.groupMgrId ?? rawMessage.groupMgrId ?? payload.groupMgrId ?? rawMessage.groupMgrId,
        contentType: payload.contentType ?? rawMessage.contentType,
        imageUrl: payload.imageUrl ?? rawMessage.imageUrl,
        messageID: imCommentId || messageId || '',
        hideColon: false,
        isHidden: false,
      },
    }
  }

  /**
   * 评论消息安全网去重
   *
   * 去重策略（双层防御）：
   * 1. 第一层（主去重）：processedMessageIds LRU Map（5000条上限），基于消息ID/指纹去重
   * 2. 第二层（安全网）：本函数，基于 Store 已有消息的多重 ID 交叉比对
   *
   * 正常情况下第一层已覆盖 99.9% 的去重，本函数仅作为边界场景的安全网。
   */
  function filterDuplicateComments(messages: CommentItem[]): CommentItem[] {
    const seenKeys = new Set<string>()
    const existingMessages = commentStore.messages as CommentItem[]

    existingMessages.forEach((message) => {
      getMessageIdentityKeys(message).forEach(key => seenKeys.add(key))
    })

    return messages.filter((message) => {
      const keys = getMessageIdentityKeys(message)
      if (!keys.length) {
        return true
      }

      const hasDuplicate = keys.some(key => seenKeys.has(key))
      if (hasDuplicate) {
        return false
      }

      keys.forEach(key => seenKeys.add(key))
      return true
    })
  }

  function emitControlMessage(message: CommentItem) {
    const messageType = toNumericMessageType(message.type)
    if (messageType == null) {
      return
    }

    const shouldHandleAsSideEffect = isControlMessage(messageType) || messageType === CommentTypeEnum.messagePin
    if (!shouldHandleAsSideEffect) {
      return
    }

    // 所有 IM 控制消息统一在这里转成领域事件，避免商品、红包、优惠券等能力各自解析原始 IM 载荷。
    if (isControlMessage(messageType)) {
      eventBus.emit(IMEvents.CONTROL_MESSAGE, {
        type: String(messageType),
        data: message,
      })
    }

    const productId = resolveProductId(message)

    switch (messageType) {
      case CommentTypeEnum.delete:
        resolveDeleteTargetIds(message).forEach(removeCommentByAnyId)
        break
      case CommentTypeEnum.deleteAndBlock:
        resolveDeleteTargetIds(message).forEach(removeCommentByAnyId)
        if (isCurrentUserTarget(message)) {
          commentStore.setSelfMuted(true)
          if (lastConfig?.liveCourseDetailReactive) {
            lastConfig.liveCourseDetailReactive.isMute = true
          }
        }
        break
      case CommentTypeEnum.block:
        if (isCurrentUserTarget(message)) {
          commentStore.setSelfMuted(true)
          if (lastConfig?.liveCourseDetailReactive) {
            lastConfig.liveCourseDetailReactive.isMute = true
          }
        }
        break
      case CommentTypeEnum.relieveMute:
        if (isCurrentUserTarget(message)) {
          commentStore.setSelfMuted(false)
          if (lastConfig?.liveCourseDetailReactive) {
            lastConfig.liveCourseDetailReactive.isMute = false
          }
        }
        break
      case CommentTypeEnum.muteAll:
        commentStore.setGlobalMuted(true)
        if (lastConfig?.liveCourseDetailReactive) {
          lastConfig.liveCourseDetailReactive.isAllMute = true
        }
        eventBus.emit(RoomEvents.ROOM_MUTE_ALL, { muteAll: true })
        break
      case CommentTypeEnum.relieveMuteAll:
        commentStore.setGlobalMuted(false)
        if (lastConfig?.liveCourseDetailReactive) {
          lastConfig.liveCourseDetailReactive.isAllMute = false
        }
        eventBus.emit(RoomEvents.ROOM_UNMUTE_ALL)
        break
      case CommentTypeEnum.kickOff:
        if (isCurrentUserTarget(message)) {
          eventBus.emit(RoomEvents.USER_KICKED_OUT, {
            content: resolveKickOutContent(message, '您已被移出当前直播间'),
            reason: 'kickoff',
          })
        }
        break
      case CommentTypeEnum.repeatIpKickOut:
        if (isCurrentUserTarget(message)) {
          eventBus.emit(RoomEvents.USER_KICKED_OUT, {
            content: resolveKickOutContent(message, '当前账号因重复 IP 已被移出直播间'),
            reason: 'repeat-ip',
          })
        }
        break
      case CommentTypeEnum.liveNotice:
        eventBus.emit(RoomEvents.ROOM_NOTICE, {
          content: String(message.comment || ''),
        })
        break
      case CommentTypeEnum.liveNoticeCancel:
        eventBus.emit(RoomEvents.ROOM_NOTICE, {
          content: '',
        })
        break
      case CommentTypeEnum.popup: {
        const popupPayload = resolvePopupPayload(message)
        if (!popupPayload.content) {
          break
        }

        eventBus.emit(RoomEvents.ROOM_POPUP, {
          ...popupPayload,
          data: message,
        })
        break
      }
      case CommentTypeEnum.productSortChange:
        eventBus.emit(ProductEvents.PRODUCT_SORT_CHANGE, { productId, data: message })
        break
      case CommentTypeEnum.recommendProductChange:
        eventBus.emit(ProductEvents.RECOMMEND_PRODUCT_CHANGE, { productId, data: message })
        break
      case CommentTypeEnum.goodsUpTip:
        eventBus.emit(ProductEvents.PRODUCT_UP, { productId, data: message })
        break
      case CommentTypeEnum.goodsDownTip:
        eventBus.emit(ProductEvents.PRODUCT_DOWN, { productId, data: message })
        break
      case CommentTypeEnum.productExplain:
        eventBus.emit(ProductEvents.PRODUCT_EXPLAIN, { productId, data: message })
        break
      case CommentTypeEnum.productExplainEnd:
        eventBus.emit(ProductEvents.PRODUCT_EXPLAIN_END)
        break
      case CommentTypeEnum.enableMiniCart:
        eventBus.emit(ProductEvents.MINI_CART_ENABLED)
        break
      case CommentTypeEnum.disableMiniCart:
        eventBus.emit(ProductEvents.MINI_CART_DISABLED)
        break
      case CommentTypeEnum.enablePriceDisplay:
        eventBus.emit(ProductEvents.PRICE_DISPLAY_ENABLED)
        break
      case CommentTypeEnum.disablePriceDisplay:
        eventBus.emit(ProductEvents.PRICE_DISPLAY_DISABLED)
        break
      case CommentTypeEnum.productSoldOut: {
        // type 24：售罄/取消售罄合为单事件，消息体携带 productId + isSoldOut（0=售罄 1=未售罄）
        const isSoldOut = resolveIsSoldOut(message)
        eventBus.emit(ProductEvents.PRODUCT_SOLD_OUT, { productId, isSoldOut, data: message })
        break
      }
      case CommentTypeEnum.productHotSale:
        eventBus.emit(ProductEvents.PRODUCT_HOT_SALE, { productId, data: message })
        break
      case CommentTypeEnum.enableProductHotSale:
        eventBus.emit(ProductEvents.PRODUCT_HOT_SALE_ENABLED)
        break
      case CommentTypeEnum.cancelProductHotSale:
        eventBus.emit(ProductEvents.PRODUCT_HOT_SALE_CANCELLED, { productId, data: message })
        break
      case CommentTypeEnum.liveCoupon:
      case CommentTypeEnum.couponIssue:
        eventBus.emit(InteractionEvents.COUPON_ISSUE, { data: message })
        break
      case CommentTypeEnum.redPacket:
        eventBus.emit(InteractionEvents.RED_PACKET, { data: message })
        break
      case CommentTypeEnum.lottery:
        eventBus.emit(InteractionEvents.LOTTERY, { data: message })
        break
      case CommentTypeEnum.pointsChange:
        eventBus.emit(InteractionEvents.POINTS_CHANGE, { data: message })
        break
      case CommentTypeEnum.welfareIssue:
        eventBus.emit(InteractionEvents.WELFARE_ISSUE, { data: message })
        break
      case CommentTypeEnum.clearComments:
        commentStore.clearMessages()
        commentStore.setPinnedMessage(null)
        break
      case CommentTypeEnum.messagePin:
        handlePinnedMessage(message)
        break
      default:
        break
    }
  }

  /**
   * 重置当前 IM 会话对应的评论态，避免重进直播间时残留上一次房间消息。
   */
  function resetCommentSession() {
    processedMessageIds.clear()
    commentStore.reset()
  }

  function buildIMDebugMeta(config?: Partial<IMConnectConfig> | null) {
    return {
      sessionOwnerId,
      courseTplId: String(config?.courseTplId || lastConfig?.courseTplId || ''),
      imGroupId: String(config?.imGroupId || lastConfig?.imGroupId || ''),
      liveType: config?.liveType ?? lastConfig?.liveType ?? '',
      hasInstance: !!imInstance,
      shouldRestoreOnPageShow,
      fsmState: stateMachine.getState(),
    }
  }

  function enqueueOperation<T>(task: () => Promise<T>): Promise<T> {
    const nextOperation = operationQueue.then(task, task)
    operationQueue = nextOperation.then(() => undefined, () => undefined)
    return nextOperation
  }

  /**
   * 初始化 IM 连接并注册消息回调。
   *
   * @description
   * `IMLiveInstance` 内部会继续处理登录、加群和历史消息拉取，
   * 这里主要负责把页面需要的参数组装好，并接住连接态。
   */
  async function initIMCore(config: IMConnectConfig): Promise<void> {
    const nextConfig: IMConnectConfig = { ...config }
    let nextInstance: IMLiveInstance | null = null
    const attemptId = ++connectAttemptId
    const scope = `JTLive:${nextConfig.courseTplId}:${nextConfig.imGroupId}`

    try {
      lastConfig = nextConfig
      shouldRestoreOnPageShow = false
      errorMessage.value = null
      resetCommentSession()

      console.log('[useIMConnect] 开始初始化 IM', {
        attemptId,
        ...buildIMDebugMeta(nextConfig),
        scope,
      })

      // 状态机：发起连接
      fsmTransition(ConnectionEvent.CONNECT)


      await acquireExclusiveIMSession({
        ownerId: sessionOwnerId,
        scope,
        release: async () => {
          console.warn('[useIMConnect] 当前 IM 会话被抢占，准备释放旧实例', {
            attemptId,
            ...buildIMDebugMeta(nextConfig),
            scope,
          })
          // 直播页被别的分包抢占时，只释放 IM，不把“回到页面后自动补连”语义丢掉。
          await disconnectIMCore({
            releaseSession: false,
            preserveReconnectOnPageShow: true,
          })
        },
      })

      console.log('[useIMConnect] 已获取 IM 独占会话', {
        attemptId,
        ...buildIMDebugMeta(nextConfig),
        scope,
      })

      nextInstance = new IMLiveInstance(
        nextConfig.courseTplId,
        nextConfig.imGroupId,
        nextConfig.playEndTime,
        nextConfig.liveType,
        handleIMMessage,
      )
      imInstance = nextInstance

      // 超时保护：IM SDK joinGroup/login 在真机弱网下可能永久挂起，
      // 10s 未就绪则 reject，避免 initStatus 永久卡在 loading 导致黑屏。
      const IM_READY_TIMEOUT_MS = 10 * 1000
      await Promise.race([
        nextInstance.waitUntilReady(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('IM 连接超时，请检查网络后重试')), IM_READY_TIMEOUT_MS)
        ),
      ])

      // 状态机：连接成功
      fsmTransition(ConnectionEvent.SUCCESS)
      console.log('[useIMConnect] IM 初始化完成', {
        attemptId,
        ...buildIMDebugMeta(nextConfig),
        scope,
      })
    }
    catch (error) {
      console.error('[useIMConnect] IM 初始化失败，进入回收流程', {
        attemptId,
        ...buildIMDebugMeta(nextConfig),
        scope,
        error,
      })
      if (nextInstance) {
        try {
          nextInstance.dispose('IM 初始化失败，实例已废弃')
          await nextInstance.logout()
        }
        catch (logoutError) {
          console.warn('[useIMConnect] IM 初始化失败后的销毁失败:', logoutError)
        }
      }

      if (imInstance === nextInstance) {
        imInstance = null
      }

      await releaseExclusiveIMSession(sessionOwnerId)
      // 状态机：连接失败
      fsmTransition(ConnectionEvent.FAIL)
      errorMessage.value = error instanceof Error ? error.message : 'IM 连接失败'
      console.error('[useIMConnect] IM 连接失败:', error)
      try {
        const imMsg = error instanceof Error ? error.message : String(error)
        const isTimeout = imMsg.includes('超时')
        if (isTimeout) {
          reportInitFail('im', imMsg)
          reportViewException('im_timeout', imMsg)
        } else {
          reportViewException('im_fail', imMsg)
        }
      }
      catch (_e) { /* 上报失败不影响主流程 */ }
      throw error
    }
  }

  async function initIM(config: IMConnectConfig): Promise<void> {
    await enqueueOperation(() => initIMCore(config))
  }

  /**
   * 处理 IM 消息。
   *
   * @description
   * 接收 IM SDK 的原始消息并转成评论 Store 可消费的结构。
   * 控制消息和评论消息在这里分流，避免控制消息污染评论列表。
   */
  function handleIMMessage(messages: any[]) {
    try {
      // ✅ 兼容处理：支持两种传入格式
      // 格式 1: 直接传入消息数组 [msg1, msg2, ...]
      // 格式 2: 传入嵌套数组 [[msg1, msg2, ...]]（SDK 事件传递可能多包装一层）
      let messageList = messages
      if (Array.isArray(messages) && messages.length === 1 && Array.isArray(messages[0])) {
        messageList = messages[0]
      }

      if (!messageList || messageList.length === 0) {
        return
      }

      const commentMessages: CommentItem[] = []

      messageList.forEach((rawMessage, idx) => {
        const normalizedMessage = normalizeIncomingMessage(rawMessage as Record<string, any>)
        if (!normalizedMessage) {
          return
        }

        const messageKey = resolveMessageKey(normalizedMessage)

        // ✅ 修复：优先检查字符串控制消息类型（如 'live_record_generate_notify'）
        // 这类消息需要立即处理，不能等待数字类型转换
        const stringControlType = resolveStringControlType(normalizedMessage)
        if (stringControlType) {
          if (hasProcessedMessage(messageKey)) {
            return
          }
          markProcessedMessage(messageKey)
          emitStringControlMessage(stringControlType, normalizedMessage)
          return
        }

        // ✅ 其次检查直接互动事件类型（非控制消息）
        const directInteractionType = resolveDirectInteractionType(normalizedMessage)
        if (directInteractionType) {
          if (hasProcessedMessage(messageKey)) {
            return
          }
          markProcessedMessage(messageKey)
          emitDirectInteractionMessage(directInteractionType, normalizedMessage)
          return
        }

        // ✅ 最后处理数字类型消息（评论、控制消息等）
        const messageType = toNumericMessageType(normalizedMessage.type)
        if (messageType == null) {
          return
        }

        // [DEBUG] 下单通知消息调试：确认 type=30 消息是否到达前端及其载荷
        if (messageType === CommentTypeEnum.orderNotify) {
          console.log('[useIMConnect][orderNotify] 收到下单通知 type=30', {
            id: normalizedMessage.id,
            nickname: normalizedMessage.nickname,
            memberId: normalizedMessage.memberId,
            productId: normalizedMessage.customData?.productId,
            productName: normalizedMessage.customData?.productName,
            productImg: normalizedMessage.customData?.productImg,
            amount: normalizedMessage.customData?.amount,
            customData: normalizedMessage.customData,
          })
        }

        const shouldHandleMessage = messageType === CommentTypeEnum.messagePin
          || isControlMessage(messageType)
          || isCommentMessage(messageType)
        if (!shouldHandleMessage) {
          return
        }

        if (hasProcessedMessage(messageKey)) {
          return
        }
        markProcessedMessage(messageKey)

        if (messageType === CommentTypeEnum.messagePin) {
          emitControlMessage(normalizedMessage)
          return
        }

        if (isControlMessage(messageType)) {
          emitControlMessage(normalizedMessage)
          return
        }

        if (isCommentMessage(messageType)) {
          commentMessages.push(normalizedMessage)
        }
      })

      const newCommentMessages = filterDuplicateComments(commentMessages)
      if (newCommentMessages.length > 0) {
        commentStore.addMessages(newCommentMessages)
      }
    }
    catch (error) {
      console.error('[useIMConnect] 处理消息失败:', error)
    }
  }

  /**
   * 通过 IM 实例发送评论消息。
   * 页面层只需要传纯文本，其余默认字段交给 IM 实例补齐。
   */
  async function sendComment(content: string): Promise<void> {
    if (!imInstance) {
      console.warn('[useIMConnect] IM 实例未初始化，无法发送评论')
      throw new Error('评论服务未准备完成，请稍后重试')
    }

    // 状态机守卫：未连接时拒绝发送
    if (stateMachine.getState() !== ConnectionState.CONNECTED) {
      console.warn('[useIMConnect] IM 未连接，无法发送评论，当前状态:', stateMachine.getState())
      throw new Error('评论服务未连接，请稍后重试')
    }

    if (!content || !content.trim()) {
      console.warn('[useIMConnect] 评论内容为空')
      throw new Error('评论内容不能为空')
    }

    try {
      const trimmedContent = content.trim()
      const commentType = Number(CommentTypeEnum.comment)
      const currentUser = userStore.userInfo || {}
      const memberId = String(currentUser.id || currentUser.userId || '')
      const nickname = String(currentUser.nickname || currentUser.name || currentUser.nickName || '游客')
      const img = String(currentUser.avatarImg || currentUser.avatar || currentUser.img || '')
      const sendResult = await imInstance.sendComment({
        id: '',
        comment: trimmedContent,
        type: commentType,
        memberId,
        img,
        groupMgrId: '',
        nickName: nickname,
      })
      // [DEBUG] 打印 sendComment 完整返回内容
      const sentMessageId = normalizeMessageId(sendResult) || `local-${Date.now()}`

      const localComment: CommentItem = {
        id: sentMessageId,
        courseId: '',
        comment: trimmedContent,
        type: commentType,
        nickname,
        img,
        memberId,
        createTime: new Date().toISOString(),
        imCommentId: sentMessageId,
        isDeleted: false,
        isOwn: true,
        customData: {
          messageID: sentMessageId,
          hideColon: false,
          isHidden: false,
          level: 1,
        },
      }

      markProcessedMessage(sentMessageId)
      commentStore.addMessage(localComment)
    }
    catch (error) {
      console.error('[useIMConnect] 评论发送失败:', error)
      throw error
    }
  }

  /**
   * 断开 IM 连接并清空页面内的连接状态。
   */
  async function disconnectIMCore(options: {
    releaseSession?: boolean
    preserveReconnectOnPageShow?: boolean
  } = {}): Promise<void> {
    const {
      releaseSession = true,
      preserveReconnectOnPageShow = false,
    } = options
    const currentInstance = imInstance
    imInstance = null

    console.log('[useIMConnect] 开始断开 IM', {
      ...buildIMDebugMeta(),
      releaseSession,
      preserveReconnectOnPageShow,
      hasCurrentInstance: !!currentInstance,
    })

    try {
      if (currentInstance) {
        currentInstance.dispose('IM 会话已断开')
        await currentInstance.logout()
      }

      // 清理 MessageDispatcher 单例，防止切换直播间时消息处理异常
      try {
        const dispatcher = MessageDispatcher.getInstance()
        dispatcher.destroy()
      }
      catch (error) {
        console.warn('[useIMConnect] 清理 MessageDispatcher 失败:', error)
      }

    }
    catch (error) {
      console.error('[useIMConnect] 断开 IM 失败:', error)
    }
    finally {
      if (releaseSession) {
        await releaseExclusiveIMSession(sessionOwnerId)
      }
      resetCommentSession()
      // 状态机：主动断开
      fsmTransition(ConnectionEvent.DISCONNECT)
      errorMessage.value = null
      shouldRestoreOnPageShow = preserveReconnectOnPageShow && !!lastConfig
      console.log('[useIMConnect] IM 断开完成', {
        ...buildIMDebugMeta(),
        releaseSession,
        preserveReconnectOnPageShow,
      })
    }
  }

  async function disconnectIM(options?: {
    releaseSession?: boolean
    preserveReconnectOnPageShow?: boolean
  }): Promise<void> {
    await enqueueOperation(() => disconnectIMCore(options))
  }

  /**
   * 使用同一套配置重新建立 IM 连接。
   */
  async function reconnectIM(config: IMConnectConfig): Promise<void> {
    await enqueueOperation(async () => {
      console.log('[useIMConnect] 开始重连 IM', buildIMDebugMeta(config))
      // reconnect 必须走同一条串行队列，避免”旧连接还没退完，新连接已经起来”。
      await disconnectIMCore()
      // 状态机：发起重连
      fsmTransition(ConnectionEvent.START_RECONNECT)
      await initIMCore(config)
    })
  }

  async function restoreIMForPageShow(): Promise<void> {
    await enqueueOperation(async () => {
      console.log('[useIMConnect] 页面恢复，检查 IM 恢复策略', buildIMDebugMeta())
      // 场景 1：IM 会话被其他分包抢占，需要完整重连
      // 这是唯一需要主动重连的场景（离开直播间后 IM 已被销毁）
      if (shouldRestoreOnPageShow && !imInstance && lastConfig) {
        try {
          console.log('[useIMConnect] 页面恢复触发 IM 重连', buildIMDebugMeta(lastConfig))
          await initIMCore(lastConfig)
        }
        catch (error) {
          shouldRestoreOnPageShow = true
          console.error('[useIMConnect] 页面恢复 IM 重连失败:', error)
        }
        return
      }

      // 场景 2：暂离恢复（前后台切换），IM 实例仍存在
      // 仅重置网络状态标记，不主动触发重连
      if (imInstance) {
        console.log('[useIMConnect] 页面恢复复用现有 IM 实例，仅重置网络标记', buildIMDebugMeta())
        /**
         * 暂离恢复策略（保守）：
         *
         * @description
         * 用户暂离（前后台切换）时，IM SDK 可能触发 NET_STATE_DISCONNECTED 但不会触发 NET_STATE_CONNECTED，
         * 导致 isNotNetwork 残留为 true，阻止评论发送。
         *
         * **设计原则：**
         * 暂离恢复不应该主动触发 IM 重连。让 IM SDK 自己恢复连接状态，
         * 如果真的断开了，用户发送评论时会失败，此时可以提示用户或让 SDK 触发重连。
         *
         * **风险评估：**
         * - 低风险：resetNetworkState 仅清除内部标记，不触发网络请求
         * - 无副作用：不影响 IM SDK 内部连接状态，只是重置 UI 层的"无网络"标记
         * - 边界情况：若真实网络断开，SDK 会在下一次发送时重新触发 NET_STATE_DISCONNECTED，
         *   此时评论发送会失败，但这是预期的错误处理流程
         *
         * @see IMLiveInstance.resetNetworkState - 仅清除 isNotNetwork 标记
         */
        imInstance.resetNetworkState()
      }
    })
  }

  onBeforeUnmount(() => {
    void disconnectIM().finally(() => {
      stateMachine.reset()
    })
  })

  return {
    connectionStatus,
    errorMessage,
    initIM,
    disconnectIM,
    reconnectIM,
    restoreIMForPageShow,
    sendComment,
  }
}
