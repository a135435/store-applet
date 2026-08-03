/*
 * @Date: 2026-05-22 12:13:02
 * @Author: yuancheng
 * @LastEditors: yuancheng
 * @LastEditTime: 2026-07-07 18:08:07
 */
/**
 * 直播配置
 *
 * @description
 * JTLive 直播相关配置
 *
 * @version 1.0.0
 * @date 2026-04-02
 */

/**
 * 获取配置
 */
export function getConfig() {
  return {
    imConfig: IMConfig,
    comment: CommentConfig,
    commentConfig: CommentConfig,
    playerConfig: PlayerConfig,
  }
}

/**
 * IM 配置
 */
export const IMConfig = {
  /** IM SDK AppID */
  SDK_APP_ID: 0, // 从后端获取

  /** IM 超时时间（毫秒） */
  TIMEOUT: 10000,

  /** IM 重连间隔（毫秒） */
  RECONNECT_INTERVAL: 3000,

  /** IM 最大重连次数 */
  MAX_RECONNECT_COUNT: 5,
}

/**
 * 评论速率基础策略。
 *
 * @description
 * 后续调优优先改这里，派生配置会自动匹配：
 * - Store 层负责“粗限流”：按 enableThrottle/throttleThreshold/targetPerSecond 先削峰
 * - UI 层负责“最终展示”：按 uiDisplayPerSecond 恒定速度滚动，pending 超出阈值后去重并裁剪
 * - 生产 IM 当前按每秒 1 批推送，通常 20~50 条/批
 */
const CommentRatePolicy = {
  /**
   * 生产 IM 批次窗口（毫秒）。
   * - 当前生产模型：每 1000ms 推 1 批评论
   * - 只影响 Store 刷新节奏等生产批次相关推导，不直接决定 UI 滚动速度
   */
  batchWindowMs: 1000,

  /**
   * 触发限流后的目标保留条数。
   * - 仅在 enableThrottle=true 且单批数量 >= throttleThreshold 时生效
   * - 生产每秒 1 批时，可近似理解为 Store 层削峰后的每秒保留量
   * - 该值不是 UI 最终显示速度；最终显示速度由 uiDisplayPerSecond 控制
   * - 重点消息（本人/主播/管理员）优先保留，数量可能让最终结果略超过该值
   * - 想大流量时显示更少：调小；想保留更多普通评论：调大
   */
  targetPerSecond: 20,

  /**
   * UI 恒定上屏速度（条/秒）。
   * - CommentList 会按该速度逐条 addChatRecordData，不再随单批数量动态加速
   * - 当 pending 超过裁剪阈值时，普通评论会被丢弃，避免 UI 为追赶积压而加速
   * - 当前 8 条/秒约等于 125ms/条，比 40 条/秒输入慢 5 倍
   * - 想更慢：调小；想更快：调大
   */
  uiDisplayPerSecond: 8,

  /**
   * 主动限流触发阈值。
   * - 单批 < 该值：Store 层全量接收，不去重、不丢弃
   * - 单批 >= 该值：Store 层启用优先级限流，普通评论最新优先去重后保留
   * - 当前 40 表示：40 条及以上先压到 targetPerSecond 附近
   * - UI 最终是否裁剪，仍由 uiDisplayPerSecond/uiOverflowBuffer 决定
   */
  throttleThreshold: 40,

  /**
   * UI 待上屏队列额外缓冲量。
   * - UI 裁剪阈值 = uiDisplayPerSecond + uiOverflowBuffer
   * - UI 裁剪后保留量 = uiDisplayPerSecond
   * - 用于给 CommentList 一点消化余量，避免刚超过 UI 展示速度就裁剪
   * - 当前 12 表示 pending 超过 20 才做 UI 兜底处理，裁剪后至少保留 8
   * - 低端机卡顿明显可调小；想减少丢 UI 待展示消息可调大
   */
  uiOverflowBuffer: 12,

  /**
   * 是否启用 Store 层主动限流。
   * - true：达到 throttleThreshold 后按 targetPerSecond 做条件限流
   * - false：Store 全量接收，仅保留 maxBufferSize 溢出和 UI pending 裁剪兜底
   */
  enableThrottle: true,
}

function toPositiveInteger(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback
  }

  return Math.max(1, Math.floor(value))
}

