/**
 * @module modules/player/strategies/MpLiveM3u8PlaybackStrategy
 * @description 小程序直播 m3u8 播放策略（v3.0.0 可执行版）
 * @author JTLive Team
 * @date 2026-04-27
 * @version 3.0.0
 *
 * @description
 * 基于真机验证 Demo (M3u8PlayerDemo/index.vue) 的结论：
 *
 * 【真机可靠事件】仅依赖这些事件驱动状态：
 * - play：播放开始（黄金恢复信号）
 * - pause：播放暂停（可能正常缓冲）
 * - waiting：播放卡顿（进入 buffering）
 * - ended：播放结束/推流断开
 * - error：播放错误
 *
 * 【真机不可靠事件】不参与状态判断：
 * - timeupdate / progress / loadedmetadata / canplay
 *
 * @changes v3.0.0
 *   - 实现 ExecutablePlaybackStrategy 可执行方法
 *   - handleWaiting：延迟 1s → probe → play → 3s 确认
 *   - handleError：IGNORE / RETRY / FATAL 三级
 *   - canRecoverFromSignal：play 信号直接恢复
 *   - executeAutoRetry：指数退避 2/4/8s，最多 3 次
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
  PlaybackSignalTypeValues,
  StreamFormatValues,
} from './types'
import {
  STALL_RECOVERY_WAIT_MS,
  STALL_CONFIRM_MS,
  MAX_AUTO_RETRY,
  RETRY_DELAYS_MS,
} from '../playerConstants'

// ============================================
// 信号判定常量
// ============================================

const WEAK_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: false,
  syncHealthMonitor: false,
}

const IGNORE_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: false,
  markStrong: false,
  syncHealthMonitor: false,
}

// ============================================
// 错误分级（参考 M3u8PlayerDemo.classifyError）
// ============================================

/**
 * m3u8 错误分级：根据 error 事件的 code/msg 判断错误类型
 * - ignore: HLS 正常缓冲波动，不需处理
 * - retry: 网络/未知错误，可重试
 * - fatal: 格式/解码错误，不可恢复
 */
function classifyM3u8Error(error: { code?: string | number; message?: string; errMsg?: string }): 'ignore' | 'retry' | 'fatal' {
  const code = error.code
  const msg = String(error.message || error.errMsg || '').toLowerCase()

  // 忽略：HLS 正常缓冲波动（参考 Demo）
  if (
    msg.includes('bufferstallederror')
    || msg.includes('bufferappenderror')
    || msg.includes('bufferfullerror')
    || msg.includes('levelloadtimeout')
    || msg.includes('fragloadtimeout')
    || msg.includes('levelloaderror')
    || msg.includes('manifestloaderror')
    || msg.includes('fragloaderror')
    || msg.includes('bufferseekoverhole')
    || msg.includes('buffernudgeonstall')
  ) {
    return 'ignore'
  }

  // 不可恢复：格式/解码/源不支持
  if (
    code === 3 || code === 4 || code === '3' || code === '4'
    || msg.includes('decode') || msg.includes('format')
    || msg.includes('src_not_supported') || msg.includes('not_supported')
  ) {
    return 'fatal'
  }

  // 可重试：网络/未知错误
  return 'retry'
}

// ============================================
// 策略对象
// ============================================

