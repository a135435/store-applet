/**
 * @module modules/player/PlaybackDecisionEngine
 * @description 播放活跃性统一判定引擎（策略模式）
 * @date 2026-05-24
 *
 * 替代 useLiveRoomPage 中 7 个 isPlaybackActive/Confirmed/Stable 变体函数。
 * 每种播放策略（m3u8/FLV/mp4）拥有独立的判定逻辑，消除 if-else 散布。
 *
 * 职责：
 * - 策略驱动的活跃性/确认性/稳定性判定
 * - PlaybackGuard 场景策略派生
 *
 * 信号追踪已委托给 PlaybackSignalTracker（通过 SignalQueryProvider 注入），
 * 不再在本引擎内部维护时间戳，消除双写问题。
 */

import type { PlaybackStrategyKind } from './strategies/types'
import { PlaybackStrategyKindValues } from './strategies/types'
import type { PlayerStatus } from './types'
import { isPlaybackStateActive, isPlaybackStateConfirmed } from './types'
import { PlaybackGuardScene } from '../../types/resume'
import { LIVE_STABLE_RECOVERY_MS } from '../../constants/timing'

// ============================================
// 信号查询接口（由 PlaybackSignalTracker 实现）
// ============================================

export interface SignalQueryProvider {
  hasRecentPlaybackSignal(windowMs?: number): boolean
  hasRecentPlayableSignal(windowMs?: number): boolean
  hasRecentVideoProgress(windowMs?: number): boolean
  hasRecentProgressSignal(windowMs?: number): boolean
  getTimeSinceLatestPlaybackActivity(): number
}

// ============================================
// 导出类型
// ============================================

/** 播放证据快照 */
export interface PlaybackEvidence {
  windowMs: number
  isActive: boolean
  isConfirmed: boolean
  timeSinceLastActivity: number
  playState: PlayerStatus
  strategyKind: PlaybackStrategyKind
}

/** 播放守护判定结果 */
export interface PlaybackGuardResult {
  scene: PlaybackGuardScene
  windowMs: number
  isActive: boolean
  isConfirmed: boolean
  shouldResolveSession: boolean
  shouldSkipRetry: boolean
  shouldSuppressError: boolean
  shouldBlockOverlayShow: boolean
  shouldHideOverlay: boolean
  timeSinceLastActivity: number
  playState: PlayerStatus
  reason: string
}

// ============================================
// 策略接口
// ============================================

export interface DecisionStrategy {
  isActive(ctx: DecisionContext): boolean
  isConfirmed(ctx: DecisionContext): boolean
}

export interface DecisionContext {
  playState: PlayerStatus
  initialized: boolean
  hasConfirmedPlaybackOnce: boolean
  hasErrorOverlay: boolean
  interruptionCount: number
  elapsedSinceInterruption: number
  hasRecentPlayableSignal: boolean
  hasRecentVideoProgress: boolean
  hasRecentStrongSignal: boolean
  hasRecentProgressSignal: boolean
  windowMs: number
  /** 是否为恢复编排器/宽松判定 */
  forRecoveryGuard: boolean
  /** 真设备 m3u8 放宽窗口判定 */
  realDeviceM3u8Relaxed: boolean
}

// ============================================
// 策略实现
// ============================================

class LiveStreamDecisionStrategy implements DecisionStrategy {
  isActive(ctx: DecisionContext): boolean {
    const { playState, initialized, hasErrorOverlay, interruptionCount } = ctx
    const isError = playState === 'error'

    if (isError || !initialized || !isPlaybackStateActive(playState)) {
      return false
    }

    return ctx.hasRecentPlayableSignal
  }

  isConfirmed(ctx: DecisionContext): boolean {
    return this.isActive(ctx)
  }
}

class Mp4DecisionStrategy implements DecisionStrategy {
  isActive(ctx: DecisionContext): boolean {
    const { playState, initialized, hasConfirmedPlaybackOnce } = ctx

    // mp4 首播 paused 态（loadedmetadata 后 autoplay 未立即生效）
    const isPausedButInitialized =
      playState === 'paused' && initialized && !hasConfirmedPlaybackOnce

    if (isPausedButInitialized && ctx.hasRecentPlayableSignal) {
      return true
    }

    // mp4 首播 buffering 态（seek 到恢复位置时）
    const isBufferingButInitialized =
      playState === 'buffering' && initialized && !hasConfirmedPlaybackOnce

    if (isBufferingButInitialized) {
      return true
    }

    return ctx.hasRecentVideoProgress && isPlaybackStateActive(playState)
  }

  isConfirmed(ctx: DecisionContext): boolean {
    const { playState, hasConfirmedPlaybackOnce } = ctx

    // mp4 首播 paused 不满足"已确认"
    if (playState === 'paused' && !hasConfirmedPlaybackOnce) {
      return false
    }

    return this.isActive(ctx)
  }
}