function createCommentConfig() {
  const batchWindowMs = toPositiveInteger(CommentRatePolicy.batchWindowMs, 1000)
  const targetPerSecond = toPositiveInteger(CommentRatePolicy.targetPerSecond, 20)
  const uiDisplayPerSecond = toPositiveInteger(CommentRatePolicy.uiDisplayPerSecond, 8)
  const throttleThreshold = toPositiveInteger(CommentRatePolicy.throttleThreshold, 40)
  const uiOverflowBuffer = Math.max(0, Math.floor(CommentRatePolicy.uiOverflowBuffer || 0))
  const enableThrottle = CommentRatePolicy.enableThrottle === true

  const uiPendingKeepCount = uiDisplayPerSecond
  const uiPendingDropThreshold = uiPendingKeepCount + uiOverflowBuffer
  const uiDisplayInterval = Math.max(16, Math.ceil(1000 / uiDisplayPerSecond))

  return {
    /**
     * 生产 IM 批次窗口（毫秒）。
     * 当前生产模型是每秒 1 批，20~50 条/批。
     */
    batchWindowMs,

    /**
     * 是否启用主动限流。
     * - false：不限流，消息全量上屏（仅极端高峰缓冲区溢出兜底）
     * - true：单批达到 throttleThreshold 后启用优先级限流
     */
    enableThrottle,

    /**
     * 触发限流后的目标保留条数。
     * - 生产 IM 每秒 1 批，此值可近似理解为 Store 层削峰后的每秒保留量
     * - UI 最终显示速度由 uiDisplayPerSecond 控制
     * - 单批低于 throttleThreshold 时此值不生效，消息全量上屏
     */
    targetPerSecond,

    /**
     * UI 恒定上屏速度（条/秒）。
     * 超过该速度的积压由 CommentList pending 裁剪兜底处理。
     */
    uiDisplayPerSecond,

    /**
     * 主动限流触发阈值。
     * - 单批 < throttleThreshold：Store 层全量接收，不去重、不丢弃
     * - 单批 >= throttleThreshold：Store 层启用优先级限流，目标保留 targetPerSecond 条左右
     */
    throttleThreshold,

    /** 列表最大保留消息数（超出删除最旧消息，仅保留可见窗口附近的数据） */
    maxMessages: 180,

    /** 缓冲区上限（仅极端高峰/页面卡顿导致积压时触发智能丢弃） */
    maxBufferSize: 220,

    /**
     * Store 缓冲区刷新间隔（自动推导）。
     * batchWindowMs / 5 表示每个批次窗口最多 5 次响应式合并。
     */
    flushInterval: Math.max(100, Math.floor(batchWindowMs / 5)),

    /**
     * 缓冲区立即刷新阈值（自动推导）。
     * 与 targetPerSecond 对齐：达到目标展示量时立即 flush，低频仍可即时上屏。
     */
    flushThreshold: targetPerSecond,

    /**
     * UI 待上屏队列裁剪阈值（自动推导）。
     * 默认比裁剪后保留量多 uiOverflowBuffer 条，给 UI 一点消化余量。
     */
    uiPendingDropThreshold,

    /**
     * UI 裁剪后最多保留的待上屏消息数（自动推导）。
     * 默认等于 uiDisplayPerSecond，保证高流量时至少保留 1 秒可展示量。
     */
    uiPendingKeepCount,

    /** UI 单条消息恒定展示间隔（毫秒，自动推导）。 */
    uiDisplayInterval,

    /** 评论类型 */
    TYPE: {
      COMMENT: 1,
      DELETE: 2,
      BLOCK: 3,
      UNBLOCK: 4,
    },
  }
}

/**
 * 评论配置
 *
 * @description
 * 条件限流以适配生产环境 20~50 条/秒的真实流量。
 * 常规调参只改 CommentRatePolicy，联动字段由 createCommentConfig 自动推导。
 */
export const CommentConfig = createCommentConfig()

/**
 * 播放器配置
 */
export const PlayerConfig = {
  /** 自动播放 */
  AUTO_PLAY: true,

  /** 默认静音 */
  DEFAULT_MUTED: false,

  /** 重试次数 */
  RETRY_COUNT: 3,

  /** 重试间隔（毫秒） */
  RETRY_INTERVAL: 1000,

  /**
   * 是否强制将 FLV 转换为 M3U8
   * - true: FLV→M3U8，使用 <video> 播放
   * - false: 保留原始 FLV，使用 <live-player> 播放（低延迟，需具备直播组件资质）
   * 由环境变量 VITE_FORCE_CONVERT_FLV_TO_M3U8 控制，默认 true
   */
  FORCE_CONVERT_FLV_TO_M3U8: import.meta.env.VITE_FORCE_CONVERT_FLV_TO_M3U8 !== 'false',

  /**
   * 是否启用直播协议切换（flv / m3u8）
   * - true: "切换线路"面板出现独立的"播放格式 FLV/M3U8"切换项，默认 m3u8(video)，可切 flv(live-player)
   * - false: 维持现状，由 FORCE_CONVERT_FLV_TO_M3U8 全局决定
   * 由环境变量 VITE_ENABLE_PROTOCOL_SWITCH 控制
   * （注意：采用 === 'true' 判定，与上方 FORCE_CONVERT 的 !== 'false' 策略相反）：
   * - 未配置该变量时默认 false（需显式开启）
   * - env/.env 已设为 'true'（开发环境默认开启）；其他环境需在对应 .env 显式配置，否则为关闭状态
   */
  ENABLE_PROTOCOL_SWITCH: import.meta.env.VITE_ENABLE_PROTOCOL_SWITCH === 'true',

  /**
   * 是否启用直播线路切换（多线路场景下展示"当前线路"切换入口）
   * - true: 真直播 + 多线路 + 已开播时，左上角展示"当前线路"切换按钮
   * - false: 不展示切换入口
   * 由环境变量 VITE_ENABLE_STREAM_LINE_SWITCH 控制，采用 === 'true' 判定（与 ENABLE_PROTOCOL_SWITCH 一致）：
   * - 未配置该变量时默认 false（需显式开启）
   * - env/.env 已设为 'true'
   */
  ENABLE_STREAM_LINE_SWITCH: import.meta.env.VITE_ENABLE_STREAM_LINE_SWITCH === 'true',
}
