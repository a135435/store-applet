/**
 * @module modules/player/PlaybackController
 * @description 统一播放状态编排器（v3.0.0）
 * @author JTLive Team
 * @date 2026-04-27
 * @version 3.0.0
 *
 * @description
 * 替代 PlayerHealthMonitor + M3u8LiveRuntimeState + M3u8ActiveProbeRecovery + PlaybackResumeChecker。
 *
 * 核心设计：
 * - 不维护独立状态，所有状态写回 store.playState
 * - 策略模式决定行为差异（m3u8 vs mp4）
 * - sourceProbe 作为恢复前验证
 * - 参考 M3u8PlayerDemo 的简洁状态机：idle → loading → playing ⇄ buffering → retrying → failed
 *
 * 状态机驱动规则：
 * - play 信号 → playing（m3u8 黄金信号）
 * - waiting/pause 信号 → 策略 handleWaiting 决定
 * - error → 策略 handleError 决定
 * - 重试耗尽 → failed
 * - 手动重试 → loading
 */

import type { ExecutablePlaybackStrategy, StrategyContext } from './strategies/types'
import type { PlayerError } from './types'
import { usePlayerStore } from './store'
import { PlayerStatus } from './types'
import { probeSource } from './services/sourceProbe'
import {
  MAX_AUTO_RETRY,
  STALL_CONFIRM_MS,
} from './playerConstants'
import { globalTimerRegistry, TimerNamespace } from '../../core/utils/timers/registry'

// ============================================
// 回调接口
// ============================================

export interface PlaybackControllerCallbacks {
  /** 显示致命错误弹层 */
  onShowErrorOverlay: (message: string) => void
  /** 隐藏致命错误弹层 */
  onHideErrorOverlay: () => void
  /** 显示恢复中提示 */
  onShowRecovery: () => void
  /** 隐藏恢复中提示 */
  onHideRecovery: () => void
  /** 执行 play() */
  onPlayVideo: () => Promise<void>
  /** 重建播放器（reload src） */
  onReloadVideo: (src: string) => Promise<void>
  /** 停止播放器 */
  onStopVideo: () => void
  /** 播放恢复到正常时通知业务层 */
  onPlaybackRecovered: () => void
  /** 播放失败时通知业务层 */
  onPlaybackFailed: (message: string) => void
}

// ============================================
// PlaybackController 类
// ============================================

export class PlaybackController {
  private strategy: ExecutablePlaybackStrategy
  private callbacks: PlaybackControllerCallbacks
  /** 会话 ID，用于废弃过期异步回调 */
  private sessionId = 0
  private isDestroyed = false
  /** timeupdate 连续计数（mp4 用） */
  private timeupdateStreak = 0
  private lastTimeupdateAt = 0

  constructor(
    strategy: ExecutablePlaybackStrategy,
    callbacks: PlaybackControllerCallbacks,
  ) {
    this.strategy = strategy
    this.callbacks = callbacks
  }

  // ============================================
  // 公共 API：事件入口
  // ============================================

  /**
   * 播放信号入口
   *
   * 处理 play/timeupdate/canplay/loadedmetadata 信号。
   * 策略决定哪些信号可以恢复播放。
   */
  onPlaySignal(signal: 'play' | 'timeupdate' | 'canplay' | 'loadedmetadata'): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()

    // m3u8 策略：play 信号是黄金恢复信号
    if (this.strategy.canRecoverFromSignal(signal)) {
      if (store.playState !== PlayerStatus.PLAYING) {
        store.transitionTo(PlayerStatus.PLAYING, `signal:${signal}`)
        store.resetRetryCount()
        this.callbacks.onHideRecovery()
        this.callbacks.onHideErrorOverlay()
        this.callbacks.onPlaybackRecovered()
      }
      return
    }