// ============================================
// PlaybackDecisionEngine
// ============================================

export class PlaybackDecisionEngine {
  private strategy: DecisionStrategy
  private strategyKind: PlaybackStrategyKind
  private signalProvider: SignalQueryProvider

  constructor(strategyKind: PlaybackStrategyKind, signalProvider: SignalQueryProvider) {
    this.strategyKind = strategyKind
    this.strategy = this.createStrategy(strategyKind)
    this.signalProvider = signalProvider
  }

  // ============================================
  // 策略切换
  // ============================================

  setStrategy(kind: PlaybackStrategyKind): void {
    this.strategyKind = kind
    this.strategy = this.createStrategy(kind)
  }

  private createStrategy(kind: PlaybackStrategyKind): DecisionStrategy {
    switch (kind) {
      case PlaybackStrategyKindValues.MP_LIVE_M3U8:
      case PlaybackStrategyKindValues.MP_LIVE_FLV:
        return new LiveStreamDecisionStrategy()
      case PlaybackStrategyKindValues.MP_LIVE_REPLAY_MP4:
        return new Mp4DecisionStrategy()
      default:
        return new Mp4DecisionStrategy()
    }
  }

  // ============================================
  // 核心判定
  // ============================================

  isActive(
    deps: {
      playState: PlayerStatus
      initialized: boolean
      hasConfirmedPlaybackOnce: boolean
      hasErrorOverlay: boolean
      interruptionCount: number
      lastPlaybackInterruptionAt: number
      realDeviceM3u8Relaxed?: boolean
      relaxedWindowMs?: number
    },
    windowMs = 3000,
    forRecoveryGuard = false,
  ): boolean {
    const ctx = this.buildContext(deps, windowMs, forRecoveryGuard)

    if (forRecoveryGuard) {
      return this.isRecoveryGuardActive(ctx)
    }

    return this.strategy.isActive(ctx)
  }

  isConfirmed(
    deps: {
      playState: PlayerStatus
      initialized: boolean
      hasConfirmedPlaybackOnce: boolean
      hasErrorOverlay: boolean
      interruptionCount: number
      lastPlaybackInterruptionAt: number
      realDeviceM3u8Relaxed?: boolean
      relaxedWindowMs?: number
    },
    windowMs = 3000,
    forRecoveryGuard = false,
  ): boolean {
    const ctx = this.buildContext(deps, windowMs, forRecoveryGuard)

    if (forRecoveryGuard) {
      return this.isRecoveryGuardConfirmed(ctx)
    }

    return this.strategy.isConfirmed(ctx)
  }

  /**
   * 统一判定入口：根据 scene 派生决策结果
   */
  getDecision(
    scene: PlaybackGuardScene,
    deps: Parameters<typeof this.isActive>[0],
    windowMs = 3000,
  ): PlaybackGuardResult {
    const evidence = this.createEvidence(deps, windowMs)
    const result = this.createGuardBase(scene, evidence)
    return this.applyScenePolicy(result, evidence)
  }

  // ============================================
  // 内部方法
  // ============================================

  private buildContext(
    deps: {
      playState: PlayerStatus
      initialized: boolean
      hasConfirmedPlaybackOnce: boolean
      hasErrorOverlay: boolean
      interruptionCount: number
      lastPlaybackInterruptionAt: number
      realDeviceM3u8Relaxed?: boolean
      relaxedWindowMs?: number
    },
    windowMs: number,
    forRecoveryGuard: boolean,
  ): DecisionContext {
    const effectiveWindowMs = deps.relaxedWindowMs ?? windowMs

    return {
      playState: deps.playState,
      initialized: deps.initialized,
      hasConfirmedPlaybackOnce: deps.hasConfirmedPlaybackOnce,
      hasErrorOverlay: deps.hasErrorOverlay,
      interruptionCount: deps.interruptionCount,
      elapsedSinceInterruption:
        deps.lastPlaybackInterruptionAt > 0
          ? Math.max(Date.now() - deps.lastPlaybackInterruptionAt, 0)
          : Number.POSITIVE_INFINITY,
      hasRecentPlayableSignal: this.signalProvider.hasRecentPlayableSignal(effectiveWindowMs),
      hasRecentVideoProgress: this.signalProvider.hasRecentVideoProgress(effectiveWindowMs),
      hasRecentStrongSignal: this.signalProvider.hasRecentPlaybackSignal(effectiveWindowMs),
      hasRecentProgressSignal: this.signalProvider.hasRecentProgressSignal(effectiveWindowMs),
      windowMs: effectiveWindowMs,
      forRecoveryGuard,
      realDeviceM3u8Relaxed: deps.realDeviceM3u8Relaxed ?? false,
    }
  }

