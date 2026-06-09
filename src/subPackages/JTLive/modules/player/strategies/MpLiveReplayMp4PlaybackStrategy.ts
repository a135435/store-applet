/**
 * @module modules/player/strategies/MpLiveReplayMp4PlaybackStrategy
 * @description 小程序直播回放 mp4 播放策略（v4.0.0）
 * @date 2026-05-24
 *
 * mp4 回放特点：
 * - timeupdate 连续 3 次为恢复信号
 * - waiting 直接进入 buffering，等 timeupdate 恢复
 * - 重试：play()（静态源不需要 probe）
 */

import type {
  PlaybackStrategy,
  StrategyContext,
  StrategyErrorResult,
  WaitingResult,
  AutoRetryResult,
  PlaybackSignalDecision,
  PlaybackRecoveryAction,
} from './types'
import {
  PlaybackStrategyKindValues,
  PlaybackSignalTypeValues,
  StreamFormatValues,
} from './types'
import { classifyMp4Error } from './classifyPlaybackError'
import {
  MP4_TIMEUPDATE_RECOVERY_STREAK,
  RETRY_DELAYS_MS,
} from '../playerConstants'

// ============================================
// 策略对象
// ============================================

export const MpLiveReplayMp4PlaybackStrategy: PlaybackStrategy = {
  kind: PlaybackStrategyKindValues.MP_LIVE_REPLAY_MP4,
  streamFormat: StreamFormatValues.MP4,

  canRecoverFromSignal(signal, extra): boolean {
    if (signal === PlaybackSignalTypeValues.TIMEUPDATE) {
      return (extra?.streak ?? 0) >= MP4_TIMEUPDATE_RECOVERY_STREAK
    }
    return signal === PlaybackSignalTypeValues.PLAY
      || signal === PlaybackSignalTypeValues.CANPLAY
  },

  async handleWaiting(_ctx): Promise<WaitingResult> {
    return {
      nextState: 'buffering',
      shouldObserve: true,
      reason: 'mp4 缓冲中，等待 timeupdate 恢复',
    }
  },

  handleError(ctx, error): StrategyErrorResult {
    const level = classifyMp4Error(error)

    if (level === 'ignore') {
      return { level: 'ignore', nextState: ctx.playState as 'playing', reason: 'mp4 缓冲波动，忽略' }
    }
    if (level === 'fatal') {
      return {
        level: 'fatal',
        nextState: 'failed',
        userMessage: `媒体错误 (${error.code ?? 'unknown'})`,
        reason: `不可恢复: ${error.message || error.errMsg}`,
      }
    }
    return { level: 'retry', nextState: 'retrying', reason: `mp4 播放错误 (${error.code ?? 'unknown'})` }
  },

  async executeAutoRetry(ctx): Promise<AutoRetryResult> {
    if (ctx.retryCount > ctx.maxRetry) {
      return { retried: false, method: 'none', attempt: ctx.retryCount, delayMs: 0, reason: `已达最大重试次数 (${ctx.maxRetry})` }
    }

    const delayMs = RETRY_DELAYS_MS[Math.min(Math.max(ctx.retryCount - 1, 0), RETRY_DELAYS_MS.length - 1)]
    await new Promise(resolve => setTimeout(resolve, delayMs))

    try {
      await ctx.playVideo()
    } catch {
      // play 失败
    }

    return { retried: true, method: 'play', attempt: ctx.retryCount, delayMs, reason: `play 重试 (${ctx.retryCount}/${ctx.maxRetry})` }
  },

  async executeManualRetry(ctx): Promise<AutoRetryResult> {
    ctx.stopVideo()
    await ctx.reloadVideo(ctx.src)
    return { retried: true, method: 'reload', attempt: 0, delayMs: 0, reason: '手动重试' }
  },

  // --- 查询属性 ---

  isLiveLike: false,
  preferReloadRetry: false,
  supportsPendingPolling: false,
  usesWaitingAsCoreRiskSignal: false,
  usesTimeupdateAsPrimaryEvidence: true,

  // --- 查询方法 ---

  getSignalDecision(signal): PlaybackSignalDecision {
    switch (signal) {
      case PlaybackSignalTypeValues.PLAY:
        return { markPlayable: true, syncHealthMonitor: true, markStrong: true }
      case PlaybackSignalTypeValues.TIMEUPDATE:
        return { markPlayable: true, syncHealthMonitor: true, markStrong: false }
      case PlaybackSignalTypeValues.CANPLAY:
        return { markPlayable: true, syncHealthMonitor: true, markStrong: false }
      default:
        return { markPlayable: false, syncHealthMonitor: false, markStrong: false }
    }
  },

  resolveAutoRecoveryAction(_ctx): PlaybackRecoveryAction {
    return { method: 'play' }
  },

  resolveManualRefreshAction(_ctx): PlaybackRecoveryAction {
    return { method: 'reload' }
  },

  shouldEnterPendingPollingOnInitFailure(_ctx): boolean {
    return false
  },

  shouldTreatCurrentTimeAdvanceAsVideoProgress(ctx): boolean {
    // mp4 回放总是在真机运行，isRealDevice 未传时默认 true
    const isReal = ctx.isRealDevice !== false
    return isReal && ctx.currentTime > ctx.lastCurrentTime
  },

  shouldSyncHealthMonitorFromProgress(ctx): boolean {
    return ctx.isRealDevice !== false
  },

  shouldAcceptProgressAsPlayableSignal(ctx): boolean {
    return ctx.isRealDevice !== false && ctx.hasBufferedData !== false
  },

  shouldTreatProgressAsActiveSignal(ctx): boolean {
    return ctx.isRealDevice !== false && ctx.hasBufferedData !== false
  },
}
