/**
 * @module modules/im/types/message
 * @description IM 消息类型定义 - 状态枚举、评论类型、消息Payload、Store状态
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 2.0.0
 *
 * @description
 * IM Module 的消息类型定义（合并版）。
 * 包含 IM 状态枚举、事件枚举、评论类型、消息 Payload、Store 状态等。
 *
 * @features
 * - 状态枚举：IMServiceStatus/IMNetworkState/IMEvent
 * - 评论类型：CommentItem/Comment/CommentMode/CommentPayload
 * - TIM消息：TIMMessagePayload/TIMMessage
 * - 标准消息：IMMessagePayload（统一数据结构）
 * - Store状态：IMStatus/IMStoreState/CommentState
 * - 特殊消息：LiveChatResDTO/LiveChatMessageDTO/SpecialMessageType
 *
 * @enum IMServiceStatus
 * - NotReady: 未就绪
 * - Ready: 已就绪
 *
 * @enum IMNetworkState
 * - Disconnected: 断开连接
 * - Connected: 已连接
 *
 * @enum IMEvent
 * - SDKReady/SDKNotReady: SDK状态事件
 * - MessageReceived: 收到消息
 * - KickedOut: 被踢出
 * - NetworkStateChange: 网络状态变化
 *
 * @interface CommentItem
 * - id/courseId/comment: 评论基本信息
 * - nickname/img/memberId: 用户信息
 * - createTime/isDeleted: 时间和状态
 * - customData: 自定义数据（图片、置顶等）
 *
 * @interface IMMessagePayload
 * - id/category/type: 消息标识
 * - sender: 发送者信息
 * - content: 消息内容（文本/数据/操作）
 * - timestamp: 时间戳
 * - raw: 原始 TIM 消息
 */

import type { Ref } from 'vue'

// ============================================
// IM 状态和事件枚举
// ============================================

/**
 * IM 服务状态枚举
 */
export enum IMServiceStatus {
  /** 未就绪 */
  NotReady = 'isNotReady',
  /** 已就绪 */
  Ready = 'Ready',
}

/**
 * IM 网络状态枚举
 */
export enum IMNetworkState {
  /** 断开连接 */
  Disconnected = 'NET_STATE_DISCONNECTED',
  /** 已连接 */
  Connected = 'NET_STATE_CONNECTED',
}

/**
 * IM 直播事件枚举
 */
export enum IMEvent {
  /** SDK 就绪 */
  SDKReady = 'SDK_READY',
  /** SDK 未就绪 */
  SDKNotReady = 'SDK_NOT_READY',
  /** 收到消息 */
  MessageReceived = 'MESSAGE_RECEIVED',
  /** 被踢出 */
  KickedOut = 'KICKED_OUT',
  /** 网络状态变化 */
  NetworkStateChange = 'NET_STATE_CHANGE',
  /** 加群成功 */
  GroupSuccess = 'SUCCEED_GROUP',
  /** 消息已读 */
  MessageReadByPeer = 'MESSAGE_READ_BY_PEER',
  /** 消息撤回 */
  MessageRevoked = 'MESSAGE_REVOKED',
}

// ============================================
// 评论相关类型
// ============================================

/**
 * 评论项
 */
export interface CommentItem {
  /** 评论 ID */
  id: string
  /** 课程 ID */
  courseId: string
  /** 课程模板 ID（直播时使用） */
  courseTplId?: string
  /** 评论内容 */
  comment: string
  /** 图片 URL */
  imageUrl?: string
  /** 评论类型 */
  type: number | string
  /** 昵称 */
  nickname: string
  /** 头像 */
  img: string
  /** 成员 ID */
  memberId: string
  /** 创建时间 */
  createTime: string
  /** IM 评论 ID（直播时使用） */
  imCommentId?: string
  /** 是否已删除 */
  isDeleted?: boolean
  /** 更新时间 */
  updateTime?: string
  /** 是否置顶 */
  isPinned?: boolean
  /** 是否当前用户自己发送的消息（豁免限流，100% 保留） */
  isOwn?: boolean
  /** 管理员角色标识: 100=主播(Streamer), 200=管理员(StreamMgr) */
  groupMgrId?: number | string
  /** 用户角色级别: 0=主播, 1=观众, 2=管理员（兼容旧字段） */
  level?: number
  /** 被引用的用户昵称 */
  atReceiver?: string
  /** 被引用的评论原文内容 */
  atContent?: string
  /** 自定义数据 */
  customData?: {
    /** 内容类型 */
    contentType?: string
    /** 图片 URL */
    imageUrl?: string
    /** 文件路径 */
    filePath?: string
    /** 图片宽度 */
    width?: number
    /** 图片高度 */
    height?: number
    /** 缩略图 URL */
    thumbnailUrl?: string
    /** 消息 ID（用于置顶消息） */
    messageID?: string
    /** 文件 URL */
    fileUrl?: string
    /** 是否隐藏 */
    isHidden?: boolean
    /** 隐藏冒号 */
    hideColon?: boolean
    /** 原始数据 */
    [key: string]: any
  }
}

