/**
 * @module modules/im/constants/comment
 * @description 评论模块常量定义
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 2.0.0
 *
 * @description
 * 评论模块的常量定义，包括消息类型枚举、配置常量、错误消息等。
 * v2.0.0 迁移说明：
 * - 消息类型已与 H5 CommentTypeEnum (src/services/api/S/comments.ts) 完全对齐
 * - 核心类型 1-21 与 H5 保持一致
 * - JTLive 扩展类型移至 100+ 范围
 *
 * @features
 * - CommentTypeEnum: 业务消息类型枚举（1-21 H5核心，45 H5营销，100+ JTLive扩展）
 * - MESSAGE_CATEGORY: 消息分类（评论类型 vs 控制类型）
 * - COMMENT_CONFIG: 评论配置常量（数量限制、时间间隔）
 * - COMMENT_ERRORS: 评论错误消息常量
 * - COMMENT_TYPE_MAP: 字符串类型到数字类型映射
 * - isControlMessage/isCommentMessage: 消息类型判断函数
 *
 * @remarks
 * 分类原则：
 * 1. 评论类型：显示在评论列表中，走 CommentStore（有限流、缓冲）
 * 2. 控制类型：需要立即处理，走 ControlMessageQueue（优先处理、不丢失）
 */

/**
 * 业务消息类型 (CommentTypeEnum)
 *
 * @description
 * 定义业务消息的数字类型标识，用于 JSON 载荷中的 type 字段
 *
 * 类型分类：
 * - 1-21: H5 核心类型（与 src/services/api/S/comments.ts CommentTypeEnum 对齐）
 * - 45: H5 优惠券类型
 * - 100+: JTLive 扩展类型
 *
 * @see src/services/api/S/comments.ts - H5 CommentTypeEnum 定义
 */
export enum CommentTypeEnum {
  // ============================================
  // H5 核心类型 (1-21) - 与 H5 CommentTypeEnum 完全对齐
  // ============================================

  /** 评论消息 */
  comment = 1,
  /** 删除评论 */
  delete = 2,
  /** 禁言用户 */
  block = 3,
  /** 删除并禁言 */
  deleteAndBlock = 4,
  /** 全员禁言 */
  muteAll = 5,
  /** 解除禁言 */
  relieveMute = 6,
  /** 踢出直播间 */
  kickOff = 7,
  /** 重复 IP 踢出直播间 */
  repeatIpKickOut = 10,
  /** 直播公告 */
  liveNotice = 11,
  /** 解除全员禁言 */
  relieveMuteAll = 12,
  /** 邀请连麦 */
  inviteLink = 13,
  /** 拒绝连麦 */
  rejectLink = 14,
  /** 同意连麦 */
  agreeLink = 15,
  /** 取消连麦 */
  cancelLink = 16,
  /** 弹窗 */
  popup = 17,
  /** 初始化存储信息 */
  initStorage = 18,
  /** 息屏亮屏通知 */
  verifyUseridNotify = 'verify_userid_notify',
  /** IM 重新绑定通知 */
  imLoginNotify = 'im_login_notify',
  /** 商品变动 */
  productSortChange = 20,
  /** 推荐商品变动 */
  recommendProductChange = 21,
  /** 商品上架提示（参考项目/H5 对齐） */
  goodsUpTip = 22,
  /** 商品下架提示（参考项目/H5 对齐） */
  goodsDownTip = 23,
  /** 商品售罄状态变更（消息携带 productId + isSoldOut：0=售罄 1=未售罄） */
  productSoldOut = 24,
  /** 直播录制生成通知 */
  liveRecordGenerate = 'live_record_generate_notify',
  /**
   * 下单通知（直播间有人下单时推送）
   * 消息携带：购买人昵称(nickName) + 商品信息(productId/productName/productImg/amount)
   * 显示在评论列表，点击「点击下单」可打开对应商品详情弹窗。
   * 归类为评论展示消息，并标记为必保留（reserved），不受限流/智能丢弃影响。
   */
  orderNotify = 30,

  // ============================================
  // H5 营销类型 (45)
  // ============================================

  /** 直播优惠券 */
  liveCoupon = 45,

  // ============================================
  // JTLive 扩展类型 (100+) - 小程序专属功能
  // ============================================

  // --- 评论展示类 (100-109) ---
  /** 消息置顶 */
  messagePin = 101,
  /** 欢迎进入直播间 */
  welcomeEnterRoom = 102,
  /** 图片消息 */
  image = 103,
  /** 清空评论 */
  clearComments = 104,
  /** 系统提示消息（在评论列表中显示） */
  systemTip = 105,

