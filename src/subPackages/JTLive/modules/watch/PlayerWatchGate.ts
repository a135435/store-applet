/**
 * @module modules/watch/PlayerWatchGate
 * @description 播放器门禁适配器
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 *
 * @description
 * 轻量级适配器，复用现有播放器模块的状态和工具：
 * - playerStore.playState：统一播放状态判断（含 retrying / buffering）
 * - fatal-error.ts：错误判断工具
 *
 * ## 核心职责
 * 1. 输出统一「可计时播放态」信号
 * 2. 检查恢复条件（播放器状态 + 重试状态）
 * 3. 判断错误类型（致命/强制刷新）
 *
 * ## 设计原则
 * - 不重复实现播放器状态管理逻辑
 * - 复用现有模块，保持一致性
 * - 职责清晰，仅做门禁判断
 *
 * @example
 * ```typescript
 * import { usePlayerStore } from '../player/store'
 * const playerStore = usePlayerStore()
 *
 * const gate = new PlayerWatchGate({ playerStore })
 *
 * // 检查可计时信号
 * if (gate.canTrackSignal()) {
 *   // 可以计时
 * }
 *
 * // 检查恢复条件
 * const result = await gate.checkCanResume()
 * if (result.canResume) {
 *   // 可以恢复计时
 * }
 * ```
 */

import type { ComputedRef, Ref } from 'vue'
import type { PlayerError } from '../player/types'
import { isPlaybackStateConfirmed, PlayerStatus } from '../player/types'
import type { PlayerStateEvaluation, WatchReadinessReason } from './types'
import {
  isFatalError,
  isForceReloadError,
  isBufferSeekOverHoleError,
  isFragLoadTimeOutError,
  isLevelLoadError,
  isPipelineError,
} from '../player/fatal-error'

// ============================================
// 配置接口
// ============================================

/**
 * PlayerWatchGate 配置
 */
export interface PlayerWatchGateConfig {
  /** 播放器 Store */
  playerStore: {
    playState: Ref<PlayerStatus> | ComputedRef<PlayerStatus>
    isPlaying: Ref<boolean> | ComputedRef<boolean>
    hasError: Ref<boolean> | ComputedRef<boolean>
    error: Ref<PlayerError | null> | ComputedRef<PlayerError | null>
  }
  /** 外部统一恢复门禁（可选，由页面层注入统一播放判定） */
  getExternalResumeCheckResult?: ((scene: ResumeCheckScene) => ResumeCheckResult | null | undefined) | null

  /** 调试模式 */
  debug?: boolean
}

/**
 * 恢复检查场景。
 *
 * @description
 * 该枚举描述“这次恢复判定是由什么业务场景触发的”，
 * 便于页面层、watch session、后续奖励活动恢复共用同一套结构化结果。
 */
export type ResumeCheckScene =
  | 'page-show'
  | 'retry-success'
  | 'health-recovered'
  | 'network-up'
  | 'audio-end'
  | 'playback-stable'
  | 'timeupdate-stable'
  | 'probe-verified'
  | 'init-confirmed'
  | 'force-activation'

/**
 * 恢复检查原因码。
 *
 * @description
 * 相比仅返回 reason 字符串，code 更适合作为稳定分支判断依据，
 * 避免后续调用方依赖字符串 contains 做逻辑判断。
 */
export type ResumeCheckCode =
  | 'ok'
  | 'player-not-playing'
  | 'player-retrying'
  | 'player-error'
  | 'player-loading'
  | 'loading-allowed'
  | 'playback-not-stable'
  | 'playback-not-confirmed'
  | 'signal-expired'
  | 'probe-failed'
  | 'course-ended'
  | 'engine-not-resumable'
  | 'generation-mismatch'
  | 'reward-disabled'
  | 'unknown'

/**
 * 外部统一恢复门禁结果
 */
export interface ResumeCheckResult {
  /** 是否允许恢复 */
  canResume: boolean

