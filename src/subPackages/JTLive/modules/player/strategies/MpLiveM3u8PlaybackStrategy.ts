/**
 * @module modules/player/strategies/MpLiveM3u8PlaybackStrategy
 * @description 小程序直播 m3u8 播放策略（v4.0.0）
 * @date 2026-05-24
 *
 * 基于真机验证 Demo 结论：
 * - 可靠事件：play / pause / waiting / error / ended
 * - 不可靠事件：timeupdate / progress / loadedmetadata / canplay
 *
 * play 是黄金恢复信号，waiting 触发探测恢复流程。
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
import { classifyM3u8Error } from './classifyPlaybackError'
import {
  STALL_CONFIRM_MS,
  STALL_RECOVERY_WAIT_MS,
  RETRY_DELAYS_MS,
} from '../playerConstants'

// ============================================
// 策略对象
// ============================================

export const MpLiveM3u8PlaybackStrategy: PlaybackStrategy = {
  kind: PlaybackStrategyKindValues.MP_LIVE_M3U8,
  streamFormat: StreamFormatValues.M3U8,

  canRecoverFromSignal(signal): boolean {
    return signal === PlaybackSignalTypeValues.PLAY
  },

  async handleWaiting(ctx): Promise<WaitingResult> {
    // 短观察窗：等 3s 观察是否自动恢复
    await new Promise(resolve => setTimeout(resolve, STALL_RECOVERY_WAIT_MS))

    // 状态已恢复，跳过
    if (ctx.getPlayState() === 'playing') {
      return { nextState: 'playing', shouldObserve: false, reason: '自动恢复' }
    }

    // probe 探测
    const probeResult = await ctx.probeSource(ctx.src)
    if (!probeResult.ok) {
      return {
        nextState: 'retrying',
        shouldObserve: false,
        reason: `推流已断开: ${probeResult.message}`,
      }
    }

    // probe 成功：尝试 play 恢复
    try {
      await ctx.playVideo()
    } catch {
      // play 失败不影响，继续通过二次 probe 判断源是否仍可达
    }

    await new Promise(resolve => setTimeout(resolve, STALL_CONFIRM_MS))

    if (ctx.getPlayState() === 'playing') {
      return { nextState: 'playing', shouldObserve: false, reason: 'probe 后自动恢复' }
    }

    // 旧 HealthMonitor 语义：probe 成功但未收到 play，不立刻 reload。
    // 二次 probe 仍成功说明源可达，多半是播放器侧缓冲/事件缺失，继续 soft play 交给下一次 waiting 判定。
    const secondProbeResult = await ctx.probeSource(ctx.src)
    if (!secondProbeResult.ok) {
      return {
        nextState: 'retrying',
        shouldObserve: false,
        reason: `二次 probe 失败: ${secondProbeResult.message}`,
      }
    }

    try {
      await ctx.playVideo()
    } catch {
      // 仍不进入 reload，避免源可达时频繁重建
    }

    return {
      nextState: 'buffering',
      shouldObserve: false,
      reason: 'probe 成功但未收到 play，继续等待自然恢复',
    }
  },

  handleError(ctx, error): StrategyErrorResult {
    const level = classifyM3u8Error(error)

    if (level === 'ignore') {
      return { level: 'ignore', nextState: ctx.playState as 'playing', reason: 'HLS 缓冲波动，忽略' }
    }
    if (level === 'fatal') {
      return {
        level: 'fatal',
        nextState: 'failed',
        userMessage: `媒体错误 (${error.code ?? 'unknown'})，请手动重试`,
        reason: `不可恢复: ${error.message || error.errMsg}`,
      }
    }
    return { level: 'retry', nextState: 'retrying', reason: `播放错误 (${error.code ?? 'unknown'})` }
  },

  async executeAutoRetry(ctx): Promise<AutoRetryResult> {
    const attempt = ctx.retryCount
    const maxAttempts = ctx.maxRetry

    if (attempt > maxAttempts) {
      return { retried: false, method: 'none', attempt, delayMs: 0, reason: `已达最大重试次数 (${maxAttempts})` }
    }

    const delayIdx = Math.min(Math.max(attempt - 1, 0), RETRY_DELAYS_MS.length - 1)
    const delayMs = RETRY_DELAYS_MS[delayIdx]

    ctx.stopVideo()
    await new Promise(resolve => setTimeout(resolve, delayMs))

    // probe 前置检查：失败代表本轮未真正执行恢复动作，但未耗尽前应继续下一轮。
    const probeResult = await ctx.probeSource(ctx.src)
    if (!probeResult.ok) {
      return {
        retried: false,
        retryable: attempt < maxAttempts,
        method: 'none',
        attempt,
        delayMs,
        reason: `probe 失败 (${attempt}/${maxAttempts}): ${probeResult.message}`,
      }
    }

    // reload（加时间戳防缓存）
    const sep = ctx.src.includes('?') ? '&' : '?'
    await ctx.reloadVideo(ctx.src + sep + '_t=' + Date.now())
    return { retried: true, method: 'reload', attempt, delayMs, reason: `reload 重试 (${attempt}/${maxAttempts})` }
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
    switch (signal) {
      case PlaybackSignalTypeValues.PLAY:
        return { markPlayable: true, syncHealthMonitor: true, markStrong: true }
      case PlaybackSignalTypeValues.CANPLAY:
        return { markPlayable: true, syncHealthMonitor: true, markStrong: false }
      case PlaybackSignalTypeValues.TIMEUPDATE:
        return { markPlayable: true, syncHealthMonitor: false, markStrong: false }
      default:
        return { markPlayable: false, syncHealthMonitor: false, markStrong: false }
    }
  },

  resolveAutoRecoveryAction(_ctx): PlaybackRecoveryAction {
    return { method: 'reload' }
  },

  resolveManualRefreshAction(_ctx): PlaybackRecoveryAction {
    return { method: 'reload' }
  },

  shouldEnterPendingPollingOnInitFailure(ctx): boolean {
    return ctx.isStreamStartPhase || ctx.errorMessage.includes('timeout')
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