  // --- 直播状态类 (110-119) ---
  /** 直播开始 */
  liveStart = 110,
  /** 直播结束 */
  liveEnd = 111,
  /** 直播数据更新 - 刷新直播间数据 */
  liveDataUpdate = 112,
  /** 推流开始 */
  streamStart = 113,
  /** 推流结束 */
  streamEnd = 114,
  /** 直播公告取消 */
  liveNoticeCancel = 115,
  /** 敏感词更新 */
  sensitiveWordUpdate = 116,

  // --- 商品控制类 (120-139) ---
  /** 商品讲解（主播开始讲解某个商品） */
  productExplain = 122,
  /** 取消商品讲解 */
  productExplainEnd = 123,
  /** 开启小黄车 */
  enableMiniCart = 124,
  /** 关闭小黄车 */
  disableMiniCart = 125,
  /** 开启价格显示 */
  enablePriceDisplay = 126,
  /** 关闭价格显示 */
  disablePriceDisplay = 127,
  /** 商品热卖 */
  productHotSale = 130,
  /** 开启商品热卖 */
  enableProductHotSale = 131,
  /** 取消商品热卖 */
  cancelProductHotSale = 132,

  // --- 营销互动类 (150-169) ---
  /** 红包消息 */
  redPacket = 150,
  /** 抽奖消息 */
  lottery = 151,
  /** 积分变动 */
  pointsChange = 152,
  /** 优惠券发放 */
  couponIssue = 153,
  /** 福利券发放 */
  welfareIssue = 154,
}

/**
 * @deprecated 使用 CommentTypeEnum 代替
 * 保留旧名称以兼容过渡期代码
 */
export const CustomMessageType = CommentTypeEnum

/**
 * 字符串类型到数字类型的映射
 *
 * @description
 * 将 CommentPayload 的字符串类型映射到 Comment 的数字类型
 */
export const COMMENT_TYPE_MAP: Record<string, CommentTypeEnum> = {
  text: CommentTypeEnum.comment,
  comment: CommentTypeEnum.comment,
  system: CommentTypeEnum.liveNotice, // 暂映射为公告
  red_packet: CommentTypeEnum.redPacket,
  image: CommentTypeEnum.image,
} as const

/**
 * 评论配置常量
 *
 * @description
 * v0.5.0 优化：分组管理常量
 */
export const COMMENT_CONFIG = {
  /** 数量限制 */
  LIMITS: {
    /** 最大评论数量 */
    MAX_LENGTH: 200,
    /** 最大消息文本长度 */
    MAX_TEXT_LENGTH: 500,
    /** 最大队列长度 */
    MAX_QUEUE_LENGTH: 500,
    /** 消息去重集合大小限制 */
    MAX_DEDUP_SIZE: 1000,
    /** 去重清理批次大小 */
    DEDUP_CLEANUP_BATCH: 100,
  },
  /** 时间间隔（毫秒） */
  INTERVALS: {
    /** 发送间隔（0=不限制） */
    SEND_INTERVAL: 0,
    /** 推送间隔 */
    PUSH_INTERVAL: 100,
  },
} as const

/**
 * 评论错误消息常量
 */
export const COMMENT_ERRORS = {
  /** 全员禁言 */
  GLOBAL_MUTED: '当前全员禁言中',
  /** 用户被禁言 */
  SELF_MUTED: '您已被禁言',
  /** 内容为空 */
  EMPTY_CONTENT: '评论内容不能为空',
  /** 内容过长 */
  CONTENT_TOO_LONG: (max: number) => `评论内容不能超过 ${max} 字符`,
  /** 发送失败 */
  SEND_FAILED: '发送失败，请稍后重试',
  /** 发送频繁 */
  SEND_TOO_FREQUENT: (seconds: number) => `发送过于频繁，请 ${seconds} 秒后再试`,
} as const

/**
 * 消息类型分类 (v2.0.0)
 *
 * @description
 * 将消息类型分为两类：
 * - 评论类型：显示在评论列表中，走 CommentStore（有限流、缓冲）
 * - 控制类型：需要立即处理，走 ControlMessageQueue（优先处理、不丢失）
 *
 * 分类原则：
 * 1. 评论类型：用户可见的聊天内容 + 直接操作评论列表的消息
 * 2. 控制类型：业务逻辑控制（禁言、删除、商品、营销等）
 *
 * @remarks
 * v2.0.0 更新：
 * - 消息类型已与 H5 CommentTypeEnum 对齐
 * - 类型值已更新，请使用新的 CommentTypeEnum 值
 */