  /** 稳定原因码，供分支判断使用 */
  code: ResumeCheckCode

  /** 当前恢复场景 */
  scene: ResumeCheckScene

  /** 原因 */
  reason?: string
}

export type ExternalResumeCheckResult = ResumeCheckResult

/**
 * 检查恢复结果
 */
export interface CheckCanResumeResult {
  /** 是否可以恢复 */
  canResume: boolean

  /** 稳定原因码 */
  code: ResumeCheckCode

  /** 原因（不可恢复时） */
  reason?: string

  /** 当前恢复场景 */
  scene: ResumeCheckScene

  /** 播放器状态 */
  playState?: PlayerStatus

  /** 是否在重试中 */
  isRetrying?: boolean
}

// ============================================
// PlayerWatchGate 类
// ============================================

/**
 * 播放器门禁适配器
 *
 * @description
 * 轻量级适配器，复用现有播放器模块状态，输出统一可计时信号。
 */
export class PlayerWatchGate {
  // ============================================
  // 私有属性
  // ============================================

  private playerStore: PlayerWatchGateConfig['playerStore']
  getExternalResumeCheckResult: NonNullable<PlayerWatchGateConfig['getExternalResumeCheckResult']> | null
  private debug: boolean

  // ============================================
  // 构造函数
  // ============================================

  constructor(config: PlayerWatchGateConfig) {
    this.playerStore = config.playerStore
    this.getExternalResumeCheckResult = config.getExternalResumeCheckResult ?? null
    this.debug = config.debug ?? false
  }

  // ============================================
  // 可计时信号（核心方法）
  // ============================================

  /**
   * 输出可计时信号
   *
   * @description
   * 复用 playerStore 状态判断：
   * - ERROR 状态 → 不可计时
   * - LOADING 状态 → 不可计时
   * - PAUSED 状态 → 不可计时
   * - IDLE 状态 → 不可计时
   * - 重试中 → 不可计时
   * - 仅 PLAYING 状态可计时
   *
   * @returns 是否可以计时
   */
  canTrackSignal(): boolean {
    const playState = this.playerStore.playState.value
    const isRetrying = playState === PlayerStatus.RETRYING

    // 错误态 → 不可计时
    if (playState === PlayerStatus.ERROR) {
      return false
    }

    // 加载态 → 不可计时
    if (playState === PlayerStatus.LOADING) {
      return false
    }

    // 暂停态 → 不可计时
    if (playState === PlayerStatus.PAUSED) {
      return false
    }

    // 空闲态 → 不可计时
    if (playState === PlayerStatus.IDLE) {
      return false
    }

    // 重试中 → 不可计时
    if (isRetrying) {
      return false
    }

    // 仅 PLAYING 状态可主动拉起计时；已在 TRACKING 中的短暂 BUFFERING 不会触发暂停
    const canTrack = playState === PlayerStatus.PLAYING

    return canTrack
  }

  /**
   * 结构化播放器状态评估
   *
   * @description
   * 返回播放器层面的就绪状态 + 原因码，供 Orchestrator 的 evaluateWatchReadiness() 组合使用。
   * 与 canTrackSignal() 的区别：返回结构化结果而非 boolean，区分 canStartTracking 和 canResumeTracking。
   */
  evaluatePlayerState(): PlayerStateEvaluation {
    const playState = this.playerStore.playState.value
    const hasError = this.playerStore.hasError.value
    const isRetrying = playState === PlayerStatus.RETRYING
    let reason: WatchReadinessReason = 'player_not_playing'

    if (hasError || playState === PlayerStatus.ERROR) {
      reason = 'player_error'
    } else if (isRetrying) {
      reason = 'player_retrying'
    } else if (playState === PlayerStatus.LOADING) {
      reason = 'player_loading'
    } else if (playState === PlayerStatus.PAUSED) {
      reason = 'player_paused'
    } else if (playState === PlayerStatus.IDLE) {
      reason = 'player_idle'
    }

    const canStartTracking = playState === PlayerStatus.PLAYING && !isRetrying && !hasError
    const canResumeTracking = isPlaybackStateConfirmed(playState) && !isRetrying && !hasError

    // PLAYING / 短暂 BUFFERING 可视为已确认播放态；启动计时仍只允许 PLAYING。
    if (canResumeTracking) {
      reason = 'ready'
    }

    return {
      canStartTracking,
      canResumeTracking,
      reason,
      playState,
      hasError,
      isRetrying,
    }
  }

