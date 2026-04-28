/**
 * @module modules/player/checker/PlaybackResumeChecker
 * @description 统一播放恢复检查器实现
 * @author JTLive Team
 * @date 2026-04-27
 * @version 1.0.0
 *
 * @description
 * 为播放恢复场景提供统一检查入口，策略感知，避免页面层硬编码分支。
 *
 * 设计原则：
 * 1. m3u8 策略：依赖 play 信号（playableSignal），跳过强信号检测
 * 2. mp4 策略：依赖 timeupdate 连续信号（strongSignal）
 * 3. probe 补充验证：信号可疑时的可选补充
 *
 * 参考 docs/13-watch-session-minimal-refactor-plan.md §7.2 设计。
 */

import type {
  ResumeCheckScene,
  ResumeCheckCode,
  ResumeCheckResult,
  ResumeCheckOptions,
  ResumeCheckDetail,
  ResumeCheckerDependencies,
} from './types'

import type { PlaybackStrategyKind } from '../strategies/types'
import { PlayerStatus, isPlaybackStateActive, isPlaybackStateConfirmed } from '../types'

// ============================================
// 常量定义
// ============================================

/** 默认检查窗口（ms） */
const DEFAULT_WINDOW_MS = 3000

/** probe 验证最小间隔（ms） */
const PROBE_MIN_INTERVAL_MS = 5000

// ============================================
// PlaybackResumeChecker 类
// ============================================

/**
 * 统一播放恢复检查器
 *
 * @description
 * 提供策略感知的恢复检查，统一入口，避免分散的字符串判断。
 */
export class PlaybackResumeChecker {
  private readonly deps: ResumeCheckerDependencies
  private lastProbeTime = 0
  private lastProbeResult: boolean | null = null

  constructor(dependencies: ResumeCheckerDependencies) {
    this.deps = dependencies
  }

  /**
   * 同步检查（快速路径）
   *
   * @description
   * 用于热路径（如 timeupdate）的快速判断，不执行 probe。
   *
   * @param scene - 检查场景
   * @param options - 检查选项
   * @returns 检查结果
   */
  check(scene: ResumeCheckScene, options?: ResumeCheckOptions): ResumeCheckResult {
    const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS
    const strategy = this.deps.getStrategyKind()
    const playState = this.deps.getPlayState()
    const healthState = this.deps.getHealthState()

    // ---------- 快速拒绝：错误/重试状态 ----------
    if (playState === 'error') {
      return this.reject('player-error', scene, '播放器处于错误状态', {
        playState,
        healthState,
        strategy
      })
    }

    if (playState === 'retrying') {
      return this.reject('player-retrying', scene, '播放器正在重试中', {
        playState,
        healthState,
        strategy
      })
    }

    // ---------- 快速拒绝：错误弹层显示 ----------
    if (this.deps.hasErrorOverlayShown()) {
      return this.reject('player-error', scene, '错误弹层已显示', {
        playState,
        healthState,
        strategy,
        hasErrorOverlayShown: true
      })
    }

    // ---------- 快速拒绝：活跃中断源 ----------
    const interruptionCount = this.deps.getActiveInterruptionCount()
    if (interruptionCount > 0) {
      return this.reject('playback-not-stable', scene, '存在活跃中断源', {
        playState,
        healthState,
        strategy,
        activeInterruptionCount: interruptionCount
      })
    }

    // ---------- 策略感知的稳定播放判断 ----------
    const stableCheck = this.checkPlaybackStable(strategy, windowMs, options)
    if (!stableCheck.isStable) {
      return this.reject(stableCheck.code, scene, stableCheck.reason, stableCheck.detail)
    }

    // ---------- 可选：generation 检查 ----------
    if (options?.expectedGeneration !== undefined) {
      const currentGeneration = this.deps.getGeneration()
      if (currentGeneration !== options.expectedGeneration) {
        return this.reject('generation-mismatch', scene, 'generation 不匹配', {
          generation: currentGeneration,
          expectedGeneration: options.expectedGeneration
        })
      }
    }

    // ---------- 可选：课程结束检查 ----------
    if (this.deps.isCourseEnded?.()) {
      return this.reject('course-ended', scene, '课程已结束')
    }

    // ---------- 可选：engine 检查 ----------
    if (options?.checkEngine && !this.deps.isEngineResumable?.()) {
      return this.reject('engine-not-resumable', scene, 'watch session engine 不可恢复')
    }

    // ---------- 通过 ----------
    return this.accept(scene, {
      playState,
      healthState,
      strategy,
      windowMs
    })
  }