export const MESSAGE_CATEGORY = {
  /**
   * 评论类型 - 显示在评论列表中或直接操作评论列表
   * 走 CommentStore 流程（有限流、缓冲机制）
   *
   * @remarks
   * 包含两类：
   * 1. 纯评论消息：comment, image, welcomeEnterRoom, systemTip
   * 2. 评论相关控制：messagePin（需要操作评论列表）
   */
  COMMENT_TYPES: new Set([
    // === 纯评论消息 ===
    CommentTypeEnum.comment, // 1 - 评论
    CommentTypeEnum.image, // 103 - 图片
    CommentTypeEnum.welcomeEnterRoom, // 102 - 欢迎进入（显示在评论列表）
    CommentTypeEnum.systemTip, // 105 - 系统提示（显示在评论列表）
    CommentTypeEnum.orderNotify, // 30 - 下单通知（显示在评论列表，必保留）

    // === 评论相关控制（需要操作评论列表，必须与评论消息同步处理）===
    CommentTypeEnum.messagePin, // 101 - 消息置顶
  ]),

  /**
   * 控制类型 - 需要立即处理
   * 走 ControlMessageQueue 流程（优先处理、队列缓存、不丢失）
   */
  CONTROL_TYPES: new Set([
    // ==================== H5 核心控制 ====================
    CommentTypeEnum.delete, // 2 - 删除评论
    CommentTypeEnum.block, // 3 - 禁言用户
    CommentTypeEnum.deleteAndBlock, // 4 - 删除并禁言
    CommentTypeEnum.muteAll, // 5 - 全员禁言
    CommentTypeEnum.relieveMute, // 6 - 解除禁言
    CommentTypeEnum.kickOff, // 7 - 踢出直播间
    CommentTypeEnum.repeatIpKickOut, // 10 - 重复 IP 踢出直播间
    CommentTypeEnum.liveNotice, // 11 - 直播公告
    CommentTypeEnum.relieveMuteAll, // 12 - 解除全员禁言
    CommentTypeEnum.inviteLink, // 13 - 邀请连麦
    CommentTypeEnum.rejectLink, // 14 - 拒绝连麦
    CommentTypeEnum.agreeLink, // 15 - 同意连麦
    CommentTypeEnum.cancelLink, // 16 - 取消连麦
    CommentTypeEnum.popup, // 17 - 弹窗
    CommentTypeEnum.initStorage, // 18 - 初始化存储信息
    CommentTypeEnum.productSortChange, // 20 - 商品变动
    CommentTypeEnum.recommendProductChange, // 21 - 推荐商品变动
    CommentTypeEnum.goodsUpTip, // 22 - 商品上架提示（参考项目/H5）
    CommentTypeEnum.goodsDownTip, // 23 - 商品下架提示（参考项目/H5）
    CommentTypeEnum.productSoldOut, // 24 - 商品售罄状态变更
    CommentTypeEnum.liveCoupon, // 45 - 直播优惠券

    // ==================== JTLive 扩展控制 ====================
    // --- 评论管理 ---
    CommentTypeEnum.clearComments, // 104 - 清空评论

    // --- 直播状态 ---
    CommentTypeEnum.liveStart, // 110 - 直播开始
    CommentTypeEnum.liveEnd, // 111 - 直播结束
    CommentTypeEnum.liveDataUpdate, // 112 - 直播数据更新
    CommentTypeEnum.streamStart, // 113 - 推流开始
    CommentTypeEnum.streamEnd, // 114 - 推流结束
    CommentTypeEnum.liveNoticeCancel, // 115 - 直播公告取消
    CommentTypeEnum.sensitiveWordUpdate, // 116 - 敏感词更新

    // --- 商品控制 ---
    CommentTypeEnum.productExplain, // 122 - 商品讲解
    CommentTypeEnum.productExplainEnd, // 123 - 取消商品讲解
    CommentTypeEnum.enableMiniCart, // 124 - 开启小黄车
    CommentTypeEnum.disableMiniCart, // 125 - 关闭小黄车
    CommentTypeEnum.enablePriceDisplay, // 126 - 开启价格显示
    CommentTypeEnum.disablePriceDisplay, // 127 - 关闭价格显示
    CommentTypeEnum.productHotSale, // 130 - 商品热卖
    CommentTypeEnum.enableProductHotSale, // 131 - 开启商品热卖
    CommentTypeEnum.cancelProductHotSale, // 132 - 取消商品热卖

    // --- 营销互动 ---
    CommentTypeEnum.redPacket, // 150 - 红包消息
    CommentTypeEnum.lottery, // 151 - 抽奖消息
    CommentTypeEnum.pointsChange, // 152 - 积分变动
    CommentTypeEnum.couponIssue, // 153 - 优惠券发放
    CommentTypeEnum.welfareIssue, // 154 - 福利券发放
  ]),
} as const

/**
 * 判断消息类型是否为控制消息
 *
 * @param type - 消息类型
 * @returns 是否为控制消息
 */
export function isControlMessage(type: number): boolean {
  return MESSAGE_CATEGORY.CONTROL_TYPES.has(type)
}

/**
 * 判断消息类型是否为评论消息
 *
 * @param type - 消息类型
 * @returns 是否为评论消息
 */
export function isCommentMessage(type: number): boolean {
  return MESSAGE_CATEGORY.COMMENT_TYPES.has(type)
}
