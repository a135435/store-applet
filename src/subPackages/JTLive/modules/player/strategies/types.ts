/**
 * @module modules/player/strategies/types
 * @description 小程序播放场景策略类型定义
 * @author JTLive Team
 * @date 2026-04-26
 */

export type PlaybackStrategyKind =
  | 'mp-live-m3u8'
  | 'mp-live-replay-mp4'
  | 'generic-video-playback';

export type PlaybackSignalType =
  | 'play'
  | 'pause'
  | 'timeupdate'
  | 'progress'
  | 'canplay'
  | 'loadedmetadata'
  | 'waiting'
  | 'ended'
  | 'error';

export type PlaybackRetryMode = 'none' | 'play' | 'reload' | 'polling';

export type PlaybackRecoveryAction = 'play' | 'soft-recover' | 'reload';

export type PlaybackHealthErrorStrategy =
  | 'ignore'
  | 'retry'
  | 'polling_retry'
  | 'force_reload'
  | 'fatal';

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
  streamFormat: 'm3u8' | 'mp4' | 'unknown';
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
  /** 手动点击“重试/刷新”时的恢复动作 */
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