  /**
   * 异步检查（含 probe 验证）
   *
   * @description
   * 用于非热路径的恢复判断，信号可疑时可执行 probe 补充验证。
   *
   * @param scene - 检查场景
   * @param options - 检查选项
   * @returns 检查结果
   */
  async checkAsync(scene: ResumeCheckScene, options?: ResumeCheckOptions): Promise<ResumeCheckResult> {
    // 先执行同步检查
    const syncResult = this.check(scene, options)
    if (syncResult.canResume) {
      return syncResult
    }

    // 同步检查失败，判断是否需要 probe 补充
    const strategy = this.deps.getStrategyKind()
    const shouldProbe = this.shouldProbeForRecovery(syncResult, strategy, options)

    if (!shouldProbe || options?.skipProbe || !this.deps.probeSource) {
      return syncResult
    }

    // probe 验证
    const probeResult = await this.executeProbe(scene)

    if (probeResult.ok) {
      // probe 成功，放宽判定
      return this.accept(scene, {
        ...syncResult.detail,
        probeOk: true,
        strategy
      })
    }

    // probe 失败，保持拒绝
    return this.reject('probe-failed', scene, probeResult.reason, {
      ...syncResult.detail,
      probeOk: false
    })
  }

  // ============================================
  // 私有方法：策略感知的稳定播放判断
  // ============================================

  /**
   * 策略感知的稳定播放判断
   *
   * @description
   * - m3u8 策略：依赖 play 信号（playableSignal），跳过强信号
   * - mp4 策略：依赖 timeupdate 连续信号（strongSignal）+ 进度推进
   */
  private checkPlaybackStable(
    strategy: PlaybackStrategyKind,
    windowMs: number,
    options?: ResumeCheckOptions
  ): { isStable: boolean; code: ResumeCheckCode; reason: string; detail?: ResumeCheckDetail } {
    const playState = this.deps.getPlayState()
    const lastPlayableAge = this.deps.getLastPlayableAge()
    const lastStrongAge = this.deps.getLastStrongAge()
    const hasConfirmedOnce = this.deps.hasConfirmedPlaybackOnce()
    const playableWindow = this.deps.getRelaxedPlayableSignalWindow()

    const detail: ResumeCheckDetail = {
      playState,
      strategy,
      lastPlayableAge,
      lastStrongAge,
      hasConfirmedPlaybackOnce: hasConfirmedOnce,
      playableWindow,
      windowMs
    }

    // ---------- m3u8 策略：跳过强信号检测 ----------
    if (strategy === 'mp-live-m3u8') {
      return this.checkM3u8Stable(playState, lastPlayableAge, playableWindow, detail)
    }

    // ---------- mp4 策略：依赖强信号 + 进度推进 ----------
    if (strategy === 'mp-live-replay-mp4') {
      return this.checkMp4Stable(playState, lastStrongAge, windowMs, detail)
    }

    // ---------- generic 策略：保守判断 ----------
    return this.checkGenericStable(playState, lastPlayableAge, playableWindow, detail)
  }

  /**
   * m3u8 策略稳定播放判断
   *
   * @description
   * v3.0.0 重构：m3u8 策略直接依赖状态流转，不依赖信号时间窗口。
   * 策略设计明确 progress/timeupdate 不可靠，仅依赖 play/pause/waiting/error 可靠事件。
   *
   * 判断逻辑：
   * - 只依赖统一 playState
   * - 恢复链路认为 loading/playing/buffering/retrying 仍处于可恢复播放链路
   * - 业务确认认为 playing/buffering 才属于已恢复正常播放
   */
  private checkM3u8Stable(
    playState: string,
    lastPlayableAge: number,
    playableWindow: number,
    detail: ResumeCheckDetail
  ): { isStable: boolean; code: ResumeCheckCode; reason: string; detail?: ResumeCheckDetail } {
    const healthState = this.deps.getHealthState()
    const normalizedPlayState = playState as PlayerStatus

    if (!isPlaybackStateActive(normalizedPlayState)) {
      return {
        isStable: false,
        code: 'player-not-playing',
        reason: 'm3u8策略：播放器未处于有效播放链路中',
        detail: { ...detail, healthState }
      }
    }

    return {
      isStable: true,
      code: 'ok',
      reason: isPlaybackStateConfirmed(normalizedPlayState)
        ? 'm3u8策略：playState=playing/buffering'
        : 'm3u8策略：playState 仍处于 loading/retrying 恢复链路',
      detail: { ...detail, healthState }
    }
  }