/**
 * 评论别名
 */
export type Comment = CommentItem

/**
 * 文本评论类型别名
 */
export type TextComment = CommentItem

/**
 * 评论模式枚举
 */
export enum CommentMode {
  /** 轮询模式 */
  Polling = 'polling',
  /** IM SDK 模式 */
  IM = 'im',
}

/**
 * 评论负载
 */
export interface CommentPayload {
  /** 消息 ID */
  id: string
  /** 消息类型 */
  type: number | 'text' | 'system' | 'control' | 'red_packet'
  /** 消息子类型（用于控制消息等复杂消息类型） */
  subType?: number
  /** 时间戳 */
  timestamp: number
  /** 用户 ID（仅 text 类型） */
  userId?: string
  /** 用户名称（仅 text 类型） */
  userName?: string
  /** 用户头像（仅 text 类型） */
  userAvatar?: string
  /** 评论内容 */
  content: string
  /** 兼容性字段：昵称 */
  nickname?: string
  /** 兼容性字段：评论内容 */
  comment?: string
  /** 兼容性字段：头像 */
  img?: string
  /** 兼容性字段：成员ID */
  memberId?: string
  /** 自定义数据（用于红包、抽奖等业务数据） */
  data?: {
    /** 倒计时时长（毫秒） */
    duration?: number
    /** 红包金额 */
    amount?: number
    /** 红包数量 */
    count?: number
    /** 其他扩展字段 */
    [key: string]: any
  }
}

/**
 * 评论池配置
 */
export interface CommentPoolConfig {
  /** 最大评论数量 */
  maxLength: number
  /** 平滑推送间隔（毫秒） */
  pushInterval?: number
  /** 是否开启调试模式 */
  debug?: boolean
}

/**
 * 发送评论选项
 */
export interface SendCommentOptions {
  /** 房间 ID */
  roomId: string
  /** 用户信息 */
  userInfo: {
    id: string
    nickname: string
    avatar: string
  }
  /** 是否被禁言 */
  isMuted?: boolean
  /** 是否全员禁言 */
  isGlobalMuted?: boolean
}

// ============================================
// TIM 消息相关类型
// ============================================

/**
 * TIM 消息负载接口
 */
export interface TIMMessagePayload {
  /** 文本内容 */
  text?: string
  /** 数据内容 */
  data?: string
  /** 用户自定义字段 */
  userDefinedField?: string
  /** 消息类型 */
  messageType?: string
  /** 扩展字段 */
  [key: string]: unknown
}

/**
 * TIM 消息接口
 */
export interface TIMMessage {
  /** 消息 ID */
  ID: string
  /** 消息类型 */
  type: string
  /** 发送者 ID */
  from: string
  /** 发送者昵称 */
  nick?: string
  /** 发送者头像 */
  avatar?: string
  /** 消息时间 (秒) */
  time: number
  /** 消息负载 */
  payload: TIMMessagePayload
  /** 原始消息对象 */
  [key: string]: unknown
}

// ============================================
// 标准消息数据结构
// ============================================

/**
 * 依赖注入相关类型
 */
export interface MessageDispatcherDependencies {
  /** 获取购物车开关状态 */
  getShoppingCartEnable: () => number | undefined
  /** 获取主播信息 */
  getStreamerInfo: () => {
    id: number | undefined
    name: string | undefined
    avatar: string | undefined
  }
  /** 获取当前用户昵称 */
  getCurrentUserNickname: () => string
  /** 获取当前群组 ID */
  getCurrentGroupId: () => string
}

/**
 * 标准 IM 消息数据结构
 */
export interface IMMessagePayload {
  /** 消息 ID */
  id: string

  /** 消息分类 */
  category: 'text' | 'custom' | 'system'

  /** 消息类型（用于路由到对应处理器） */
  type: number | string

  /** 业务类型（仅自定义消息，等同于 type） */
  businessType?: number

  /** 发送者信息 */
  sender: {
    id: string
    nickname?: string
    avatar?: string
  }

  /** 消息内容 */
  content: {
    /** 文本内容（文本消息） */
    text?: string
    /** 业务数据（自定义消息） */
    data?: Record<string, any>
    /** 系统操作类型（系统消息） */
    operationType?: number
    /** 成员列表（系统消息） */
    memberList?: Array<{
      userID: string
      nick?: string
      avatar?: string
    }>
  }

  /** 消息时间戳（毫秒） */
  timestamp: number

  /** 原始业务数据（用于后续处理，包含 type 字段） */
  payloadData?: any

  /** 原始 TIM 消息 */
  raw?: any

  // 向后兼容字段
  /** 消息子类型 */
  subType?: number
  /** 评论内容 */
  comment?: string
  /** 发送者 ID */
  memberId?: string
  /** 发送者昵称 */
  nickname?: string
  /** 发送者头像 */
  img?: string

