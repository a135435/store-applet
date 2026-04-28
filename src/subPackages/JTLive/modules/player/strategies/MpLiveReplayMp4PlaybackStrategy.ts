/**
 * @module modules/player/strategies/MpLiveReplayMp4PlaybackStrategy
 * @description 小程序直播回放 mp4 播放策略（v3.0.0 可执行版）
 * @author JTLive Team
 * @date 2026-04-27
 * @version 3.0.0
 *
 * @changes v3.0.0
 *   - 实现 ExecutablePlaybackStrategy 可执行方法
 *   - handleWaiting：直接 buffering，等 timeupdate 连续推进恢复
 *   - handleError：IGNORE / RETRY / FATAL
 *   - canRecoverFromSignal：timeupdate 连续信号恢复
 *   - executeAutoRetry：seek + play
 */

import type {
  ExecutablePlaybackStrategy,
  PlaybackSignalContext,
  PlaybackSignalDecision,
  PlaybackStrategy,
  StrategyContext,
  StrategyErrorResult,
  WaitingResult,
  AutoRetryResult,
} from './types'
import {
  PlaybackStrategyKindValues,
  PlaybackRecoveryActionValues,
  PlaybackHealthErrorStrategyValues,
  PlaybackSignalTypeValues,
  PlaybackRetryModeValues,
  StreamFormatValues,
} from './types'
import {
  MAX_AUTO_RETRY,
  MP4_TIMEUPDATE_RECOVERY_STREAK,
  RETRY_DELAYS_MS,
} from '../playerConstants'

// ============================================
// 信号判定常量
// ============================================

const STANDARD_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: false,
  syncHealthMonitor: true,
}

const STRONG_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: true,
  syncHealthMonitor: true,
}

const IGNORE_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: false,
  markStrong: false,
  syncHealthMonitor: false,
}

// ============================================
// 错误分级（mp4 场景）
// ============================================

function classifyMp4Error(error: { code?: string | number; message?: string; errMsg?: string }): 'ignore' | 'retry' | 'fatal' {
  const code = error.code
  const msg = String(error.message || error.errMsg || '').toLowerCase()

  // mp4 缓冲波动较少见，但仍忽略
  if (
    msg.includes('bufferstallederror')
    || msg.includes('bufferseekoverhole')
    || msg.includes('buffernudgeonstall')
  ) {
    return 'ignore'
  }

  // 不可恢复
  if (
    code === 3 || code === 4 || code === '3' || code === '4'
    || msg.includes('decode') || msg.includes('format')
    || msg.includes('src_not_supported') || msg.includes('not_supported')
  ) {
    return 'fatal'
  }

  return 'retry'
}

// ============================================
// 策略对象
// ============================================