export const MpLiveM3u8PlaybackStrategy: ExecutablePlaybackStrategy = {
  // ---------- 基础属性（保留兼容） ----------
  kind: PlaybackStrategyKindValues.MP_LIVE_M3U8,
  label: '小程序直播 m3u8',
  isLiveLike: true,
  streamFormat: StreamFormatValues.M3U8,
  preferReloadRetry: true,
  supportsPendingPolling: false,
  shouldClearWeakSignalsBeforeRetry: true,
  usesTimeupdateAsPrimaryEvidence: false,
  usesProgressAsLiveActiveSignal: false,
  usesWaitingAsCoreRiskSignal: true,

  // ---------- 旧接口（保留兼容） ----------
  resolveAutoRecoveryAction() {
    return PlaybackRecoveryActionValues.RELOAD
  },
  resolveManualRefreshAction() {
    return PlaybackRecoveryActionValues.RELOAD
  },
  resolveHealthErrorStrategy(context) {
    return context.errorStrategy
  },
  getSignalDecision(signal) {
    switch (signal) {
      case PlaybackSignalTypeValues.PLAY:
        return WEAK_SIGNAL_DECISION
      default:
        return IGNORE_SIGNAL_DECISION
    }
  },
  shouldAcceptProgressAsPlayableSignal(): boolean {
    return false
  },
  shouldSyncHealthMonitorFromProgress(): boolean {
    return false
  },
  shouldTreatProgressAsActiveSignal(): boolean {
    return false
  },
  shouldTreatCurrentTimeAdvanceAsVideoProgress(): boolean {
    return false
  },
  shouldEnterPendingPollingOnInitFailure(): boolean {
    return false
  },

  // ---------- v3.0.0 可执行方法 ----------

  /**
   * 处理 waiting 事件
   *
   * 参考 Demo 的 startStallCheck：
   * 1. 先等 1s 观察是否自动恢复
   * 2. 未恢复则 probe 探测
   * 3. probe 失败 → retrying
   * 4. probe 成功 → play() → 等待 3s 确认
   */
  async handleWaiting(ctx: StrategyContext): Promise<WaitingResult> {
    // 短观察窗：等 1s 观察是否自动恢复
    await new Promise(resolve => setTimeout(resolve, STALL_RECOVERY_WAIT_MS))

    // 如果状态已恢复到 playing（被 play 信号恢复），跳过
    if (ctx.playState === 'playing') {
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
      // play 失败不影响，等确认窗口判断
    }

    return {
      nextState: 'buffering',
      shouldObserve: true,
      reason: 'probe 成功，等待恢复确认',
    }
  },

  /**
   * 处理 error 事件
   *
   * 参考 Demo 的 classifyError + onVideoError：
   * - ignore: 不处理
   * - fatal: 直接 failed
   * - retry: 进入 retrying
   */
  handleError(ctx, error): StrategyErrorResult {
    const level = classifyM3u8Error(error)

    if (level === 'ignore') {
      return {
        level: 'ignore',
        nextState: ctx.playState as 'playing',
        reason: 'HLS 缓冲波动，忽略',
      }
    }

    if (level === 'fatal') {
      return {
        level: 'fatal',
        nextState: 'failed',
        userMessage: `媒体错误 (${error.code ?? 'unknown'})，请手动重试`,
        reason: `不可恢复: ${error.message || error.errMsg}`,
      }
    }

    // retry
    return {
      level: 'retry',
      nextState: 'retrying',
      reason: `播放错误 (${error.code ?? 'unknown'})`,
    }
  },

  /**
   * m3u8 策略：play 信号是黄金恢复信号
   * 只要有 play 信号，就可以从 buffering/retrying 恢复到 playing
   */
  canRecoverFromSignal(signal, _extra): boolean {
    return signal === PlaybackSignalTypeValues.PLAY
  },

  /**
   * 自动重试：指数退避 2/4/8s
   * 超过最大次数则返回 retried=false（由上层设为 failed）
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
    console.log(`[m3u8Strategy] 自动重试 (${attempt + 1}/${ctx.maxRetry})，${delayMs / 1000}s 后执行`)

    // 先停止当前播放器
    ctx.stopVideo()

    // 等待退避延迟
    await new Promise(resolve => setTimeout(resolve, delayMs))

    // probe 前置检查
    const probeResult = await ctx.probeSource(ctx.src)
    if (!probeResult.ok) {
      return {
        retried: false,
        method: 'none',
        attempt,
        delayMs,
        reason: `probe 失败: ${probeResult.message}`,
      }
    }

    // probe 通过，reload（加时间戳防缓存）
    const sep = ctx.src.includes('?') ? '&' : '?'
    const newSrc = ctx.src + sep + '_t=' + Date.now()
    await ctx.reloadVideo(newSrc)

    return {
      retried: true,
      method: 'reload',
      attempt: attempt + 1,
      delayMs,
      reason: `reload 重试 (${attempt + 1}/${ctx.maxRetry})`,
    }
  },

  /**
   * 手动重试：重置计数，直接 reload
   */
  async executeManualRetry(ctx: StrategyContext): Promise<AutoRetryResult> {
    ctx.stopVideo()

    const sep = ctx.src.includes('?') ? '&' : '?'
    const newSrc = ctx.src + sep + '_t=' + Date.now()
    await ctx.reloadVideo(newSrc)

    return {
      retried: true,
      method: 'reload',
      attempt: 0,
      delayMs: 0,
      reason: '手动重试',
    }
  },
}
