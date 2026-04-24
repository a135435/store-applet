/**
 * @module core/event/types
 * @description 事件类型定义 - 统一管理所有模块的事件枚举和数据映射
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 定义 JTLive Core 的所有事件类型，采用命名规范：
 * - 使用枚举而非字符串，避免硬编码
 * - 使用冒号分隔层级：模块:子模块:动作
 * - 事件名使用小写字母和连字符
 *
 * @features
 * - 营销互动事件：InteractionEvents（红包/抽奖/优惠券/福袋/签到/积分等）
 * - 直播生命周期事件：LiveEvents（推流暂停/开始/结束/回放就绪等）
 * - 房间模块事件：RoomEvents（踢出/禁言/离开/通知/弹窗等）
 * - 商品模块事件：ProductEvents（上架/下架/讲解/售罄/热卖等）
 * - 定时器事件：TimerEvents（启动/结束/更新/停止）
 * - IM模块事件：IMEvents（控制消息/评论删除）
 * - 错误上报事件：ErrorEvents（错误上报）
 * - 统一事件类型：LiveCoreEvents 合集
 * - 事件数据映射：LiveCoreEventMap 类型安全的 Payload 定义
 *
 * @enum InteractionEvents
 * - RED_PACKET: 红包消息
 * - LOTTERY: 抽奖消息
 * - COUPON_ISSUE: 优惠券发放
 * - WELFARE_ISSUE: 福利券发放
 * - CHECK_IN: 签到消息
 * - POINTS_CHANGE: 积分变动
 *
 * @enum LiveEvents
 * - STREAM_PAUSE: 推流暂停
 * - STREAM_START: 推流开始
 * - STREAM_END: 推流结束
 * - PLAYBACK_READY: 直播回放已生成
 * - PLAYER_RETRY: 播放器重试
 *
 * @function getEventKey
 * - 获取事件的键名（用于日志和调试）
 * - 将事件枚举值转换为可读的字符串
 *
 * @example
 * ```ts
 * import { LiveCoreEvents, getEventKey } from '@/subPackages/JTLive/core/event/types'
 *
 * // 使用统一事件类型
 * bus.emit(LiveCoreEvents.STREAM_START)
 * bus.on(LiveCoreEvents.PRODUCT_UP, (data) => {
 *   console.log('商品上架:', data.productId)
 * })
 *
 * // 获取事件键名（调试用）
 * const key = getEventKey(LiveCoreEvents.RED_PACKET)
 * // 返回: 'RED_PACKET'
 * ```
 */

// ============================================
// 1. 营销互动事件 (INTERACTION)
// ============================================

/**
 * 营销互动事件
 */
export enum InteractionEvents {
  /** 红包消息 */
  RED_PACKET = 'interaction:red-packet',
  /** 抽奖消息 */
  LOTTERY = 'interaction:lottery',
  /** 优惠券发放 */
  COUPON_ISSUE = 'interaction:coupon',
  /** 福利券发放 */
  WELFARE_ISSUE = 'interaction:welfare',
  /** 签到消息 */
  CHECK_IN = 'interaction:check-in',
  /** 积分变动 */
  POINTS_CHANGE = 'interaction:points',
  /** 优惠券状态变更 */
  COUPON_STATUS_CHANGED = 'interaction:coupon-status-changed',
  /** 红包状态变更 */
  REDPACKET_STATUS_CHANGED = 'interaction:redpacket-status-changed',
  /** 下单填写身份信息 */
  ORDER_IDENTITY_INFO = 'interaction:order-identity-info',
}

// ============================================
// 2. 直播生命周期事件 (LIVE)
// ============================================

/**
 * 直播生命周期事件
 */
export enum LiveEvents {
  /** 推流暂停 */
  STREAM_PAUSE = 'live:stream-pause',
  /** 推流开始 */
  STREAM_START = 'live:stream-start',
  /** 推流结束 */
  STREAM_END = 'live:stream-end',
  /** 直播回放已生成 */
  PLAYBACK_READY = 'live:playback-ready',
  /** 回放数据刷新完成（商品/优惠券等需主动 reload） */
  PLAYBACK_REFRESHED = 'live:playback-refreshed',
  /** 播放器重试 */
  PLAYER_RETRY = 'player:retry',
  /** 播放器静默自动重试开始 */
  PLAYER_SILENT_RETRY_START = 'player:silent-retry:start',
  /** 播放器静默自动重试成功 */
  PLAYER_SILENT_RETRY_SUCCESS = 'player:silent-retry:success',
  /** 播放器静默自动重试耗尽 */
  PLAYER_SILENT_RETRY_EXHAUSTED = 'player:silent-retry:exhausted',
  /** 播放器错误已对用户可见 */
  PLAYER_USER_VISIBLE_FATAL = 'player:user-visible-fatal',
}