  /**
   * mp4 策略稳定播放判断
   *
   * @description
   * mp4 回放策略依赖 timeupdate 连续信号（strongSignal）。
   */
  private checkMp4Stable(
    playState: string,
    lastStrongAge: number,
    windowMs: number,
    detail: ResumeCheckDetail
  ): { isStable: boolean; code: ResumeCheckCode; reason: string; detail?: ResumeCheckDetail } {
    // playState 必须是 PLAYING
    if (playState !== 'playing') {
      return {
        isStable: false,
        code: 'player-not-playing',
        reason: 'mp4策略：播放器未处于播放状态',
        detail
      }
    }

    // strongSignal 必须在窗口内（timeupdate 连续）
    if (lastStrongAge <= windowMs) {
      return {
        isStable: true,
        code: 'ok',
        reason: 'mp4策略：timeupdate信号活跃',
        detail
      }
    }

    // strongSignal 过期，拒绝
    return {
      isStable: false,
      code: 'signal-expired',
      reason: `mp4策略：timeupdate信号过期（${lastStrongAge}ms > ${windowMs}ms）`,
      detail
    }
  }

  /**
   * generic 策略稳定播放判断
   *
   * @description
   * 保守判断，复用 m3u8 逻辑（playableSignal）。
   */
  private checkGenericStable(
    playState: string,
    lastPlayableAge: number,
    playableWindow: number,
    detail: ResumeCheckDetail
  ): { isStable: boolean; code: ResumeCheckCode; reason: string; detail?: ResumeCheckDetail } {
    return this.checkM3u8Stable(playState, lastPlayableAge, playableWindow, detail)
  }

  // ============================================
  // 私有方法：probe 验证
  // ============================================

  /**
   * 判断是否需要 probe 补充验证
   */
  private shouldProbeForRecovery(
    result: ResumeCheckResult,
    strategy: PlaybackStrategyKind,
    options?: ResumeCheckOptions
  ): boolean {
    // 仅 m3u8 策略需要 probe
    if (strategy !== 'mp-live-m3u8') {
      return false
    }

    // 信号过期时才需要 probe
    if (result.code !== 'signal-expired') {
      return false
    }

    // 检查 probe 频率限制
    const now = Date.now()
    if (now - this.lastProbeTime < PROBE_MIN_INTERVAL_MS) {
      return false
    }

    return true
  }

  /**
   * 执行 probe 验证
   */
  private async executeProbe(scene: ResumeCheckScene): Promise<{ ok: boolean; reason: string }> {
    this.lastProbeTime = Date.now()

    try {
      const ok = await this.deps.probeSource!()
      this.lastProbeResult = ok

      if (ok) {
        return { ok: true, reason: 'probe验证成功' }
      }

      const failureMessage = this.deps.getLastProbeFailureMessage?.() || 'probe验证失败'
      return { ok: false, reason: failureMessage }
    } catch (error) {
      return { ok: false, reason: String(error) }
    }
  }

  // ============================================
  // 私有方法：结果构造
  // ============================================

  /**
   * 构造拒绝结果
   */
  private reject(
    code: ResumeCheckCode,
    scene: ResumeCheckScene,
    reason: string,
    detail?: ResumeCheckDetail
  ): ResumeCheckResult {
    return {
      canResume: false,
      code,
      scene,
      reason,
      detail
    }
  }

  /**
   * 构造接受结果
   */
  private accept(scene: ResumeCheckScene, detail?: ResumeCheckDetail): ResumeCheckResult {
    return {
      canResume: true,
      code: 'ok',
      scene,
      reason: '允许恢复',
      detail
    }
  }
}

// ============================================
// 工厂函数
// ============================================

/**
 * 创建播放恢复检查器
 *
 * @param dependencies - 检查器依赖
 * @returns 检查器实例
 */
export function createPlaybackResumeChecker(
  dependencies: ResumeCheckerDependencies
): PlaybackResumeChecker {
  return new PlaybackResumeChecker(dependencies)
}