    // mp4 策略：timeupdate 连续信号恢复
    if (signal === 'timeupdate') {
      const now = Date.now()
      this.timeupdateStreak = now - this.lastTimeupdateAt <= 1500
        ? this.timeupdateStreak + 1
        : 1
      this.lastTimeupdateAt = now

      if (this.strategy.canRecoverFromSignal(signal, { streak: this.timeupdateStreak })) {
        if (store.playState !== PlayerStatus.PLAYING) {
          store.transitionTo(PlayerStatus.PLAYING, `timeupdate-streak:${this.timeupdateStreak}`)
          store.resetRetryCount()
          this.callbacks.onHideRecovery()
          this.callbacks.onHideErrorOverlay()
          this.callbacks.onPlaybackRecovered()
        }
      }
    }
  }

  /**
   * waiting 事件入口
   *
   * m3u8：延迟 1s → probe → play → 确认
   * mp4：直接 buffering
   */
  onWaiting(): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()

    // playing 状态下才响应 waiting
    if (store.playState !== PlayerStatus.PLAYING) return

    const sid = ++this.sessionId
    const ctx = this.createContext()

    // 先标记 buffering
    store.transitionTo(PlayerStatus.BUFFERING, 'waiting')

    // 策略处理
    this.strategy.handleWaiting(ctx).then((result) => {
      if (sid !== this.sessionId || this.isDestroyed) return

      if (result.nextState === 'playing') {
        // 自动恢复
        store.transitionTo(PlayerStatus.PLAYING, 'auto-recovered')
        this.callbacks.onHideRecovery()
      } else if (result.nextState === 'retrying') {
        // 需要重试
        this.startAutoRetry(result.reason)
      } else if (result.shouldObserve) {
        // 等待恢复确认（m3u8 probe 后等待 play 信号）
        this.scheduleRecoveryConfirm()
      }
    }).catch((err) => {
      console.error('[PlaybackController] handleWaiting error:', err)
    })
  }

  /**
   * pause 事件入口（非用户主动暂停时）
   *
   * m3u8 真直播下，意外 pause 视为 buffering
   */
  onPause(isUserInitiated: boolean): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()

    if (isUserInitiated) return
    if (store.playState === PlayerStatus.PLAYING) {
      store.transitionTo(PlayerStatus.BUFFERING, 'unexpected-pause')
    }
  }

  /**
   * ended 事件入口
   *
   * 直播流 ended = 推流断开，进入重试
   */
  onEnded(): void {
    if (this.isDestroyed) return
    this.startAutoRetry('推流已断开')
  }

  /**
   * error 事件入口
   */
  onError(error: PlayerError): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()
    const ctx = this.createContext()

    const result = this.strategy.handleError(ctx, error)

    console.log(`[PlaybackController] error classified: ${result.level}, next: ${result.nextState}, reason: ${result.reason}`)

    if (result.level === 'ignore') {
      // 忽略，不改变状态
      return
    }

    if (result.level === 'fatal') {
      store.transitionTo(PlayerStatus.ERROR, result.reason)
      store.setError(error)
      this.callbacks.onShowErrorOverlay(result.userMessage || '播放失败')
      this.callbacks.onPlaybackFailed(result.userMessage || '播放失败')
      return
    }

    // retry
    this.startAutoRetry(result.reason)
  }

  // ============================================
  // 自动重试
  // ============================================

  /**
   * 启动自动重试流程
   */
  private startAutoRetry(reason: string): void {
    const store = usePlayerStore()
    const sid = ++this.sessionId

    store.transitionTo(PlayerStatus.RETRYING, reason)
    store.incrementRetryCount()
    this.callbacks.onShowRecovery()

    const ctx = this.createContext()

    this.strategy.executeAutoRetry(ctx).then((result) => {
      if (sid !== this.sessionId || this.isDestroyed) return

      if (!result.retried) {
        // 重试耗尽
        store.transitionTo(PlayerStatus.ERROR, `重试耗尽: ${result.reason}`)
        this.callbacks.onShowErrorOverlay('播放失败，请点击重试')
        this.callbacks.onPlaybackFailed('播放失败，请点击重试')
        return
      }

      console.log(`[PlaybackController] 重试已执行: ${result.reason}`)
      // 等待 play 信号恢复（onPlaySignal 会处理）
    }).catch((err) => {
      console.error('[PlaybackController] executeAutoRetry error:', err)
      if (sid === this.sessionId) {
        store.transitionTo(PlayerStatus.ERROR, `重试异常: ${err}`)
        this.callbacks.onPlaybackFailed('播放失败')
      }
    })
  }

  /**
   * 手动重试（用户点击重试按钮）
   */
  manualRetry(): void {
    if (this.isDestroyed) return
    const store = usePlayerStore()

    ++this.sessionId
    store.resetRetryCount()
    this.callbacks.onHideErrorOverlay()
    store.transitionTo(PlayerStatus.LOADING, 'manual-retry')

    const ctx = this.createContext()

    this.strategy.executeManualRetry(ctx).then((result) => {
      if (this.isDestroyed) return
      console.log(`[PlaybackController] 手动重试: ${result.reason}`)
      // 等待 play 信号
    }).catch((err) => {
      console.error('[PlaybackController] manualRetry error:', err)
    })
  }

  // ============================================
  // 恢复确认定时器
  // ============================================

  /**
   * m3u8 probe 成功后 play，等待 play 信号确认恢复
   * 如果超时未收到 play 信号，判定卡死，进入重试
   */
  private scheduleRecoveryConfirm(): void {
    const sid = this.sessionId
    const store = usePlayerStore()

    globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        if (sid !== this.sessionId || this.isDestroyed) return
        if (store.playState !== PlayerStatus.PLAYING) {
          console.warn('[PlaybackController] 恢复确认超时，播放器卡死')
          this.startAutoRetry('播放器无响应')
        }
      },
      STALL_CONFIRM_MS,
    )
  }

  // ============================================
  // 状态查询
  // ============================================

  /** 当前是否正在重试 */
  get isRetrying(): boolean {
    const store = usePlayerStore()
    return store.playState === PlayerStatus.RETRYING
  }

  /** 当前是否已失败 */
  get isFailed(): boolean {
    const store = usePlayerStore()
    return store.playState === PlayerStatus.ERROR
  }

  /** 当前是否正常播放（playing / buffering） */
  get isPlaybackNormal(): boolean {
    const store = usePlayerStore()
    return store.playState === PlayerStatus.PLAYING
      || store.playState === PlayerStatus.BUFFERING
  }

  /** 获取重试快照（向后兼容） */
  getSilentRetrySnapshot() {
    const store = usePlayerStore()
    return {
      phase: store.playState === PlayerStatus.RETRYING ? 'recovering' as const
        : store.playState === PlayerStatus.ERROR ? 'fatal' as const
        : 'recovering' as const,
      attempt: store.retryCount,
      maxAttempts: MAX_AUTO_RETRY,
      startedAt: store.lastStateTransitionAt,
      elapsedMs: Date.now() - store.lastStateTransitionAt,
    }
  }

  // ============================================
  // 工具方法
  // ============================================

  private createContext(): StrategyContext {
    const store = usePlayerStore()
    return {
      src: store.playbackUrl,
      playState: store.playState,
      retryCount: store.retryCount,
      maxRetry: MAX_AUTO_RETRY,
      isRealDevice: true,
      probeSource: (url: string) => probeSource({ url }),
      playVideo: () => this.callbacks.onPlayVideo(),
      reloadVideo: (src: string) => this.callbacks.onReloadVideo(src),
      stopVideo: () => this.callbacks.onStopVideo(),
    }
  }

  // ============================================
  // 生命周期
  // ============================================

  /** 重置所有状态 */
  reset(): void {
    ++this.sessionId
    this.timeupdateStreak = 0
    this.lastTimeupdateAt = 0
    const store = usePlayerStore()
    store.resetRetryCount()
    this.callbacks.onHideRecovery()
    this.callbacks.onHideErrorOverlay()
  }

  /** 销毁 */
  destroy(): void {
    this.isDestroyed = true
    ++this.sessionId
    this.timeupdateStreak = 0
    this.lastTimeupdateAt = 0
  }
}