// ============================================
// 3. 房间模块事件 (ROOM)
// ============================================

/**
 * 房间模块事件
 */
export enum RoomEvents {
  /** 用户被踢出 */
  USER_KICKED_OUT = 'room:user:kicked-out',
  /** 全员禁言 */
  ROOM_MUTE_ALL = 'room:mute-all',
  /** 解除全员禁言 */
  ROOM_UNMUTE_ALL = 'room:unmute-all',
  /** 离开直播间 */
  ROOM_LEAVE = 'room:leave',
  /** 直播通知 */
  ROOM_NOTICE = 'room:notice',
  /** 自定义系统弹窗 */
  ROOM_POPUP = 'room:popup',
  /** 滚动聊天列表到底部 */
  CHAT_SCROLL_TO_BOTTOM = 'room:chat:scroll-to-bottom',
}

// ============================================
// 4. 商品模块事件 (PRODUCT)
// ============================================

/**
 * 商品模块事件
 */
export enum ProductEvents {
  /** 商品排序变动 */
  PRODUCT_SORT_CHANGE = 'product:sort-change',
  /** 推荐商品变动 */
  RECOMMEND_PRODUCT_CHANGE = 'product:recommend-change',
  /** 商品上架 */
  PRODUCT_UP = 'product:up',
  /** 商品下架 */
  PRODUCT_DOWN = 'product:down',
  /** 商品讲解 */
  PRODUCT_EXPLAIN = 'product:explain',
  /** 取消商品讲解 */
  PRODUCT_EXPLAIN_END = 'product:explain-end',
  /** 小黄车开启 */
  MINI_CART_ENABLED = 'product:mini-cart:enabled',
  /** 小黄车关闭 */
  MINI_CART_DISABLED = 'product:mini-cart:disabled',
  /** 开启价格显示 */
  PRICE_DISPLAY_ENABLED = 'product:price-display:enabled',
  /** 关闭价格显示 */
  PRICE_DISPLAY_DISABLED = 'product:price-display:disabled',
  /** 商品售罄 */
  PRODUCT_SALE = 'product:sale',
  /** 取消商品售罄 */
  CANCEL_PRODUCT_SALE = 'product:cancel-sale',
  /** 商品热卖 */
  PRODUCT_HOT_SALE = 'product:hot-sale',
  /** 开启商品热卖 */
  PRODUCT_HOT_SALE_ENABLED = 'product:hot-sale:enabled',
  /** 取消商品热卖 */
  PRODUCT_HOT_SALE_CANCELLED = 'product:hot-sale:cancelled',
}

// ============================================
// 5. 定时器事件 (TIMER)
// ============================================

/**
 * 定时器事件
 */
export enum TimerEvents {
  /** 定时器启动 */
  START = 'timer:start',
  /** 定时器结束 */
  END = 'timer:end',
  /** 定时器更新 */
  UPDATE = 'timer:update',
  /** 定时器停止 */
  STOP = 'timer:stop',
}

// ============================================
// 6. IM 模块事件 (IM)
// ============================================

/**
 * IM 模块事件
 */
export enum IMEvents {
  /** 控制消息 */
  CONTROL_MESSAGE = 'im:control-message',
  /** 评论删除 */
  COMMENT_DELETE = 'im:comment-delete',
}

// ============================================
// 7. 错误上报事件 (ERROR)
// ============================================

/**
 * 错误上报事件
 */
export enum ErrorEvents {
  /** 错误上报 */
  REPORT = 'error:report',
}

// ============================================
// 统一事件类型
// ============================================

/**
 * 所有事件的统一类型
 */
export const LiveCoreEvents = {
  ...InteractionEvents,
  ...LiveEvents,
  ...RoomEvents,
  ...ProductEvents,
  ...TimerEvents,
  ...IMEvents,
  ...ErrorEvents,
} as const

export type LiveCoreEventType = typeof LiveCoreEvents[keyof typeof LiveCoreEvents]

export type PlayerSilentRetryPhase = 'recovering' | 'fatal' | 'stream_pending'

export interface PlayerSilentRetryEventPayload {
  phase: PlayerSilentRetryPhase
  attempt: number
  maxAttempts?: number
  elapsedMs: number
  platform: string
  playerKind: 'live-player' | 'video'
  streamFormat: 'm3u8' | 'flv' | 'other' | 'unknown'
}

export interface PlayerUserVisibleFatalEventPayload {
  reason?: string
  phase?: PlayerSilentRetryPhase
  attempt?: number
  maxAttempts?: number
  elapsedMs?: number
  platform: string
  playerKind: 'live-player' | 'video'
  streamFormat: 'm3u8' | 'flv' | 'other' | 'unknown'
}

// ============================================
// 事件数据类型映射
// ============================================

