/*
 * @Date: 2026-05-22 12:13:02
 * @Author: yuancheng
 * @LastEditors: yuancheng
 * @LastEditTime: 2026-07-06 11:13:21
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
 * 评论配置
 *
 * @description
 * v2.0.0 调整：放开限流以适配生产环境 ~40 条/秒的真实流量
 * - enableThrottle 默认 false：消息全量上屏，不再按 targetPerSecond 削减
 * - 仅在极端高峰触发缓冲区溢出时（smartDiscardMessages）做保护性丢弃
 * - 需要恢复限流时，置 enableThrottle=true 并调整 targetPerSecond 即可
 */
export const CommentConfig = {
  /**
   * 缓冲区刷新间隔（毫秒）
   * - CommentStore 每 flushInterval 毫秒把缓冲区合并到消息列表（赋值 shallowRef 触发响应式）
   * - 当前 IM 实时推送架构下消息由 onMessageReceived 驱动，无需轮询拉取
   * - 250ms = 每秒 4 批：40 条/秒输入下每批 ~10 条全量放行，上屏延迟 ≤ 250ms
   * - 取舍：改小（如 100ms）延迟更低但响应式触发更频繁、CPU 开销上升；
   *        改大（如 500ms）延迟感明显；250ms 为延迟与开销的平衡点
   */
  flushInterval: 250,

  /**
   * 每秒目标上屏条数（仅在 enableThrottle=true 时生效）
   * - 用于 throttleMessagesCore 计算每批放行条数
   * - enableThrottle=false 时此值不生效，消息全量上屏
   */
  targetPerSecond: 50,

  /**
   * 是否启用主动限流
   * - false（默认）：不限流，消息全量上屏（仅极端高峰缓冲区溢出兜底）
   * - true：启用优先级限流（主播/管理员/本人 100% 保留，普通用户按热度采样）
   */
  enableThrottle: false,

  /** 列表最大保留消息数（超出删除最旧消息） */
  maxMessages: 180,

  /** 缓冲区上限（极端高峰触发智能丢弃） */
  maxBufferSize: 220,

  /** 缓冲区立即刷新阈值（低于此值视为低频，立即推送保证实时性） */
  flushThreshold: 15,

  /** 评论类型 */
  TYPE: {
    COMMENT: 1,
    DELETE: 2,
    BLOCK: 3,
    UNBLOCK: 4,
  },
}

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
}

