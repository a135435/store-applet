/**
 * @module core/constants/player
 * @description 播放器常量定义
 * @date 2026-04-02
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

