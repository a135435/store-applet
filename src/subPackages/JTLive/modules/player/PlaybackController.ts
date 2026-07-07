/**
 * @module modules/player/PlaybackController
 * @description 统一播放状态编排器（v4.0.0）
 * @date 2026-05-24
 *
 * 替代 PlayerHealthMonitor + M3u8LiveRuntimeState + M3u8ActiveProbeRecovery + PlaybackResumeChecker。
 *
 * 设计原则：
 * - 所有状态写回 store.playState，不维护独立状态
 * - 策略模式决定 m3u8/FLV/mp4 行为差异
 * - 简洁状态机：idle → loading → playing ⇄ buffering → retrying → error
 * - canResume() 合并 PlaybackResumeChecker 的核心检查逻辑
 *
 * 实际职责范围（v4.0.0）：
 * - onPlaySignal：播放信号恢复（play/timeupdate/canplay）
 * - onWaiting：卡顿检测 → 策略恢复 → 确认定时器 → 自动重试
 * - canResume：业务恢复检查（观看计时、奖励倒计时）
 * - 错误/ended/pause/手动重试由页面层 useLiveRoomPage 直接编排，不经过本 Controller
 */

import type { PlaybackStrategy, StrategyContext } from './strategies/types'
import { usePlayerStore } from './store'
import { PlayerStatus } from './types'
import { probeSource } from './services/sourceProbe'
import {
  MAX_AUTO_RETRY,
  STALL_CONFIRM_MS,
  FLV_LOADING_CONFIRM_MS,
  MP4_TIMEUPDATE_STREAK_WINDOW_MS,
} from './playerConstants'
import { PlaybackStrategyKindValues } from './strategies/types'
import { globalTimerRegistry, TimerNamespace, type TimerId } from '../../core/utils/timers/registry'
import { reportPlayerFatal, reportPlayerStall } from './liveMonitor'

// ============================================
// 回调接口
// ============================================

export interface PlaybackControllerCallbacks {
  onShowErrorOverlay: (message: string) => void
  onHideErrorOverlay: () => void
  onShowRecovery: () => void
  onHideRecovery: () => void
  onPlayVideo: () => Promise<void>
  onReloadVideo: (src: string) => Promise<void>
  onStopVideo: () => void
  onPlaybackRecovered: () => void
  onPlaybackFailed: (message: string) => void
  /** 返回经过 FLV→M3U8 归一化后的实际播放地址 */
  resolvePlaybackUrl?: () => string
}

// ============================================
// 恢复检查结果
// ============================================

export interface ResumeCheckResult {
  canResume: boolean
  reason: string
}

// ============================================
// PlaybackController
// ============================================

export class PlaybackController {
  private strategy: PlaybackStrategy
  private callbacks: PlaybackControllerCallbacks
  private sessionId = 0
  private isDestroyed = false
  private recoveryConfirmTimerId: TimerId | null = null
  private activeRetryStartedAt = 0

  // mp4 timeupdate 连续计数
  private timeupdateStreak = 0
  private lastTimeupdateAt = 0

  // 卡顿计数（每次 waiting 递增，恢复时清零）
  private stallCount = 0

  // waiting 去抖：短时间内连续 waiting 不重复触发恢复编排
  private lastWaitingAt = 0
  private static readonly WAITING_DEBOUNCE_MS = 2000

  // 错误覆盖层可见性
  private _errorOverlayVisible = false

  constructor(strategy: PlaybackStrategy, callbacks: PlaybackControllerCallbacks) {
    this.strategy = strategy
    this.callbacks = callbacks
  }

  // ============================================
  // 事件入口
  // ============================================

  /** 播放信号：play / timeupdate / canplay / loadedmetadata */
  onPlaySignal(signal: 'play' | 'timeupdate' | 'canplay' | 'loadedmetadata'): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()

    // 直接判定（m3u8/FLV: play 即恢复）
    if (this.strategy.canRecoverFromSignal(signal)) {
      this.recoverToPlaying(`signal:${signal}`)
      return
    }