/**
 * 事件数据类型映射
 */
export interface LiveCoreEventMap {
  // 营销互动事件
  [InteractionEvents.RED_PACKET]: { data: any }
  [InteractionEvents.LOTTERY]: { data: any }
  [InteractionEvents.COUPON_ISSUE]: { data: any }
  [InteractionEvents.WELFARE_ISSUE]: { data: any }
  [InteractionEvents.CHECK_IN]: { data: any }
  [InteractionEvents.POINTS_CHANGE]: { data: any }
  [InteractionEvents.COUPON_STATUS_CHANGED]: { data: any }
  [InteractionEvents.REDPACKET_STATUS_CHANGED]: { data: any }
  [InteractionEvents.ORDER_IDENTITY_INFO]: { data: any }

  // 直播生命周期事件
  [LiveEvents.STREAM_PAUSE]: void
  [LiveEvents.STREAM_START]: void
  [LiveEvents.STREAM_END]: void
  [LiveEvents.PLAYBACK_READY]: { playbackUrl: string, data: any }
  [LiveEvents.PLAYBACK_REFRESHED]: void
  [LiveEvents.PLAYER_RETRY]: { retryCount: number }
  [LiveEvents.PLAYER_SILENT_RETRY_START]: PlayerSilentRetryEventPayload
  [LiveEvents.PLAYER_SILENT_RETRY_SUCCESS]: PlayerSilentRetryEventPayload
  [LiveEvents.PLAYER_SILENT_RETRY_EXHAUSTED]: PlayerSilentRetryEventPayload
  [LiveEvents.PLAYER_USER_VISIBLE_FATAL]: PlayerUserVisibleFatalEventPayload

  // 房间模块事件
  [RoomEvents.USER_KICKED_OUT]: { content: string, reason?: string }
  [RoomEvents.ROOM_MUTE_ALL]: { muteAll: boolean }
  [RoomEvents.ROOM_UNMUTE_ALL]: void
  [RoomEvents.ROOM_LEAVE]: void
  [RoomEvents.ROOM_NOTICE]: { content: string }
  [RoomEvents.ROOM_POPUP]: { title?: string, content: string, data?: any }
  [RoomEvents.CHAT_SCROLL_TO_BOTTOM]: void

  // 商品模块事件
  [ProductEvents.PRODUCT_SORT_CHANGE]: { productId: string, data?: any }
  [ProductEvents.RECOMMEND_PRODUCT_CHANGE]: { productId: string, data?: any }
  [ProductEvents.PRODUCT_UP]: { productId: string, data?: any }
  [ProductEvents.PRODUCT_DOWN]: { productId: string, data?: any }
  [ProductEvents.PRODUCT_EXPLAIN]: { productId: string, data?: any }
  [ProductEvents.PRODUCT_EXPLAIN_END]: void
  [ProductEvents.MINI_CART_ENABLED]: void
  [ProductEvents.MINI_CART_DISABLED]: void
  [ProductEvents.PRICE_DISPLAY_ENABLED]: void
  [ProductEvents.PRICE_DISPLAY_DISABLED]: void
  [ProductEvents.PRODUCT_SALE]: { productId: string, data?: any }
  [ProductEvents.CANCEL_PRODUCT_SALE]: { productId: string, data?: any }
  [ProductEvents.PRODUCT_HOT_SALE]: { productId: string, data?: any }
  [ProductEvents.PRODUCT_HOT_SALE_ENABLED]: void
  [ProductEvents.PRODUCT_HOT_SALE_CANCELLED]: { productId: string, data?: any }

  // 定时器事件
  [TimerEvents.START]: { type: string, duration: number }
  [TimerEvents.END]: void
  [TimerEvents.UPDATE]: { remaining: number }
  [TimerEvents.STOP]: void

  // IM 模块事件
  [IMEvents.CONTROL_MESSAGE]: { type: string, data: any }
  [IMEvents.COMMENT_DELETE]: { commentId: string }

  // 错误上报事件
  [ErrorEvents.REPORT]: { source: string, level: string, message: string, error?: any }
}

// ============================================
// 工具函数
// ============================================

/**
 * 获取事件的键名（用于日志和调试）
 *
 * @description
 * 将事件枚举值转换为可读的字符串
 *
 * @param event - 事件枚举值
 * @returns 事件键名
 *
 * @example
 * ```ts
 * import { getEventKey, InteractionEvents } from '@jiuwei/livecore/core'
 *
 * const key = getEventKey(InteractionEvents.RED_PACKET)
 * // 返回: 'RED_PACKET'
 * ```
 */
export function getEventKey(event: string): string {
  // 从 LiveCoreEvents 中查找对应的键名
  for (const [key, value] of Object.entries(LiveCoreEvents)) {
    if (value === event) {
      return key
    }
  }
  return event
}
