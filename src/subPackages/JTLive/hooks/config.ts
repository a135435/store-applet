/*
 * @Date: 2026-05-22 12:13:02
 * @Author: yuancheng
 * @LastEditors: yuancheng
 * @LastEditTime: 2026-05-22 14:27:24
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
 */
export const CommentConfig = {
  /** 评论拉取间隔（毫秒） */
  PULL_INTERVAL: 7000,

  /** 评论最大缓存数 */
  MAX_CACHE_COUNT: 100,

  /** 刷新间隔（毫秒） */
  flushInterval: 300,

  /** 每秒目标上屏条数（限流） */
  targetPerSecond: 14,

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

