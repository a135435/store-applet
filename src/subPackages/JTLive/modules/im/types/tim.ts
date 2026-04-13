/**
 * @module modules/im/types/tim
 * @description TIM SDK 类型定义 - 腾讯云 IM SDK TypeScript 类型
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 腾讯云 IM SDK 的 TypeScript 类型定义。
 * 提供类型安全，减少运行时错误。
 *
 * @features
 * - SDK实例：TIMSDK（create/EVENT/TYPES）
 * - Chat实例：TIMChatInstance（login/logout/sendMessage/createTextMessage等）
 * - 消息类型：TIMMessage（ID/type/payload/from/status）
 * - 响应类型：TIMResponse/TIMMessageListResponse
 * - 事件类型：TIMEventType（SDK_READY/MESSAGE_RECEIVED/KICKED_OUT等）
 * - 网络状态：TIMNetworkState（DISCONNECTED/CONNECTING/CONNECTED）
 *
 * @interface TIMSDK
 * - create: 创建 Chat 实例
 * - EVENT: SDK 事件常量
 * - TYPES: SDK 类型常量
 *
 * @interface TIMChatInstance
 * - login/logout: 登录登出
 * - sendMessage: 发送消息
 * - createTextMessage/createCustomMessage: 创建消息
 * - getMessageList: 获取消息列表
 * - joinGroup/quitGroup: 群组操作
 * - on/off: 事件监听
 *
 * @enum TIMEventType
 * - SDK_READY: SDK 就绪
 * - MESSAGE_RECEIVED: 收到消息
 * - KICKED_OUT: 被踢出
 * - NET_STATE_CHANGE: 网络状态变化
 *
 * @example
 * ```ts
 * import { TIMSDK, TIMEventType, TIMNetworkState } from '@/subPackages/JTLive/modules/im/types/tim'
 *
 * // 创建实例
 * const chat = TIMSDK.create({ SDKAppID: 123456 })
 *
 * // 监听事件
 * chat.on(TIMEventType.SDK_READY, () => {
 *   console.log('SDK 就绪')
 * })
 * ```
 */

// ============================================
// TIM SDK 实例类型
// ============================================

/**
 * TIM SDK 实例
 *
 * @description
 * 腾讯云 IM SDK 的主实例，提供 create、login 等方法
 */
export interface TIMSDK {
  /**
   * 创建 Chat 实例
   *
   * @param config - SDK 配置
   * @returns Chat 实例
   */
  create: (config: { SDKAppID: number }) => TIMChatInstance

  /**
   * SDK 事件常量
   */
  EVENT: {
    SDK_READY: string
    SDK_NOT_READY: string
    MESSAGE_RECEIVED: string
    KICKED_OUT: string
    MESSAGE_READ_BY_PEER: string
    NET_STATE_CHANGE: string
    MESSAGE_REVOKED: string
  }

  /**
   * SDK 类型常量
   */
  TYPES: {
    // 会话类型
    CONV_C2C: string
    CONV_GROUP: string

    // 群组类型
    GRP_AVCHATROOM: string

    // 消息获取方向
    GET_HISTORY_MESSAGE_DIRECTION_NEW: string
    GET_HISTORY_MESSAGE_DIRECTION_OLD: string

    // 网络状态
    NET_STATE_DISCONNECTED: string
    NET_STATE_CONNECTING: string
    NET_STATE_CONNECTED: string
  }
}

/**
 * TIM Chat 实例
 *
 * @description
 * Chat 实例提供登录、消息收发、群组管理等功能
 */
export interface TIMChatInstance {
  /**
   * 登录
   *
   * @param options - 登录配置
   * @returns 登录结果
   */
  login: (options: { userID: string, userSig: string }) => Promise<TIMResponse>

  /**
   * 登出
   *
   * @returns 登出结果
   */
  logout: () => Promise<TIMResponse>

  /**
   * 销毁实例
   */
  destroy: () => Promise<void>