  // ============================================
  // 恢复条件检查
  // ============================================

  /**
   * 检查恢复条件
   *
   * @description
   * 恢复门禁流程中的播放器检查步骤。
   * 复用现有状态判断：
   * - 播放器状态检查（非 ERROR/LOADING/PAUSED）
   * - 重试状态检查（不在重试中）
   * - 错误状态检查（无错误）
   *
   * @returns 检查结果
   */
  async checkCanResume(scene: ResumeCheckScene = 'playback-stable'): Promise<CheckCanResumeResult> {
    const playState = this.playerStore.playState.value
    const isRetrying = playState === PlayerStatus.RETRYING
    const externalResumeCheckResult = this.getExternalResumeCheckResult?.(scene)

    // 优先使用页面层注入的统一恢复判定。
    // 这样 watch 恢复门禁与页面层“稳定正常播放”判定完全同源，避免分叉。
    // scene 由上层显式传入，用于区分 page-show / retry-success 等不同恢复来源。
    if (externalResumeCheckResult) {
      if (!externalResumeCheckResult.canResume) {
        if (this.debug) {
          console.warn('[PlayerWatchGate] 外部统一恢复门禁未通过:', externalResumeCheckResult.reason)
        }

        return {
          canResume: false,
          code: externalResumeCheckResult.code,
          reason: externalResumeCheckResult.reason || 'external-resume-check-blocked',
          scene: externalResumeCheckResult.scene,
          playState,
          isRetrying,
        }
      }

      return {
        canResume: true,
        code: externalResumeCheckResult.code,
        reason: externalResumeCheckResult.reason || 'external-resume-check-passed',
        scene: externalResumeCheckResult.scene,
        playState,
        isRetrying,
      }
    }

    const hasError = this.playerStore.hasError.value

    // 1. 检查播放器状态
    if (!isPlaybackStateConfirmed(playState)) {
      const reason = this.getPlayStateReason(playState, isRetrying)

      if (this.debug) {
        console.warn('[PlayerWatchGate] 播放器状态不可恢复:', reason)
      }

      return {
        canResume: false,
        code: this.getPlayStateCode(playState, isRetrying),
        reason,
        scene,
        playState,
        isRetrying,
      }
    }

    // 2. 检查是否在重试中
    if (isRetrying) {
      if (this.debug) {
        console.warn('[PlayerWatchGate] 播放器正在重试中，不可恢复')
      }

      return {
        canResume: false,
        code: 'player-retrying',
        reason: '播放器正在重试中',
        scene,
        playState,
        isRetrying: true,
      }
    }

    // 3. 检查是否有错误
    if (hasError) {
      if (this.debug) {
        console.warn('[PlayerWatchGate] 播放器有错误，不可恢复')
      }

      return {
        canResume: false,
        code: 'player-error',
        reason: '播放器有错误',
        scene,
        playState,
        isRetrying,
      }
    }

    return {
      canResume: true,
      code: 'ok',
      scene,
      playState,
      isRetrying: false,
    }
  }

  /**
   * 获取播放状态原因描述
   */
  private getPlayStateReason(playState: PlayerStatus, isRetrying: boolean): string {
    if (isRetrying) {
      return '播放器正在重试中'
    }

    const stateMap: Partial<Record<PlayerStatus, string>> = {
      [PlayerStatus.ERROR]: '播放器处于错误状态',
      [PlayerStatus.LOADING]: '播放器正在加载',
      [PlayerStatus.PAUSED]: '播放器已暂停',
      [PlayerStatus.IDLE]: '播放器未初始化',
      [PlayerStatus.BUFFERING]: '播放器缓冲中',
    }

    return stateMap[playState] ?? `播放器状态不可计时: ${playState}`
  }

