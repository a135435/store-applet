/**
 * @module modules/player/strategies/MpLiveReplayMp4PlaybackStrategy
 * @description 小程序直播回放 mp4 播放策略
 * @author JTLive Team
 * @date 2026-04-26
 */

import type { PlaybackSignalContext, PlaybackSignalDecision, PlaybackStrategy } from './types';

const STANDARD_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: false,
  syncHealthMonitor: true,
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

export const MpLiveReplayMp4PlaybackStrategy: PlaybackStrategy = {
  kind: 'mp-live-replay-mp4',
  label: '小程序直播回放 mp4',
  isLiveLike: false,
  streamFormat: 'mp4',
  preferReloadRetry: false,
  supportsPendingPolling: false,
  shouldClearWeakSignalsBeforeRetry: false,
  usesTimeupdateAsPrimaryEvidence: true,
  usesProgressAsLiveActiveSignal: false,
  usesWaitingAsCoreRiskSignal: false,
  resolveAutoRecoveryAction(context) {
    if (context.platform === 'app') {
      return 'soft-recover';
    }

    return context.retryMode === 'reload' ? 'reload' : 'play';
  },
  resolveManualRefreshAction(context) {
    if (context.platform === 'app') {
      return 'soft-recover';
    }

    return 'reload';
  },
  resolveHealthErrorStrategy(context) {
    if (context.errorStrategy === 'polling_retry') {
      // mp4 回放不是“等推流”的问题，不能继续走 STREAM_PENDING 轮询，
      // 需要退回到普通 retry。
      return 'retry';
    }

    return context.errorStrategy;
  },
  getSignalDecision(signal) {
    switch (signal) {
      case 'timeupdate':
        return STRONG_SIGNAL_DECISION;
      case 'play':
      case 'canplay':
      case 'loadedmetadata':
        // mp4 回放下这些事件虽然不是“绝对强事实”，
        // 但足以说明资源和播放器已经进入可工作状态。
        return STANDARD_SIGNAL_DECISION;
      default:
        return IGNORE_SIGNAL_DECISION;
    }
  },
  shouldAcceptProgressAsPlayableSignal(): boolean {
    return true;
  },
  shouldSyncHealthMonitorFromProgress(): boolean {
    return false;
  },
  shouldTreatProgressAsActiveSignal(): boolean {
    return false;
  },
  shouldTreatCurrentTimeAdvanceAsVideoProgress(context: PlaybackSignalContext): boolean {
    const currentTime = Number(context.currentTime || 0);
    const lastCurrentTime = Number(context.lastCurrentTime || 0);
    // 预留极小阈值，避免浮点抖动/重复 timeupdate 被误判为真实推进。
    return currentTime > lastCurrentTime + 0.05;
  },
  shouldEnterPendingPollingOnInitFailure(): boolean {
    return false;
  },
};