  /**
   * 发送消息
   *
   * @param message - 消息对象
   * @returns 发送结果
   */
  sendMessage: (message: TIMMessage) => Promise<TIMResponse>

  /**
   * 创建文本消息
   *
   * @param options - 消息配置
   * @returns 消息对象
   */
  createTextMessage: (options: {
    to: string
    conversationType: string
    payload: { text: string }
  }) => TIMMessage

  /**
   * 创建自定义消息
   *
   * @param options - 消息配置
   * @returns 消息对象
   */
  createCustomMessage: (options: {
    to: string
    conversationType: string
    payload: {
      data: string
      description: string
      extension: string
    }
  }) => TIMMessage

  /**
   * 获取消息列表
   *
   * @param options - 获取配置
   * @returns 消息列表
   */
  getMessageList: (options: {
    conversationID: string
    count?: number
    direction?: string
  }) => Promise<TIMMessageListResponse>

  /**
   * 设置消息已读
   *
   * @param options - 已读配置
   */
  setMessageRead: (options: { conversationID: string }) => Promise<void>

  /**
   * 撤回消息
   *
   * @param message - 消息对象
   */
  revokeMessage: (message: TIMMessage) => Promise<void>

  /**
   * 加入群组
   *
   * @param options - 群组配置
   */
  joinGroup: (options: { groupID: string, type: string }) => Promise<TIMResponse>

  /**
   * 退出群组
   *
   * @param groupID - 群组 ID
   */
  quitGroup: (groupID: string) => Promise<void>

  /**
   * 更新个人资料
   *
   * @param options - 资料配置
   */
  updateMyProfile: (options: { nick?: string, avatar?: string, [key: string]: any }) => Promise<TIMResponse>

  /**
   * 监听事件
   *
   * @param event - 事件名称
   * @param handler - 事件处理器
   */
  on: (event: string, handler: (data: any) => void) => void

  /**
   * 取消监听事件
   *
   * @param event - 事件名称
   * @param handler - 事件处理器
   */
  off: (event: string, handler: (data: any) => void) => void
}

// ============================================
// 消息类型
// ============================================

/**
 * TIM 消息对象
 */
export interface TIMMessage {
  /** 消息 ID */
  ID: string
  /** 消息类型 */
  type: string
  /** 会话 ID */
  conversationID: string
  /** 时间戳 */
  time: number
  /** 消息负载 */
  payload: any
  /** 发送者 */
  from: string
  /** 消息状态 */
  status: string
}

// ============================================
// 响应类型
// ============================================

/**
 * TIM 通用响应
 */
export interface TIMResponse {
  /** 响应代码 */
  code: number
  /** 响应数据 */
  data?: any
  /** 响应消息 */
  message?: string
}

/**
 * TIM 消息列表响应
 */
export interface TIMMessageListResponse {
  /** 响应代码 */
  code: number
  /** 响应数据 */
  data: {
    /** 消息列表 */
    messageList: TIMMessage[]
    /** 是否还有更多 */
    isCompleted: boolean
  }
}

// ============================================
// 事件类型
// ============================================

/**
 * TIM SDK 事件类型
 */
export enum TIMEventType {
  SDK_READY = 'TIM.EVENT.SDK_READY',
  SDK_NOT_READY = 'TIM.EVENT.SDK_NOT_READY',
  MESSAGE_RECEIVED = 'TIM.EVENT.MESSAGE_RECEIVED',
  KICKED_OUT = 'TIM.EVENT.KICKED_OUT',
  MESSAGE_READ_BY_PEER = 'TIM.EVENT.MESSAGE_READ_BY_PEER',
  NET_STATE_CHANGE = 'TIM.EVENT.NET_STATE_CHANGE',
  MESSAGE_REVOKED = 'TIM.EVENT.MESSAGE_REVOKED',
}

/**
 * TIM 网络状态
 */
export enum TIMNetworkState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
}

// ============================================
// 导出
// ============================================

export default {
  TIMEventType,
  TIMNetworkState,
}
