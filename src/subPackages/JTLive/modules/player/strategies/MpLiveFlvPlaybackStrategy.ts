/**
 * @module modules/player/strategies/MpLiveFlvPlaybackStrategy
 * @description 小程序直播 FLV 播放策略（v4.0.0）
 * @date 2026-05-24
 *
 * live-player + FLV 流专用策略：
 * - 通过 statechange 状态码驱动（2004/2007/2008）
 * - BasePlayer.vue 已将 2004/2008 映射为 play，2007 映射为 waiting
 * - waiting 处理：不做 probe，直接等待 play 信号恢复（5s 超时）
 * - 重试：直接 reload（live-player 自管连接，probe 无意义）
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
import { classifyFlvError } from './classifyPlaybackError'
import {
  RETRY_DELAYS_MS,
} from '../playerConstants'

// ============================================
// 策略对象
// ============================================

export const MpLiveFlvPlaybackStrategy: PlaybackStrategy = {
  kind: PlaybackStrategyKindValues.MP_LIVE_FLV,
  streamFormat: StreamFormatValues.FLV,

  /**
   * FLV live-player 黄金信号：play（来自 2004 PLAY / 2008 RESUME）
   */
  canRecoverFromSignal(signal): boolean {
    return signal === PlaybackSignalTypeValues.PLAY
  },

  /**
   * FLV waiting 处理：
   * live-player 收到 2007(LOADING) 后，不主动 probe 或 play()
   * 只需等待 2004/2008 恢复信号，由 Controller 启动超时确认
   */
  async handleWaiting(_ctx): Promise<WaitingResult> {
    return {
      nextState: 'buffering',
      shouldObserve: true,
      reason: 'FLV loading，等待恢复信号',
    }
  },

  handleError(ctx, error): StrategyErrorResult {
    const level = classifyFlvError(error)

    if (level === 'ignore') {
      return { level: 'ignore', nextState: ctx.playState as 'playing', reason: '缓冲波动，忽略' }
    }
    if (level === 'fatal') {
      return {
        level: 'fatal',
        nextState: 'failed',
        userMessage: `播放器错误 (${error.code ?? 'unknown'})，请手动重试`,
        reason: `不可恢复: ${error.message || error.errMsg}`,
      }
    }
    return { level: 'retry', nextState: 'retrying', reason: `播放错误 (${error.code ?? 'unknown'})` }
  },

  /**
   * FLV 自动重试：不做 probe（live-player 自管连接），直接 reload
   */
  async executeAutoRetry(ctx): Promise<AutoRetryResult> {
    if (ctx.retryCount > ctx.maxRetry) {
      return { retried: false, method: 'none', attempt: ctx.retryCount, delayMs: 0, reason: `已达最大重试次数 (${ctx.maxRetry})` }
    }

    const delayMs = RETRY_DELAYS_MS[Math.min(Math.max(ctx.retryCount - 1, 0), RETRY_DELAYS_MS.length - 1)]

    ctx.stopVideo()
    await new Promise(resolve => setTimeout(resolve, delayMs))

    // 直接 reload（无 probe）
    const sep = ctx.src.includes('?') ? '&' : '?'
    await ctx.reloadVideo(ctx.src + sep + '_t=' + Date.now())

    return { retried: true, method: 'reload', attempt: ctx.retryCount, delayMs, reason: `FLV reload 重试 (${ctx.retryCount}/${ctx.maxRetry})` }
  },

  async executeManualRetry(ctx): Promise<AutoRetryResult> {
    ctx.stopVideo()
    const sep = ctx.src.includes('?') ? '&' : '?'
    await ctx.reloadVideo(ctx.src + sep + '_t=' + Date.now())
    return { retried: true, method: 'reload', attempt: 0, delayMs: 0, reason: '手动重试' }
  },

  // --- 查询属性 ---

  isLiveLike: true,
  preferReloadRetry: true,
  supportsPendingPolling: true,
  usesWaitingAsCoreRiskSignal: true,
  usesTimeupdateAsPrimaryEvidence: false,

  // --- 查询方法 ---

  getSignalDecision(signal): PlaybackSignalDecision {
    // FLV: 仅 play 信号（来自 2004/2008）是有效信号
    if (signal === PlaybackSignalTypeValues.PLAY) {
      return { markPlayable: true, syncHealthMonitor: true, markStrong: true }
    }
    return { markPlayable: false, syncHealthMonitor: false, markStrong: false }
  },

  resolveAutoRecoveryAction(_ctx): PlaybackRecoveryAction {
    return { method: 'reload' }
  },

  resolveManualRefreshAction(_ctx): PlaybackRecoveryAction {
    return { method: 'reload' }
  },

  shouldEnterPendingPollingOnInitFailure(ctx): boolean {
    return ctx.isStreamStartPhase
  },

  shouldTreatCurrentTimeAdvanceAsVideoProgress(): boolean {
    return false
  },

  shouldSyncHealthMonitorFromProgress(): boolean {
    return false
  },

  shouldAcceptProgressAsPlayableSignal(): boolean {
    return false
  },

  shouldTreatProgressAsActiveSignal(): boolean {
    return false
  },
}
