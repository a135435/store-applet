/**
 * @module core/constants/player
 * @description 播放器常量定义 - 播放器类型、状态、直播状态枚举
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 定义播放器模块的核心常量和枚举，用于区分播放器类型和状态。
 * 支持 live-player（直播）和 video（录播）两种播放器类型。
 *
 * @features
 * - PlayerType: 播放器类型枚举（LIVE_PLAYER/VIDEO）
 * - PlayerState: 播放器状态枚举（IDLE/LOADING/READY/PLAYING/PAUSED/ENDED/ERROR）
 * - LiveStatus: 直播状态枚举（NOT_STARTED/STREAMING/ENDED/PAUSED）
 *
 * @enum PlayerType
 * - LIVE_PLAYER: 直播播放器（使用 live-player 组件）
 * - VIDEO: 录播播放器（使用 video 组件）
 *
 * @enum PlayerState
 * - IDLE: 空闲状态
 * - LOADING: 加载中
 * - READY: 就绪
 * - PLAYING: 播放中
 * - PAUSED: 暂停
 * - ENDED: 结束
 * - ERROR: 错误
 *
 * @enum LiveStatus
 * - NOT_STARTED: 未开始（值：0）
 * - STREAMING: 直播中（值：1）
 * - ENDED: 已结束（值：2）
 * - PAUSED: 暂停（值：3）
 *
 * @example
 * ```ts
 * import { PlayerType, PlayerState, LiveStatus } from '@/subPackages/JTLive/core/constants/player'
 *
 * // 判断播放器类型
 * if (playerType === PlayerType.LIVE_PLAYER) {
 *   // 使用 live-player 组件
 * }
 *
 * // 判断直播状态
 * if (liveStatus === LiveStatus.STREAMING) {
 *   // 正在直播
 * }
 * ```
 */

/**
 * 播放器类型枚举
 * @description 用于区分直播和录播
 */
export enum PlayerType {
  /** 直播播放器 - 使用 live-player 组件 */
  LIVE_PLAYER = 'live-player',
  /** 录播播放器 - 使用 video 组件 */
  VIDEO = 'video',
}

/**
 * 播放器状态枚举
 */
export enum PlayerState {
  /** 空闲 */
  IDLE = 'idle',
  /** 加载中 */
  LOADING = 'loading',
  /** 就绪 */
  READY = 'ready',
  /** 播放中 */
  PLAYING = 'playing',
  /** 暂停 */
  PAUSED = 'paused',
  /** 结束 */
  ENDED = 'ended',
  /** 错误 */
  ERROR = 'error',
}

/**
 * 直播状态枚举
 */
export enum LiveStatus {
  /** 未开始 */
  NOT_STARTED = 0,
  /** 直播中 */
  STREAMING = 1,
  /** 已结束 */
  ENDED = 2,
  /** 暂停 */
  PAUSED = 3,
}