    // mp4 timeupdate 连续信号判定
    if (signal === 'timeupdate') {
      const now = Date.now()
      this.timeupdateStreak = now - this.lastTimeupdateAt <= MP4_TIMEUPDATE_STREAK_WINDOW_MS
        ? this.timeupdateStreak + 1
        : 1
      this.lastTimeupdateAt = now

      if (this.strategy.canRecoverFromSignal(signal, { streak: this.timeupdateStreak })) {
        this.recoverToPlaying(`timeupdate-streak:${this.timeupdateStreak}`)
      }
    }
  }

  /** waiting 事件 */
  onWaiting(): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()

    // 允许 PLAYING 和 BUFFERING 两种状态：
    // 页面层 useLiveRoomUI.handleWaiting() 会先将状态设为 BUFFERING，
    // 然后才调用本方法。若仅允许 PLAYING，恢复逻辑永远不会执行。
    if (store.playState !== PlayerStatus.PLAYING && store.playState !== PlayerStatus.BUFFERING) return

    // 去抖：m3u8 分片加载期间 waiting 频繁触发，短时间内不重复执行恢复编排
    const now = Date.now()
    if (now - this.lastWaitingAt < PlaybackController.WAITING_DEBOUNCE_MS) return
    this.lastWaitingAt = now

    const sid = ++this.sessionId
    this.stallCount++
    store.transitionTo(PlayerStatus.BUFFERING, 'waiting')

    try {
      reportPlayerStall({
        stallCount: this.stallCount,
        playState: store.playState,
        playerKind: store.playerType,
        streamFormat: this.strategy.streamFormat,
        strategyKind: this.strategy.kind,
        retryCount: store.retryCount,
        maxRetry: MAX_AUTO_RETRY,
      })
    }
    catch (_e) { /* 上报失败不影响主流程 */ }

    // 根据策略类型选择恢复确认超时
    const confirmTimeout = this.strategy.kind === PlaybackStrategyKindValues.MP_LIVE_FLV
      ? FLV_LOADING_CONFIRM_MS
      : STALL_CONFIRM_MS

    this.strategy.handleWaiting(this.createContext()).then((result) => {
      if (sid !== this.sessionId || this.isDestroyed) return

      if (result.nextState === 'playing') {
        this.recoverToPlaying(`auto-recovered:${result.reason}`)
      } else if (result.nextState === 'retrying') {
        this.startAutoRetry(result.reason)
      } else if (result.shouldObserve) {
        this.scheduleRecoveryConfirm(confirmTimeout)
      }
    }).catch((err) => {
      console.error('[PlaybackController] handleWaiting error:', err)
    })
  }

  // ============================================
  // 自动重试
  // ============================================

  private startAutoRetry(reason: string): void {
    const store = usePlayerStore()
    ++this.sessionId
    this.clearRecoveryConfirmTimer()
    if (store.playState !== PlayerStatus.RETRYING) {
      this.activeRetryStartedAt = Date.now()
    }

    console.warn('[PlaybackController] start auto retry:', {
      reason,
      retryCount: store.retryCount,
      maxRetry: MAX_AUTO_RETRY,
      strategy: this.strategy.kind,
      playState: store.playState,
    })

    store.transitionTo(PlayerStatus.RETRYING, reason)
    this.callbacks.onShowRecovery()

    this.runRetryLoop()
  }

  /** 执行自动重试循环（递增计数 + 调用策略 + 处理结果） */
  private runRetryLoop(): void {
    const store = usePlayerStore()
    const sid = this.sessionId

    if (store.retryCount >= MAX_AUTO_RETRY) {
      this.enterFatal(`自动重试已达上限 (${MAX_AUTO_RETRY})`)
      return
    }

    store.incrementRetryCount()
    const attempt = store.retryCount

    console.warn('[PlaybackController] execute auto retry:', {
      attempt,
      maxRetry: MAX_AUTO_RETRY,
      strategy: this.strategy.kind,
      playState: store.playState,
    })

    this.strategy.executeAutoRetry(this.createContext()).then((result) => {
      if (sid !== this.sessionId || this.isDestroyed) return

      console.warn('[PlaybackController] auto retry result:', result)

      if (!result.retried) {
        if (result.retryable && store.retryCount < MAX_AUTO_RETRY) {
          this.continueAutoRetry(result.reason)
          return
        }
        this.enterFatal(`重试耗尽: ${result.reason}`)
        return
      }

      const confirmTimeout = this.strategy.kind === PlaybackStrategyKindValues.MP_LIVE_FLV
        ? FLV_LOADING_CONFIRM_MS
        : STALL_CONFIRM_MS
      this.scheduleRecoveryConfirm(confirmTimeout)
    }).catch((err) => {
      console.error('[PlaybackController] executeAutoRetry error:', err)
      if (sid !== this.sessionId || this.isDestroyed) return
      if (store.retryCount < MAX_AUTO_RETRY) {
        this.continueAutoRetry(`重试异常: ${err}`)
        return
      }
      this.enterFatal(`重试异常: ${err}`)
    })
  }

  private continueAutoRetry(reason: string): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()
    if (store.retryCount >= MAX_AUTO_RETRY) {
      this.enterFatal(`自动重试已耗尽: ${reason}`)
      return
    }

    if (store.playState !== PlayerStatus.RETRYING) {
      this.activeRetryStartedAt = Date.now()
      store.transitionTo(PlayerStatus.RETRYING, reason)
      this.callbacks.onShowRecovery()
    }

    console.warn('[PlaybackController] continue auto retry:', {
      reason,
      nextAttempt: store.retryCount + 1,
      maxRetry: MAX_AUTO_RETRY,
      strategy: this.strategy.kind,
      playState: store.playState,
    })

    this.runRetryLoop()
  }

  // ============================================
  // 恢复确认定时器
  // ============================================

  /**
   * m3u8 probe 后等待 play 信号 / FLV 2007 后等待 2004/2008
   * 超时未恢复则判定卡死，进入重试
   */
  private scheduleRecoveryConfirm(timeoutMs: number): void {
    this.clearRecoveryConfirmTimer()
    const sid = this.sessionId
    const store = usePlayerStore()

    this.recoveryConfirmTimerId = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        this.recoveryConfirmTimerId = null
        if (sid !== this.sessionId || this.isDestroyed) return
        if (store.playState !== PlayerStatus.PLAYING) {
          console.warn('[PlaybackController] recovery confirm timeout:', {
            timeoutMs,
            playState: store.playState,
            retryCount: store.retryCount,
            maxRetry: MAX_AUTO_RETRY,
          })
          if (store.retryCount >= MAX_AUTO_RETRY) {
            this.enterFatal('恢复确认超时，自动重试已耗尽')
            return
          }
          this.continueAutoRetry('恢复确认超时，播放器无响应')
        } else {
          this.recoverToPlaying('recovery-confirmed-playing')
        }
      },
      timeoutMs,
    )
  }

  private clearRecoveryConfirmTimer(): void {
    if (this.recoveryConfirmTimerId !== null) {
      globalTimerRegistry.clearTimeout(this.recoveryConfirmTimerId)
      this.recoveryConfirmTimerId = null
    }
  }

  // ============================================
  // 恢复检查（合并 PlaybackResumeChecker 核心逻辑）
  // ============================================

  /**
   * 检查当前是否可以恢复业务计时（观看时长、红包倒计时等）
   *
   * 替代 PlaybackResumeChecker.check() 的核心判定：
   * 1. error/retrying → 不可恢复
   * 2. playing/buffering → 可恢复
   * 3. loading → page-show 场景可恢复，其他不可
   */
  canResume(scene: string): ResumeCheckResult {
    const store = usePlayerStore()
    const state = store.playState

    if (state === PlayerStatus.ERROR) {
      return { canResume: false, reason: 'player-error' }
    }
    if (state === PlayerStatus.RETRYING) {
      return { canResume: false, reason: 'player-retrying' }
    }
    if (state === PlayerStatus.PLAYING) {
      return { canResume: true, reason: 'ok' }
    }
    if (state === PlayerStatus.BUFFERING) {
      if (this.strategy.kind === PlaybackStrategyKindValues.MP_LIVE_FLV) {
        return { canResume: false, reason: 'flv-buffering-awaiting-recovery-signal' }
      }
      return { canResume: true, reason: 'ok' }
    }
    if (state === PlayerStatus.LOADING) {
      // page-show / force-activation 允许在 loading 状态恢复
      if (scene === 'page-show' || scene === 'force-activation') {
        return { canResume: true, reason: 'loading-allowed' }
      }
      return { canResume: false, reason: 'player-loading' }
    }

    return { canResume: false, reason: `unknown-state:${state}` }
  }

  // ============================================
  // 页面层错误入口（替代 healthMonitor.onError）
  // ============================================

  /** 进入重试状态并启动自动重试循环 */
  enterRetry(reason: string): void {
    if (this.isDestroyed) return
    ++this.sessionId
    this.clearRecoveryConfirmTimer()
    const store = usePlayerStore()
    store.transitionTo(PlayerStatus.RETRYING, reason)
    this.activeRetryStartedAt = Date.now()
    this._errorOverlayVisible = false
    this.callbacks.onHideErrorOverlay()
    this.callbacks.onShowRecovery()

    this.runRetryLoop()
  }

  /** 进入致命错误状态（递增 sessionId 防竞态） */
  enterFatal(reason: string, message?: string): void {
    if (this.isDestroyed) return
    ++this.sessionId
    this.clearRecoveryConfirmTimer()
    const store = usePlayerStore()
    store.transitionTo(PlayerStatus.ERROR, reason)
    this.activeRetryStartedAt = 0
    this._errorOverlayVisible = true
    const msg = message || '播放失败，请点击重试'
    this.callbacks.onShowErrorOverlay(msg)
    this.callbacks.onPlaybackFailed(msg)

    try {
      reportPlayerFatal(reason, { attempt: store.retryCount, maxAttempts: MAX_AUTO_RETRY })
    }
    catch (_e) { /* 上报失败不影响主流程 */ }
  }

  /** 通知恢复成功（替代 healthMonitor.onSessionConfirmed） */
  confirmRecovery(): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()
    if (store.playState !== PlayerStatus.PLAYING) {
      store.transitionTo(PlayerStatus.PLAYING, 'confirmed-recovery')
    }
    this.reset()
  }

  // ============================================
  // 状态查询
  // ============================================

  get isRetrying(): boolean {
    return usePlayerStore().playState === PlayerStatus.RETRYING
  }

  get isFailed(): boolean {
    return usePlayerStore().playState === PlayerStatus.ERROR
  }

  get isPlaybackNormal(): boolean {
    const state = usePlayerStore().playState
    return state === PlayerStatus.PLAYING || state === PlayerStatus.BUFFERING
  }

  /** 错误覆盖层是否可见（替代 healthMonitor.isErrorOverlayVisible） */
  get errorOverlayVisible(): boolean {
    return this._errorOverlayVisible
  }

  /** 获取静默重试快照（向后兼容事件发射） */
  getSilentRetrySnapshot() {
    const store = usePlayerStore()
    return {
      phase: store.playState === PlayerStatus.RETRYING ? 'recovering' as const
        : store.playState === PlayerStatus.ERROR ? 'fatal' as const
        : 'recovering' as const,
      attempt: store.retryCount,
      maxAttempts: MAX_AUTO_RETRY,
      startedAt: this.activeRetryStartedAt || store.lastStateTransitionAt,
      elapsedMs: Date.now() - (this.activeRetryStartedAt || store.lastStateTransitionAt),
    }
  }

  // ============================================
  // 内部方法
  // ============================================

  private recoverToPlaying(reason: string): void {
    const store = usePlayerStore()
    const shouldFinalizeRecovery =
      store.retryCount > 0 ||
      this._errorOverlayVisible ||
      this.recoveryConfirmTimerId !== null ||
      store.playState !== PlayerStatus.PLAYING

    if (!shouldFinalizeRecovery) return

    console.log('[PlaybackController] recovered to playing:', {
      reason,
      retryCount: store.retryCount,
      strategy: this.strategy.kind,
      playState: store.playState,
    })

    if (store.playState !== PlayerStatus.PLAYING) {
      store.transitionTo(PlayerStatus.PLAYING, reason)
    }

    store.resetRetryCount()
    this.clearRecoveryConfirmTimer()
    this._errorOverlayVisible = false
    this.callbacks.onHideRecovery()
    this.callbacks.onHideErrorOverlay()
    this.callbacks.onPlaybackRecovered()
    this.stallCount = 0
    this.activeRetryStartedAt = 0
  }

  private createContext(): StrategyContext {
    const store = usePlayerStore()
    return {
      src: this.callbacks.resolvePlaybackUrl?.() || store.playbackUrl,
      playState: store.playState,
      getPlayState: () => usePlayerStore().playState,
      retryCount: store.retryCount,
      maxRetry: MAX_AUTO_RETRY,
      probeSource: (url: string) => probeSource({ url }),
      playVideo: () => this.callbacks.onPlayVideo(),
      reloadVideo: (src: string) => this.callbacks.onReloadVideo(src),
      stopVideo: () => this.callbacks.onStopVideo(),
    }
  }

  // ============================================
  // 生命周期
  // ============================================

  reset(): void {
    ++this.sessionId
    this.clearRecoveryConfirmTimer()
    this.timeupdateStreak = 0
    this.lastTimeupdateAt = 0
    this.stallCount = 0
    this.lastWaitingAt = 0
    this._errorOverlayVisible = false
    this.activeRetryStartedAt = 0
    usePlayerStore().resetRetryCount()
    this.callbacks.onHideRecovery()
    this.callbacks.onHideErrorOverlay()
  }

  /** 更换策略（切换播放源时） */
  setStrategy(strategy: PlaybackStrategy): void {
    this.strategy = strategy
    ++this.sessionId
    this.clearRecoveryConfirmTimer()
    this.timeupdateStreak = 0
    this.lastTimeupdateAt = 0
    this.lastWaitingAt = 0
    this._errorOverlayVisible = false
    this.activeRetryStartedAt = 0
  }

  destroy(): void {
    this.isDestroyed = true
    ++this.sessionId
    this.clearRecoveryConfirmTimer()
    this.timeupdateStreak = 0
    this.lastTimeupdateAt = 0
    this.stallCount = 0
    this.lastWaitingAt = 0
    this._errorOverlayVisible = false
  }
}