  // 业务字段
  /** 控制消息相关字段 */
  commentId?: string
  duration?: number
  reason?: string
  targetUserId?: string
  /** 商品相关字段 */
  productId?: string
  goodsId?: string
  explainStatus?: number
  /** 营销相关字段 */
  packetId?: string
  lotteryId?: string
  couponId?: string
  welfareId?: string
  points?: number
  /** 通用字段 */
  title?: string
  count?: number
  amount?: number
  status?: string

  /** 扩展字段 */
  [key: string]: any
}

/**
 * 消息处理器类型
 */
export type MessageHandler
  = | ((payload: IMMessagePayload) => void)
    | ((payloads: IMMessagePayload[]) => void)

// ============================================
// IM Store 相关类型
// ============================================

/**
 * IM 连接状态
 */
export type IMStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting'

/**
 * IM Store 状态
 */
export interface IMStoreState {
  /** IM 状态 */
  status: IMStatus
  /** 是否已登录 */
  isLoggedIn: boolean
  /** 用户 ID */
  userId: string
  /** 群组 ID */
  groupId: string
  /** 连接时间 */
  connectedAt: number | null
  /** 最后心跳时间 */
  lastHeartbeatAt: number | null
  /** 错误信息 */
  error: string | null
  /** 重连次数 */
  reconnectAttempts: number
}

/**
 * Comment Store 状态接口
 */
export interface CommentState {
  /** 消息列表 */
  messages: any[]
  /** 最大消息数量（超出删除旧消息） */
  maxMessages: number
  /** 是否全员禁言 */
  isGlobalMuted: boolean
  /** 被禁言的用户 ID 集合 */
  mutedUsers: Set<string>
  /** 当前用户是否被禁言 */
  isSelfMuted: boolean
}

// ============================================
// 用户相关类型
// ============================================

/**
 * 用户信息接口
 */
export interface IMUserInfo {
  id: string
  name?: string
  nickname?: string
  avatarImg?: string
  type?: number
}

// ============================================
// 连接状态接口
// ============================================

/**
 * 连接状态接口
 */
export interface ConnectionStatus {
  /** 是否已连接 */
  connected: boolean
  /** 连接状态文本 */
  statusText: string
  /** 最后更新时间 */
  lastUpdateTime?: number
}

// ============================================
// 特殊消息类型（置顶消息和公告）
// ============================================

/**
 * 直播聊天响应 DTO（特殊消息 API 返回）
 *
 * @description
 * 来自 /live/chat/getSpecialMessages 接口（好物业务线）
 */
export interface LiveChatResDTO {
  /** 客户端消息 ID */
  clientMsgId?: string
  /** 消息内容 */
  content?: string
  /** 内容类型：0=文本，1=图片，2=语音，3=系统消息 */
  contentType?: number | string
  /** 扩展数据（JSON格式） */
  extData?: string
  /** 主键ID */
  id?: number
  /** 直播间ID */
  liveId?: number
  /** 消息唯一标识 */
  msgKey?: string
  /** 消息类型：0=普通评论，1=系统欢迎，2=用户加入，3=点赞，4=礼物，5=公告，6=置顶 */
  msgType?: number
  /** 发送时间 */
  sendTime?: string
  /** 用户头像 */
  u?: string
  /** 昵称 */
  nickname?: string
  /** 用户ID */
  userId?: string
  /** 用户头像（新） */
  userAvatar?: string
  /** 用户昵称（新） */
  userNickname?: string
}

/**
 * 直播聊天消息 DTO（特殊消息 API 返回）
 *
 * @description
 * 来自 /live/chat/getSpecialMessages 接口（百货业务线）
 */
export interface LiveChatMessageDTO {
  /** 消息内容 */
  content?: string
  /** 消息内容类型 */
  contentType?: string
  /** 直播间ID */
  liveId?: number
  /** 消息类型：3=置顶消息，4=公告消息 */
  msgType?: number
  /** 用户昵称 */
  userNickname?: string
  [property: string]: any
}

/**
 * 特殊消息 API 响应（好物）
 */
export interface SpecialMessagesResponse {
  code?: string
  data?: LiveChatResDTO[]
  message?: string
  requestId?: string
  timestamp?: number
  [property: string]: any
}

/**
 * 特殊消息 API 响应（百货）
 */
export interface BaihuoSpecialMessagesResponse {
  code?: string
  data?: LiveChatMessageDTO[]
  message?: string
  timestamp?: number
  [property: string]: any
}

/**
 * 消息类型枚举（特殊消息）
 */
export enum SpecialMessageType {
  /** 普通评论 */
  NORMAL = 0,
  /** 系统欢迎 */
  WELCOME = 1,
  /** 用户加入 */
  USER_JOIN = 2,
  /** 点赞 */
  LIKE = 3,
  /** 礼物 */
  GIFT = 4,
  /** 公告 */
  NOTICE = 11,
  /** 置顶消息 */
  PINNED = 6,
  /** 置顶消息 (新) */
  PINNED_NEW = 8,
  /** 百货 - 置顶消息（枚举标识，非实际接口值） */
  BAIHUO_PINNED = 103,
  /** 百货 - 公告消息（枚举标识，非实际接口值） */
  BAIHUO_NOTICE = 104,
}

