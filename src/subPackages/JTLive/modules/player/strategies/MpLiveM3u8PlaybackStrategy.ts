/**
 * @module modules/player/strategies/MpLiveM3u8PlaybackStrategy
 * @description 小程序直播 m3u8 播放策略
 * @author JTLive Team
 * @date 2026-04-26
 */

import type { PlaybackSignalContext, PlaybackSignalDecision, PlaybackStrategy } from './types';

const WEAK_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: false,
  syncHealthMonitor: false,
};

const STRONG_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: true,
  syncHealthMonitor: true,
};

const IGNORE_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: false,
  markStrong: false,
  syncHealthMonitor: false,
};

export const MpLiveM3u8PlaybackStrategy: PlaybackStrategy = {
  kind: 'mp-live-m3u8',
  label: '小程序直播 m3u8',
  isLiveLike: true,
  streamFormat: 'm3u8',
  preferReloadRetry: true,
  supportsPendingPolling: true,
  shouldClearWeakSignalsBeforeRetry: true,
  usesTimeupdateAsPrimaryEvidence: false,
  usesProgressAsLiveActiveSignal: true,
  usesWaitingAsCoreRiskSignal: true,
  resolveAutoRecoveryAction(context) {
    if (context.platform === 'app') {
      return 'soft-recover';
    }

    return 'reload';
  },
  resolveManualRefreshAction(context) {
    if (context.platform === 'app') {
      return 'soft-recover';
    }

    return 'reload';
  },
  resolveHealthErrorStrategy(context) {
    return context.errorStrategy;
  },
  getSignalDecision(signal) {
    switch (signal) {
      case 'timeupdate':
        // m3u8 直播下 timeupdate 在真机上“不稳定”，
        // 但一旦真的收到了，仍然说明播放器已产生强播放事实。
        return STRONG_SIGNAL_DECISION;
      case 'play':
      case 'canplay':
        // play / canplay 只能说明“播放器尝试开始工作”，
        // 不能直接说明真机直播画面已稳定恢复，因此只记弱信号。
        return WEAK_SIGNAL_DECISION;
      case 'loadedmetadata':
        // m3u8 真机下 loadedmetadata 经常缺失或时机漂移，
        // 不能作为恢复成功依据，直接忽略。
        return IGNORE_SIGNAL_DECISION;
      default:
        return IGNORE_SIGNAL_DECISION;
    }
  },
  shouldAcceptProgressAsPlayableSignal(context: PlaybackSignalContext): boolean {
    // 直播 m3u8 下 progress 只有在 buffered 真正存在时才有意义，
    // 否则可能只是播放器残留派发的假信号。
    return !!context.hasBufferedData;
  },
  shouldSyncHealthMonitorFromProgress(context: PlaybackSignalContext): boolean {
    // 仅把“有缓存数据”的 progress 传给 HealthMonitor，
    // 用来维持真机直播活跃度，避免 timeupdate 缺失时误判掉线。
    return !!context.hasBufferedData;
  },
  shouldTreatProgressAsActiveSignal(context: PlaybackSignalContext): boolean {
    // 该放宽只给真机：
    // 开发者工具里 progress 噪音更大，真机才需要它来弥补 timeupdate 缺失。
    return context.isRealDevice && !!context.hasBufferedData;
  },
  shouldTreatCurrentTimeAdvanceAsVideoProgress(): boolean {
    // 真直播不依赖 currentTime 推进判定播放正常。
    return false;
  },
  shouldEnterPendingPollingOnInitFailure(context): boolean {
    return (
      context.isStreamStartPhase
      || context.errorMessage.includes('timeout')
      || context.errorMessage.includes('network')
      || context.errorMessage.includes('request')
    );
  },
};