  /**
   * 获取播放器状态对应的恢复检查原因码
   *
   * @description
   * 这里只处理 Gate 自身基于播放器状态能直接得出的原因码；
   * 更高层的“播放尚未稳定”由页面层统一返回 playback-not-stable。
   */
  private getPlayStateCode(playState: PlayerStatus, isRetrying: boolean): ResumeCheckCode {
    if (isRetrying) {
      return 'player-retrying'
    }

    if (playState === PlayerStatus.ERROR) {
      return 'player-error'
    }

    if (
      playState === PlayerStatus.LOADING
      || playState === PlayerStatus.PAUSED
      || playState === PlayerStatus.IDLE
    ) {
      return 'player-not-playing'
    }

    return 'unknown'
  }

  // ============================================
  // 错误判断（复用 fatal-error.ts）
  // ============================================

  /**
   * 判断是否为致命错误
   *
   * @description
   * 复用 fatal-error.ts 的 isFatalError 工具。
   */
  isFatalError(error: PlayerError): boolean {
    return isFatalError(error)
  }

  /**
   * 判断是否需要强制刷新播放器
   *
   * @description
   * 复用 fatal-error.ts 的 isForceReloadError 工具。
   * 包括：bufferSeekOverHole、fragLoadTimeOut、levelLoadError、PIPELINE_ERROR
   */
  isForceReloadError(error: PlayerError): boolean {
    return isForceReloadError(error)
  }

  /**
   * 检查是否为 bufferSeekOverHole 错误
   */
  isBufferSeekOverHoleError(error: PlayerError): boolean {
    return isBufferSeekOverHoleError(error)
  }

  /**
   * 检查是否为 fragLoadTimeOut 错误
   */
  isFragLoadTimeOutError(error: PlayerError): boolean {
    return isFragLoadTimeOutError(error)
  }

  /**
   * 检查是否为 levelLoadError 错误
   */
  isLevelLoadError(error: PlayerError): boolean {
    return isLevelLoadError(error)
  }

  /**
   * 检查是否为 PIPELINE_ERROR
   */
  isPipelineError(error: PlayerError): boolean {
    return isPipelineError(error)
  }

  // ============================================
  // 状态获取
  // ============================================

  /**
   * 获取当前播放状态
   */
  getPlayState(): PlayerStatus {
    return this.playerStore.playState.value
  }

  /**
   * 获取是否播放中
   */
  getIsPlaying(): boolean {
    return this.playerStore.isPlaying.value
  }

  /**
   * 获取是否有错误
   */
  getHasError(): boolean {
    return this.playerStore.hasError.value
  }

  /**
   * 获取错误对象
   */
  getError(): PlayerError | null {
    return this.playerStore.error.value
  }

  /**
   * 获取是否在重试中
   */
  getIsRetrying(): boolean {
    return this.playerStore.playState.value === PlayerStatus.RETRYING
  }

  // ============================================
  // 调试方法
  // ============================================

  /**
   * 获取调试信息
   */
  getDebugInfo(): {
    playState: PlayerStatus
    isPlaying: boolean
    hasError: boolean
    isRetrying: boolean
    canTrack: boolean
    hasExternalResumeCheck: boolean
    error: PlayerError | null
    readiness: PlayerStateEvaluation
  } {
    return {
      playState: this.playerStore.playState.value,
      isPlaying: this.playerStore.isPlaying.value,
      hasError: this.playerStore.hasError.value,
      isRetrying: this.playerStore.playState.value === PlayerStatus.RETRYING,
      canTrack: this.canTrackSignal(),
      readiness: this.evaluatePlayerState(),
      hasExternalResumeCheck: !!this.getExternalResumeCheckResult,
      error: this.playerStore.error.value,
    }
  }
}
