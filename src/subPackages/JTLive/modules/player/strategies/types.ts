/**
 * @module modules/player/strategies/types
 * @description 小程序播放场景策略类型定义
 * @author JTLive Team
 * @date 2026-04-26
 * @version 2.0.0
 *
 * @changes v2.0.0
 *   - ✅ 新增 const object 常量定义，便于 switch case 和常量引用
 *   - ✅ 保持原有字符串 union 类型，确保向后兼容
 */

// ============================================
// 播放策略类型常量
// ============================================

/**
 * 播放策略类型常量值
 */
export const PlaybackStrategyKindValues = {
  MP_LIVE_M3U8: 'mp-live-m3u8',
  MP_LIVE_REPLAY_MP4: 'mp-live-replay-mp4',
  GENERIC_VIDEO_PLAYBACK: 'generic-video-playback',
} as const

/**
 * 播放策略类型
 * 保持字符串 union 类型，确保向后兼容
 */
export type PlaybackStrategyKind =
  | 'mp-live-m3u8'
  | 'mp-live-replay-mp4'
  | 'generic-video-playback'

// ============================================
// 播放信号类型常量
// ============================================

/**
 * 播放信号类型常量值
 */
export const PlaybackSignalTypeValues = {
  PLAY: 'play',
  PAUSE: 'pause',
  TIMEUPDATE: 'timeupdate',
  PROGRESS: 'progress',
  CANPLAY: 'canplay',
  LOADEDMETADATA: 'loadedmetadata',
  WAITING: 'waiting',
  ENDED: 'ended',
  ERROR: 'error',
} as const

/**
 * 播放信号类型
 * 保持字符串 union 类型，确保向后兼容
 */
export type PlaybackSignalType =
  | 'play'
  | 'pause'
  | 'timeupdate'
  | 'progress'
  | 'canplay'
  | 'loadedmetadata'
  | 'waiting'
  | 'ended'
  | 'error'

// ============================================
// 重试模式常量
// ============================================

/**
 * 重试模式常量值
 */
export const PlaybackRetryModeValues = {
  NONE: 'none',
  PLAY: 'play',
  RELOAD: 'reload',
  POLLING: 'polling',
} as const

/**
 * 重试模式
 * 保持字符串 union 类型，确保向后兼容
 */
export type PlaybackRetryMode = 'none' | 'play' | 'reload' | 'polling'

// ============================================
// 恢复动作常量
// ============================================

/**
 * 恢复动作常量值
 */
export const PlaybackRecoveryActionValues = {
  PLAY: 'play',
  SOFT_RECOVER: 'soft-recover',
  RELOAD: 'reload',
} as const

/**
 * 恢复动作
 * 保持字符串 union 类型，确保向后兼容
 */
export type PlaybackRecoveryAction = 'play' | 'soft-recover' | 'reload'

// ============================================
// 错误处理策略常量
// ============================================

/**
 * 错误处理策略常量值
 */
export const PlaybackHealthErrorStrategyValues = {
  IGNORE: 'ignore',
  RETRY: 'retry',
  POLLING_RETRY: 'polling_retry',
  FORCE_RELOAD: 'force_reload',
  FATAL: 'fatal',
} as const

/**
 * 错误处理策略
 * 保持字符串 union 类型，确保向后兼容
 */
export type PlaybackHealthErrorStrategy =
  | 'ignore'
  | 'retry'
  | 'polling_retry'
  | 'force_reload'
  | 'fatal'

// ============================================
// 流格式常量
// ============================================

/**
 * 流格式常量值
 */
export const StreamFormatValues = {
  M3U8: 'm3u8',
  MP4: 'mp4',
  UNKNOWN: 'unknown',
} as const

/**
 * 流格式
 * 保持字符串 union 类型，确保向后兼容
 */
export type StreamFormat = 'm3u8' | 'mp4' | 'unknown'

export interface PlaybackSignalContext {
  isRealDevice: boolean;
  hasBufferedData?: boolean;
  currentTime?: number;
  lastCurrentTime?: number;
}

export interface PlaybackSignalDecision {
  /** 是否记为可播放弱信号 */
  markPlayable: boolean;
  /** 是否记为强播放事实（可用于 confirmed / healthy 恢复判断） */
  markStrong: boolean;
  /** 是否同步给 HealthMonitor（避免页面层重复写事件差异） */
  syncHealthMonitor: boolean;
}

export interface PlaybackStrategy {
  kind: PlaybackStrategyKind;
  label: string;
  isLiveLike: boolean;
  streamFormat: StreamFormat;
  /** 是否优先使用重建式重试 */
  preferReloadRetry: boolean;
  /** 是否支持首播未就绪轮询 */
  supportsPendingPolling: boolean;
  /** 重试前是否需要清理残留弱信号 */
  shouldClearWeakSignalsBeforeRetry: boolean;
  /** timeupdate 是否是核心播放事实 */
  usesTimeupdateAsPrimaryEvidence: boolean;
  /** progress 是否可作为直播活跃补充信号 */
  usesProgressAsLiveActiveSignal: boolean;
  /** waiting 是否应视为核心风险信号 */
  usesWaitingAsCoreRiskSignal: boolean;
  /**
   * 自动恢复动作：
   * - m3u8 直播更偏向 reload
   * - mp4 回放更偏向 play
   */
  resolveAutoRecoveryAction(context: {
    platform: string;
    retryMode?: PlaybackRetryMode;
  }): PlaybackRecoveryAction;
  /** 手动点击”重试/刷新”时的恢复动作 */
  resolveManualRefreshAction(context: {
    platform: string;
  }): PlaybackRecoveryAction;
  /** HealthMonitor 给出的错误策略是否需要按场景降级/改写 */
  resolveHealthErrorStrategy(context: {
    errorStrategy: PlaybackHealthErrorStrategy;
    retryMode?: PlaybackRetryMode;
  }): PlaybackHealthErrorStrategy;
  /** 非 progress 信号的统一判定入口 */
  getSignalDecision(signal: Exclude<PlaybackSignalType, 'progress'>): PlaybackSignalDecision;
  /** progress 是否能被记为“可播放弱信号” */
  shouldAcceptProgressAsPlayableSignal(context: PlaybackSignalContext): boolean;
  /** progress 是否值得同步给 HealthMonitor */
  shouldSyncHealthMonitorFromProgress(context: PlaybackSignalContext): boolean;
  /** progress 是否能补充“当前仍在活跃播放”的事实 */
  shouldTreatProgressAsActiveSignal(context: PlaybackSignalContext): boolean;
  /** currentTime 推进是否能被当作真实视频进度 */
  shouldTreatCurrentTimeAdvanceAsVideoProgress(context: PlaybackSignalContext): boolean;
  /** init 失败时，是否允许进入 STREAM_PENDING 轮询等待 */
  shouldEnterPendingPollingOnInitFailure(context: {
    errorMessage: string;
    isStreamStartPhase: boolean;
  }): boolean;
}

export interface CreatePlaybackStrategyOptions {
  platform: string;
  playType: number;
  hasLivePlayback: number;
  mediaSrc: string;
}