  /** 恢复编排器宽松活跃判定 */
  private isRecoveryGuardActive(ctx: DecisionContext): boolean {
    const stateActive = isPlaybackStateActive(ctx.playState)
    const signalActive = this.strategy.isActive(ctx)

    const base = stateActive && signalActive && !ctx.hasErrorOverlay && ctx.interruptionCount === 0

    if (ctx.elapsedSinceInterruption < Number.POSITIVE_INFINITY) {
      const stateConfirmed = isPlaybackStateConfirmed(ctx.playState)
      const stable = stateConfirmed && ctx.elapsedSinceInterruption >= LIVE_STABLE_RECOVERY_MS
      return base && stable
    }

    return base
  }

  /** 恢复编排器宽松确认判定 */
  private isRecoveryGuardConfirmed(ctx: DecisionContext): boolean {
    const stateConfirmed = isPlaybackStateConfirmed(ctx.playState)
    const signalConfirmed = this.strategy.isConfirmed(ctx)

    const base =
      stateConfirmed && signalConfirmed && !ctx.hasErrorOverlay && ctx.interruptionCount === 0

    if (ctx.elapsedSinceInterruption < Number.POSITIVE_INFINITY) {
      const stable = stateConfirmed && ctx.elapsedSinceInterruption >= LIVE_STABLE_RECOVERY_MS
      return base && stable
    }

    return base
  }

  private createEvidence(
    deps: Parameters<typeof this.isActive>[0],
    windowMs: number,
  ): PlaybackEvidence {
    return {
      windowMs,
      isActive: this.isActive(deps, windowMs),
      isConfirmed: this.isConfirmed(deps, windowMs),
      timeSinceLastActivity: this.signalProvider.getTimeSinceLatestPlaybackActivity(),
      playState: deps.playState,
      strategyKind: this.strategyKind,
    }
  }

  private createGuardBase(
    scene: PlaybackGuardScene,
    evidence: PlaybackEvidence,
  ): PlaybackGuardResult {
    return {
      scene,
      windowMs: evidence.windowMs,
      isActive: evidence.isActive,
      isConfirmed: evidence.isConfirmed,
      shouldResolveSession: false,
      shouldSkipRetry: false,
      shouldSuppressError: false,
      shouldBlockOverlayShow: false,
      shouldHideOverlay: false,
      timeSinceLastActivity: evidence.timeSinceLastActivity,
      playState: evidence.playState,
      reason: 'inactive',
    }
  }

  private applyScenePolicy(
    result: PlaybackGuardResult,
    evidence: PlaybackEvidence,
  ): PlaybackGuardResult {
    switch (result.scene) {
      case PlaybackGuardScene.Session:
        result.shouldResolveSession = evidence.isConfirmed || evidence.isActive
        result.reason = result.shouldResolveSession
          ? evidence.isConfirmed ? 'session-confirmed' : 'active-fallback'
          : 'session-not-ready'
        break

      case PlaybackGuardScene.Retry:
      case PlaybackGuardScene.Refresh:
        result.shouldSkipRetry = evidence.isActive
        result.reason = evidence.isActive ? 'playback-still-active' : 'retry-required'
        break

      case PlaybackGuardScene.OverlayShow: {
        const isM3u8 = evidence.strategyKind === PlaybackStrategyKindValues.MP_LIVE_M3U8
        result.shouldBlockOverlayShow = evidence.isConfirmed ||
          (evidence.isActive && evidence.playState === 'playing') ||
          (isM3u8 && evidence.isActive)

        result.reason = result.shouldBlockOverlayShow
          ? evidence.isConfirmed
            ? 'session-confirmed'
            : 'playback-still-active'
          : evidence.isActive
            ? (isM3u8 ? 'loading-not-confirmed' : 'overlay-blocked-by-active-playback')
            : 'overlay-allowed'
        break
      }

      case PlaybackGuardScene.OverlayHide:
        result.shouldHideOverlay = evidence.isConfirmed || evidence.isActive
        result.reason = result.shouldHideOverlay
          ? evidence.isConfirmed ? 'session-confirmed' : 'playback-still-active'
          : 'overlay-keep'
        break

      case PlaybackGuardScene.Error:
        result.shouldSuppressError = evidence.isActive
        result.shouldSkipRetry = evidence.isActive
        result.reason = evidence.isActive
          ? 'transient-error-during-active-playback'
          : 'error-needs-handle'
        break

      case PlaybackGuardScene.Waiting:
        result.shouldSuppressError = evidence.isActive
        result.reason = evidence.isActive
          ? 'transient-waiting-during-active-playback'
          : 'waiting-needs-observe'
        break
    }

    return result
  }

  // ============================================
  // 生命周期
  // ============================================

  reset(): void {
    // 信号追踪已委托给 signalProvider（PlaybackSignalTracker），由其统一管理 reset
  }
}