export const MpLiveReplayMp4PlaybackStrategy: ExecutablePlaybackStrategy = {
  // ---------- 基础属性 ----------
  kind: PlaybackStrategyKindValues.MP_LIVE_REPLAY_MP4,
  label: '小程序直播回放 mp4',
  isLiveLike: false,
  streamFormat: StreamFormatValues.MP4,
  preferReloadRetry: false,
  supportsPendingPolling: false,
  shouldClearWeakSignalsBeforeRetry: false,
  usesTimeupdateAsPrimaryEvidence: true,
  usesProgressAsLiveActiveSignal: false,
  usesWaitingAsCoreRiskSignal: false,

  // ---------- 旧接口（保留兼容） ----------
  resolveAutoRecoveryAction(context) {
    return context.retryMode === PlaybackRetryModeValues.RELOAD
      ? PlaybackRecoveryActionValues.RELOAD
      : PlaybackRecoveryActionValues.PLAY
  },
  resolveManualRefreshAction() {
    return PlaybackRecoveryActionValues.RELOAD
  },
  resolveHealthErrorStrategy(context) {
    if (context.errorStrategy === PlaybackHealthErrorStrategyValues.POLLING_RETRY) {
      return PlaybackHealthErrorStrategyValues.RETRY
    }
    return context.errorStrategy
  },
  getSignalDecision(signal) {
    switch (signal) {
      case PlaybackSignalTypeValues.TIMEUPDATE:
        return STRONG_SIGNAL_DECISION
      case PlaybackSignalTypeValues.PLAY:
      case PlaybackSignalTypeValues.CANPLAY:
      case PlaybackSignalTypeValues.LOADEDMETADATA:
        return STANDARD_SIGNAL_DECISION
      default:
        return IGNORE_SIGNAL_DECISION
    }
  },
  shouldAcceptProgressAsPlayableSignal(): boolean {
    return true
  },
  shouldSyncHealthMonitorFromProgress(): boolean {
    return false
  },
  shouldTreatProgressAsActiveSignal(): boolean {
    return false
  },
  shouldTreatCurrentTimeAdvanceAsVideoProgress(context: PlaybackSignalContext): boolean {
    const currentTime = Number(context.currentTime || 0)
    const lastCurrentTime = Number(context.lastCurrentTime || 0)
    return currentTime > lastCurrentTime + 0.05
  },
  shouldEnterPendingPollingOnInitFailure(): boolean {
    return false
  },

  // ---------- v3.0.0 可执行方法 ----------

  /**
   * mp4 waiting 处理：直接 buffering，等 timeupdate 连续推进恢复
   * mp4 场景不需要 probe，因为源通常是静态文件
   */
  async handleWaiting(ctx: StrategyContext): Promise<WaitingResult> {
    return {
      nextState: 'buffering',
      shouldObserve: true,
      reason: 'mp4 缓冲中，等待 timeupdate 恢复',
    }
  },

  /**
   * mp4 error 处理
   */
  handleError(ctx, error): StrategyErrorResult {
    const level = classifyMp4Error(error)

    if (level === 'ignore') {
      return {
        level: 'ignore',
        nextState: ctx.playState as 'playing',
        reason: 'mp4 缓冲波动，忽略',
      }
    }

    if (level === 'fatal') {
      return {
        level: 'fatal',
        nextState: 'failed',
        userMessage: `媒体错误 (${error.code ?? 'unknown'})`,
        reason: `不可恢复: ${error.message || error.errMsg}`,
      }
    }

    return {
      level: 'retry',
      nextState: 'retrying',
      reason: `mp4 播放错误 (${error.code ?? 'unknown'})`,
    }
  },

  /**
   * mp4 策略：timeupdate 连续信号恢复
   */
  canRecoverFromSignal(signal, extra): boolean {
    if (signal === PlaybackSignalTypeValues.TIMEUPDATE) {
      return (extra?.streak ?? 0) >= MP4_TIMEUPDATE_RECOVERY_STREAK
    }
    // play 信号也可以恢复
    return signal === PlaybackSignalTypeValues.PLAY
      || signal === PlaybackSignalTypeValues.CANPLAY
  },

  /**
   * mp4 自动重试：seek + play
   */
  async executeAutoRetry(ctx: StrategyContext): Promise<AutoRetryResult> {
    const attempt = ctx.retryCount

    if (attempt >= ctx.maxRetry) {
      return {
        retried: false,
        method: 'none',
        attempt,
        delayMs: 0,
        reason: `已达最大重试次数 (${ctx.maxRetry})`,
      }
    }

    const delayMs = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]
    console.log(`[mp4Strategy] 自动重试 (${attempt + 1}/${ctx.maxRetry})，${delayMs / 1000}s 后执行`)

    await new Promise(resolve => setTimeout(resolve, delayMs))

    // mp4 重试：seek 到上次位置 + play
    try {
      await ctx.playVideo()
    } catch {
      // play 失败
    }

    return {
      retried: true,
      method: 'play',
      attempt: attempt + 1,
      delayMs,
      reason: `play 重试 (${attempt + 1}/${ctx.maxRetry})`,
    }
  },

  /**
   * mp4 手动重试：reload
   */
  async executeManualRetry(ctx: StrategyContext): Promise<AutoRetryResult> {
    ctx.stopVideo()
    await ctx.reloadVideo(ctx.src)

    return {
      retried: true,
      method: 'reload',
      attempt: 0,
      delayMs: 0,
      reason: '手动重试',
    }
  },
}
