/**
 * @module modules/player/strategies/createPlaybackStrategy
 * @description 播放场景策略工厂
 * @author JTLive Team
 * @date 2026-04-26
 * @version 2.0.0
 *
 * @changes v2.0.0
 *   - ✅ 使用常量对象 Values 替代硬编码字符串
 */

import { MpLiveM3u8PlaybackStrategy } from './MpLiveM3u8PlaybackStrategy';
import { MpLiveReplayMp4PlaybackStrategy } from './MpLiveReplayMp4PlaybackStrategy';
import type {
  CreatePlaybackStrategyOptions,
  PlaybackSignalContext,
  PlaybackSignalDecision,
  PlaybackStrategy,
} from './types';
import {
  PlaybackStrategyKindValues,
  PlaybackRecoveryActionValues,
  PlaybackHealthErrorStrategyValues,
  PlaybackSignalTypeValues,
  PlaybackRetryModeValues,
  StreamFormatValues,
} from './types';

const MP4_REGEX = /\.mp4(?=([?#]|$))/i;
const M3U8_REGEX = /\.m3u8(?=([?#]|$))/i;
const FLV_REGEX = /\.flv(?=([?#]|$))/i;

const DEFAULT_VIDEO_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: false,
  syncHealthMonitor: true,
};

const DEFAULT_VIDEO_STRONG_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: true,
  syncHealthMonitor: true,
};

const IGNORE_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: false,
  markStrong: false,
  syncHealthMonitor: false,
};

const GenericVideoPlaybackStrategy: PlaybackStrategy = {
  kind: PlaybackStrategyKindValues.GENERIC_VIDEO_PLAYBACK,
  label: '通用 video 回放',
  isLiveLike: false,
  streamFormat: StreamFormatValues.UNKNOWN,
  preferReloadRetry: false,
  supportsPendingPolling: false,
  shouldClearWeakSignalsBeforeRetry: false,
  usesTimeupdateAsPrimaryEvidence: true,
  usesProgressAsLiveActiveSignal: false,
  usesWaitingAsCoreRiskSignal: false,
  resolveAutoRecoveryAction(context) {
    if (context.platform === 'app') {
      return PlaybackRecoveryActionValues.SOFT_RECOVER;
    }

    return context.retryMode === PlaybackRetryModeValues.RELOAD
      ? PlaybackRecoveryActionValues.RELOAD
      : PlaybackRecoveryActionValues.PLAY;
  },
  resolveManualRefreshAction(context) {
    if (context.platform === 'app') {
      return PlaybackRecoveryActionValues.SOFT_RECOVER;
    }

    return PlaybackRecoveryActionValues.RELOAD;
  },
  resolveHealthErrorStrategy(context) {
    if (context.errorStrategy === PlaybackHealthErrorStrategyValues.POLLING_RETRY) {
      return PlaybackHealthErrorStrategyValues.RETRY;
    }

    return context.errorStrategy;
  },
  getSignalDecision(signal) {
    switch (signal) {
      case PlaybackSignalTypeValues.TIMEUPDATE:
        return DEFAULT_VIDEO_STRONG_SIGNAL_DECISION;
      case PlaybackSignalTypeValues.PLAY:
      case PlaybackSignalTypeValues.CANPLAY:
      case PlaybackSignalTypeValues.LOADEDMETADATA:
        return DEFAULT_VIDEO_SIGNAL_DECISION;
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
    return currentTime > lastCurrentTime + 0.05;
  },
  shouldEnterPendingPollingOnInitFailure(): boolean {
    return false;
  },
};

export function createPlaybackStrategy(options: CreatePlaybackStrategyOptions): PlaybackStrategy {
  const normalizedSrc = (options.mediaSrc || '').toLowerCase();
  const isMiniProgram = options.platform === 'mp-weixin';
  const isMp4 = MP4_REGEX.test(normalizedSrc);
  const isM3u8 = M3U8_REGEX.test(normalizedSrc);
  const isFlv = FLV_REGEX.test(normalizedSrc);
  const isTrueLive = options.playType === 1 && options.hasLivePlayback !== 1;
  const isLiveReplay = options.playType === 1 && options.hasLivePlayback === 1;

  // 小程序真直播（m3u8 / flv->m3u8）走专门的直播策略：
  // 重点解决真机下 timeupdate/progress/loadedmetadata 不稳定的问题。
  if (isMiniProgram && isTrueLive && (isM3u8 || isFlv)) {
    return MpLiveM3u8PlaybackStrategy;
  }

  // 小程序直播回放 mp4 单独走回放策略：
  // 重点依赖 currentTime / timeupdate，而不是直播式 waiting / pending 轮询。
  if (isMiniProgram && isLiveReplay && isMp4) {
    return MpLiveReplayMp4PlaybackStrategy;
  }

  // 其余 mp4 统一按普通回放处理（录播 / 其它非直播回放场景）。
  if (isMp4) {
    return {
      ...GenericVideoPlaybackStrategy,
      streamFormat: StreamFormatValues.MP4,
    };
  }

  // 非真直播的 m3u8（如历史遗留回放链路）也按 video 回放思路处理，
  // 只是格式上保留 m3u8，方便上层日志和恢复策略做区分。
  if (isM3u8 && !isTrueLive) {
    return {
      ...GenericVideoPlaybackStrategy,
      streamFormat: StreamFormatValues.M3U8,
      label: '通用 m3u8 回放',
    };
  }

  return GenericVideoPlaybackStrategy;
}
