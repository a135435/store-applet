/**
 * @module modules/player/PlayerHealthMonitor
 * @description 播放器健康状态机 - 统一管理播放器超时/重试/恢复逻辑
 * @author JTLive Team
 * @date 2026-04-24
 * @version 1.0.0
 *
 * @description
 * 替代 useLiveRoomPage 中分散的 5 套超时/重试机制：
 * - waiting observe (WAITING_OBSERVE_MS)
 * - recovery mode (RECOVERY_TIMEOUT_MS)
 * - auto silent retry (AUTO_RETRY_MAX × AUTO_RETRY_INTERVAL_MS)
 * - session verification (SESSION_TIMEOUT_MS)
 * - post-session health sentinel (POST_SESSION_STALL_MS)
 *
 * 状态转换驱动所有行为，避免多套定时器互相竞争。
 */

import { ref, type Ref } from 'vue'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'

// ============================================
// 健康状态枚举
// ============================================

/**
 * 播放器健康状态
 *
 * @description
 * - IDLE:           初始态/重置后
 * - HEALTHY:        正常播放中（自动运行健康哨兵）
 * - DEGRADED:       短暂卡顿/缓冲（观察期，等待自恢复）
 * - RECOVERING:     自动恢复中（重试 play）
 * - STREAM_PENDING: 推流未就绪（轮询等待中）
 * - FATAL:          不可恢复（显示错误弹窗）
 */
export enum HealthState {
  IDLE = 'idle',
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  RECOVERING = 'recovering',
  STREAM_PENDING = 'stream_pending',
  FATAL = 'fatal',
}

export type SilentRetryPhase = 'recovering' | 'fatal' | 'stream_pending'

export interface SilentRetrySnapshot {
  phase: SilentRetryPhase
  attempt: number
  maxAttempts?: number
  startedAt: number
  elapsedMs: number
}

// ============================================
// 常量配置
// ============================================

/** DEGRADED 观察窗口：卡顿/缓冲后等待自恢复的时间 */
const DEGRADED_OBSERVE_MS = 8000

/** RECOVERING / FATAL 自动静默重试间隔 */
const RECOVERY_RETRY_INTERVAL_MS = 8000

/** RECOVERING play() 后等待恢复确认窗口 */
const RECOVERY_CONFIRM_MS = 2000

/** RECOVERING 成功判定窗口（严格：要求当前仍在活跃） */
const RECOVERY_ACTIVE_MS = 1000

/** RECOVERING / FATAL 自动静默重试总次数 */
const RECOVERY_RETRY_MAX = 5

/** STREAM_PENDING 轮询间隔 */
const STREAM_PENDING_INTERVAL_MS = 3000

/** STREAM_PENDING 首次轮询延迟：首播未就绪场景优先尽快再试一次 */
const STREAM_PENDING_INITIAL_RETRY_MS = 1000

/** STREAM_PENDING 轮询间隔上限（指数退避） */
const STREAM_PENDING_INTERVAL_MAX_MS = 30000

/** STREAM_PENDING 最大持续时间（5 分钟） */
const STREAM_PENDING_MAX_DURATION_MS = 300000

/** HEALTHY 状态下健康哨兵窗口（滑动窗口） */
const HEALTH_WATCHDOG_MS = 5000

/** 从故障恢复到 HEALTHY 后，需要持续稳定多长时间才重置重试预算 */
const HEALTHY_STABLE_RESET_MS = 15000

// ============================================
// 回调接口
// ============================================

/**
 * HealthMonitor 回调接口
 *
 * @description
 * 由 useLiveRoomPage 实现，将状态转换映射到具体 UI/播放器操作。
 * 避免 HealthMonitor 直接依赖页面级模块。
 */
export interface HealthMonitorCallbacks {
  /** 显示致命错误弹层 */
  onShowErrorOverlay: () => void
  /** 隐藏错误弹层 */
  onHideErrorOverlay: () => void
  /** 显示恢复中提示 */
  onShowRecovery: () => void
  /** 隐藏恢复中提示 */
  onHideRecovery: () => void
  /** 显示推流等待提示 */
  onShowStreamPending: () => void
  /** 隐藏推流等待提示 */
  onHideStreamPending: () => void
  /** 执行 play() */
  onRetryPlay: () => Promise<void>
  /** 致命错误时停止播放器 */
  onFatalStop: () => void
  /** 判断播放器是否活跃 */
  isPlaybackActive: (windowMs: number) => boolean
  /** 判断播放器是否已被更严格地确认恢复/真正播放 */
  isPlaybackConfirmed?: (windowMs: number) => boolean
  /** 静默重试阶段开始 */
  onSilentRetryStart?: (snapshot: SilentRetrySnapshot) => void
  /** 静默重试恢复成功 */
  onSilentRetrySuccess?: (snapshot: SilentRetrySnapshot) => void
  /** 静默重试彻底耗尽 */
  onSilentRetryExhausted?: (snapshot: SilentRetrySnapshot) => void
  /** 致命错误弹层已对用户可见 */
  onFatalOverlayVisible?: (snapshot: SilentRetrySnapshot | null) => void
}

// ============================================
// PlayerHealthMonitor 类
// ============================================

export class PlayerHealthMonitor {
  // ---------- 公共状态 ----------
  readonly state: Ref<HealthState> = ref(HealthState.IDLE)

  // ---------- 私有状态 ----------
  private callbacks: HealthMonitorCallbacks
  private isDestroyed = false

  // ---------- 定时器 ID ----------
  private degradedObserveTimer: ReturnType<typeof setTimeout> | null = null
  private recoveryScheduleTimer: ReturnType<typeof setTimeout> | null = null
  private recoveryConfirmTimer: ReturnType<typeof setTimeout> | null = null
  private recoveryWaitResolve: (() => void) | null = null
  private streamPendingTimer: ReturnType<typeof setTimeout> | null = null
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null
  private healthyStableTimer: ReturnType<typeof setTimeout> | null = null

  // ---------- 计数器 ----------
  private recoveryRetryCount = 0
  private streamPendingRetryCount = 0
  private streamPendingStartTime = 0
  private streamPendingInterval = STREAM_PENDING_INTERVAL_MS

  // ---------- 信号追踪 ----------
  private lastSignalTime = 0
  /** FATAL 状态下是否已真正展示错误弹层 */
  private fatalOverlayVisible = false
  /** 当前静默重试上下文 */
  private activeSilentRetry: Omit<SilentRetrySnapshot, 'elapsedMs'> | null = null

  constructor(callbacks: HealthMonitorCallbacks) {
    this.callbacks = callbacks
  }

  private isPlaybackConfirmed(windowMs: number): boolean {
    return this.callbacks.isPlaybackConfirmed?.(windowMs)
      ?? this.callbacks.isPlaybackActive(windowMs)
  }

  // ============================================
  // 公共 API：事件入口
  // ============================================

  /**
   * 播放活跃信号入口
   *
   * @description
   * 统一处理 play/timeupdate/canplay/loadedmetadata 信号。
   * - IDLE → HEALTHY（首次信号）
   * - DEGRADED → HEALTHY（观察期内恢复）
   * - RECOVERING → HEALTHY（重试成功，需确认活跃）
   * - STREAM_PENDING → HEALTHY（轮询成功，需确认活跃）
   * - HEALTHY 时重置健康哨兵（滑动窗口）
   */
  onPlaybackSignal(signal: 'play' | 'timeupdate' | 'canplay' | 'loadedmetadata'): void {
    if (this.isDestroyed) return
    this.lastSignalTime = Date.now()

    const current = this.state.value

    switch (current) {
      case HealthState.IDLE:
        this.transitionTo(HealthState.HEALTHY)
        break

      case HealthState.DEGRADED:
        // 观察期内收到单个弱信号并不等于“已经稳定恢复”。
        // 尤其是 mp-weixin video + m3u8 直播场景，错误后可能只抖出一次 timeupdate，
        // 随后又立刻断流；若这里直接回 HEALTHY，会让上层过早恢复计时/奖励，
        // 然后再被 watchdog 打回 DEGRADED，形成“恢复又回退”的抖动。
        if (this.isPlaybackConfirmed(RECOVERY_ACTIVE_MS)) {
          this.transitionTo(HealthState.HEALTHY)
        }
        break

      case HealthState.RECOVERING:
        // 仅在确认活跃后才算恢复成功
        if (this.isPlaybackConfirmed(RECOVERY_ACTIVE_MS)) {
          this.transitionTo(HealthState.HEALTHY)
        }
        break

      case HealthState.STREAM_PENDING:
        // 推流轮询阶段必须拿到更强的真实播放信号才算恢复。
        // play/canplay 在 m3u8 首播场景下可能只是播放器重建后的早到事件，
        // 若在这里直接转为 HEALTHY，会被后续 watchdog 再次打回 DEGRADED/RECOVERING。
        if (signal === 'timeupdate' && this.isPlaybackConfirmed(RECOVERY_ACTIVE_MS)) {
          this.transitionTo(HealthState.HEALTHY)
        }
        break

      case HealthState.HEALTHY:
        // 重置健康哨兵（滑动窗口）
        this.restartWatchdog()
        break

      case HealthState.FATAL:
        // FATAL 状态下收到播放信号 + 确认活跃 → 播放器自恢复
        if (this.isPlaybackConfirmed(3000)) {
          this.transitionTo(HealthState.HEALTHY)
        }
        break
    }
  }

  /**
   * waiting 事件入口
   *
   * @description
   * - HEALTHY → DEGRADED（进入观察期）
   * - 其他状态忽略（已在处理中）
   */
  onWaiting(): void {
    if (this.isDestroyed) return
    if (this.state.value === HealthState.HEALTHY) {
      this.transitionTo(HealthState.DEGRADED)
    }
  }

  /**
   * 错误事件入口
   *
   * @description
   * 根据错误策略决定状态转换：
   * - IGNORE → DEGRADED（启动观察期）
   * - RETRY → RECOVERING（自动重试）
   * - POLLING_RETRY → STREAM_PENDING（轮询等待）
   * - FORCE_RELOAD / FATAL → FATAL（致命弹层）
   */
  onError(strategy: string, isStreamStartPhase: boolean): void {
    if (this.isDestroyed) return

    switch (strategy) {
      case 'ignore':
        // IGNORE 错误：仅启动观察期
        if (this.state.value === HealthState.FATAL) {
          return
        }
        if (this.state.value === HealthState.HEALTHY) {
          this.transitionTo(HealthState.DEGRADED)
        }
        break

      case 'retry':
        // 可重试错误：进入恢复
        // 允许在 FATAL 之后被更精确的可恢复分类纠正，避免：
        // watchdog 先把状态推进到 FATAL，随后播放器再上报“其实是流未就绪/可重试”的错误时被永久拦截。
        // 但一旦致命错误弹层已经真正对用户可见，就不应再被后台错误重新拉回恢复态，
        // 否则会出现“弹层先消失，随后又重新出现”的闪烁问题。
        if (this.state.value === HealthState.FATAL && this.fatalOverlayVisible) {
          return
        }
        if (isStreamStartPhase) {
          this.transitionTo(HealthState.STREAM_PENDING)
        } else {
          this.transitionTo(HealthState.RECOVERING)
        }
        break

      case 'polling_retry':
        // 推流未就绪：进入轮询等待
        // 允许覆盖当前 FATAL，避免“先 watchdog 升级 fatal，后收到 manifestLoadError/polling_retry”
        // 时仍停留在 fatal，导致日志与真实策略不一致。
        // 但如果致命错误弹层已经展示，说明本轮静默恢复已结束，不应被新的后台错误重新打断。
        if (this.state.value === HealthState.FATAL && this.fatalOverlayVisible) {
          return
        }
        this.transitionTo(HealthState.STREAM_PENDING)
        break

      case 'force_reload':
      case 'fatal':
        // 致命/强制刷新：直接弹层
        if (this.state.value === HealthState.FATAL) {
          return
        }
        this.transitionTo(HealthState.FATAL)
        break

      default:
        // 未知策略：保守处理为致命
        if (this.state.value === HealthState.FATAL) {
          return
        }
        this.transitionTo(HealthState.FATAL)
        break
    }
  }

  /**
   * 播放会话确认入口
   *
   * @description
   * 用于 init/retry 会话在“已确认真实播放成立”后同步 HealthMonitor 状态。
   * 与 onPlaybackSignal 的区别：
   * - 不写入 lastSignalTime
   * - 不把“会话成功”当成真实播放信号
   *
   * 这样可以避免 synthetic session-ok 把 watchdog 人为续命，
   * 导致日志上出现“刚 session_success 就 healthy，随后又很快降级”的混淆。
   */
  onSessionConfirmed(): void {
    if (this.isDestroyed) return

    const current = this.state.value
    const isActive = this.isPlaybackConfirmed(RECOVERY_ACTIVE_MS)
    if (!isActive) return

    switch (current) {
      case HealthState.IDLE:
      case HealthState.DEGRADED:
      case HealthState.RECOVERING:
      case HealthState.STREAM_PENDING:
      case HealthState.FATAL:
        this.transitionTo(HealthState.HEALTHY)
        break

      case HealthState.HEALTHY:
        this.restartWatchdog()
        break
    }
  }

  /**
   * 手动刷新入口
   *
   * @description
   * 用户点击刷新按钮时调用，重置到 IDLE 状态。
   */
  onManualRefresh(): void {
    if (this.isDestroyed) return
    this.transitionTo(HealthState.IDLE)
  }

  /**
   * URL 变化入口
   *
   * @description
   * 播放源 URL 变化时重置状态。
   */
  onUrlChange(): void {
    if (this.isDestroyed) return
    this.transitionTo(HealthState.IDLE)
  }

  // ============================================
  // 公共 API：状态查询
  // ============================================

  /** 当前是否处于 FATAL 状态 */
  get isFatal(): boolean {
    return this.state.value === HealthState.FATAL
  }

  /** 当前是否已显示致命错误弹层 */
  get isErrorOverlayVisible(): boolean {
    return this.fatalOverlayVisible
  }

  /** 当前是否处于恢复中（RECOVERING 或 STREAM_PENDING） */
  get isRecovering(): boolean {
    return this.state.value === HealthState.RECOVERING
      || this.state.value === HealthState.STREAM_PENDING
  }

  /** 当前是否处于 STREAM_PENDING 状态 */
  get isStreamPending(): boolean {
    return this.state.value === HealthState.STREAM_PENDING
  }

  /** 距上次播放信号的时间（毫秒） */
  get timeSinceLastSignal(): number {
    return this.lastSignalTime > 0 ? Date.now() - this.lastSignalTime : Infinity
  }

  // ============================================
  // 公共 API：生命周期
  // ============================================

  /**
   * 重置所有状态
   *
   * @description
   * 替代原 resetAllRecoveryState()，8 个调用点统一委托此方法。
   */
  reset(): void {
    this.transitionTo(HealthState.IDLE)
  }

  /**
   * 销毁，清理所有定时器
   */
  destroy(): void {
    this.isDestroyed = true
    this.clearAllTimers()
  }

  // ============================================
  // 私有：状态转换
  // ============================================

  private transitionTo(newState: HealthState): void {
    const oldState = this.state.value
    if (oldState === newState) return

    console.log(`[HealthMonitor] ${oldState} → ${newState}`)

    // 退出旧状态：先清理定时器和 UI
    this.exitState(oldState, newState)

    this.state.value = newState

    // 进入新状态：启动对应行为
    switch (newState) {
      case HealthState.IDLE:
        this.onEnterIdle()
        break
      case HealthState.HEALTHY:
        this.onEnterHealthy(oldState)
        break
      case HealthState.DEGRADED:
        this.onEnterDegraded()
        break
      case HealthState.RECOVERING:
        this.onEnterRecovering()
        break
      case HealthState.STREAM_PENDING:
        this.onEnterStreamPending()
        break
      case HealthState.FATAL:
        this.onEnterFatal()
        break
    }
  }

  /**
   * 退出旧状态：清理定时器和 UI
   *
   * @description
   * 将 UI 回调放在 exitState 而非 onEnter* 中，避免循环重入：
   * - hideErrorOverlay() → reset() → transitionTo(IDLE) → exitState(FATAL) → onHideErrorOverlay()
   *   此时 state 已更新为 IDLE，hideErrorOverlay 的 guard `if (!hasErrorOverlayShown.value) return` 会拦截
   */
  private exitState(oldState: HealthState, newState: HealthState): void {
    // 清理旧状态的定时器
    this.clearStateTimers(oldState)

    // 从有 UI 的状态离开时，关闭对应 UI
    switch (oldState) {
      case HealthState.FATAL:
        if (this.fatalOverlayVisible) {
          this.fatalOverlayVisible = false
          this.callbacks.onHideErrorOverlay()
        }
        this.callbacks.onHideRecovery()
        break
      case HealthState.RECOVERING:
        this.callbacks.onHideRecovery()
        break
      case HealthState.STREAM_PENDING:
        this.callbacks.onHideStreamPending()
        break
    }
  }

  // ============================================
  // 状态进入行为
  // ============================================

  private onEnterIdle(): void {
    this.recoveryRetryCount = 0
    this.streamPendingRetryCount = 0
    this.streamPendingInterval = STREAM_PENDING_INTERVAL_MS
    this.lastSignalTime = 0
    this.fatalOverlayVisible = false
    this.activeSilentRetry = null
  }

  private onEnterHealthy(_fromState: HealthState): void {
    this.streamPendingRetryCount = 0
    this.streamPendingInterval = STREAM_PENDING_INTERVAL_MS
    this.fatalOverlayVisible = false
    this.reportSilentRetrySuccess(_fromState)
    this.scheduleHealthyBudgetReset(_fromState)
    // 启动健康哨兵（滑动窗口）
    this.restartWatchdog()
  }

  private onEnterDegraded(): void {
    // 启动观察期定时器
    const observeStartAt = Date.now()
    this.degradedObserveTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        this.degradedObserveTimer = null
        if (this.state.value !== HealthState.DEGRADED) return
        // 观察期结束时仍然只认“已确认恢复”，不再因为单次弱信号直接回健康态。
        // 这样可以避免恢复期内的瞬态 timeupdate 把状态误抬回 HEALTHY。
        if (this.isPlaybackConfirmed(3000)) {
          this.transitionTo(HealthState.HEALTHY)
          return
        }
        if (this.lastSignalTime > observeStartAt) {
          console.warn('[HealthMonitor] DEGRADED 观察期内仅收到弱信号，继续进入 RECOVERING')
        }
        // 观察超时 → 进入恢复
        console.warn('[HealthMonitor] DEGRADED 观察超时，进入 RECOVERING')
        this.transitionTo(HealthState.RECOVERING)
      },
      DEGRADED_OBSERVE_MS,
      'HealthMonitor-DegradedObserve',
    )
  }

  private onEnterRecovering(): void {
    this.startSilentRetry('recovering', RECOVERY_RETRY_MAX, undefined, this.recoveryRetryCount)
    this.callbacks.onShowRecovery()
    this.scheduleNextRecoveryRetry()
  }

  private onEnterStreamPending(): void {
    this.streamPendingRetryCount = 0
    this.streamPendingStartTime = Date.now()
    this.streamPendingInterval = STREAM_PENDING_INTERVAL_MS
    this.startSilentRetry('stream_pending')
    this.callbacks.onShowStreamPending()
    this.scheduleNextStreamPendingRetry(STREAM_PENDING_INITIAL_RETRY_MS)
  }

  private onEnterFatal(): void {
    this.callbacks.onFatalStop()
    // 进入 FATAL 后复用当前静默重试上下文。
    // 若此前已在 RECOVERING 中耗尽总次数，则此处直接展示弹层，不再开启第二轮重试。
    // 若是直接 fatal/force_reload 进入，则仍允许在 FATAL 内执行本轮静默重试。
    const preserveStartedAt = this.activeSilentRetry?.startedAt
    this.startSilentRetry('fatal', RECOVERY_RETRY_MAX, preserveStartedAt, this.recoveryRetryCount)
    this.scheduleNextRecoveryRetry()
  }

  // ============================================
  // RECOVERING / FATAL：自动重试
  // ============================================

  private scheduleNextRecoveryRetry(): void {
    if (this.recoveryRetryCount >= RECOVERY_RETRY_MAX) {
      if (this.state.value === HealthState.RECOVERING) {
        // RECOVERING 重试用尽 → 升级为 FATAL，交由 FATAL 阶段决定最终展示
        console.warn('[HealthMonitor] RECOVERING 重试耗尽，升级 FATAL')
        this.transitionTo(HealthState.FATAL)
        return
      }
      // FATAL 重试用尽 → 此时才真正展示错误弹层，等待用户手动刷新
      console.warn('[HealthMonitor] 自动静默重试已达上限，展示错误弹层等待用户操作')
      this.callbacks.onSilentRetryExhausted?.(this.getSilentRetrySnapshot())
      this.revealFatalOverlay()
      return
    }

    this.recoveryScheduleTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      async () => {
        this.recoveryScheduleTimer = null
        if (this.isDestroyed) return
        // 状态已变化则中止
        const currentState = this.state.value
        if (currentState !== HealthState.RECOVERING && currentState !== HealthState.FATAL) return

        this.recoveryRetryCount++
        if (this.activeSilentRetry) {
          this.activeSilentRetry.attempt = this.recoveryRetryCount
        }
        console.log(`[HealthMonitor] 自动静默重试 (${this.recoveryRetryCount}/${RECOVERY_RETRY_MAX})`)

        try {
          await this.callbacks.onRetryPlay()

          // onRetryPlay 期间状态可能已被新的播放信号改写为 HEALTHY/IDLE。
          // 旧的静默重试回调此时必须直接退出，避免恢复成功后继续挂 recoveryConfirmTimer
          // 或安排下一轮重试，造成“已恢复后仍继续 _retry 请求”的残留竞态。
          const stateAfterRetryInvoke = this.state.value
          if (stateAfterRetryInvoke !== HealthState.RECOVERING && stateAfterRetryInvoke !== HealthState.FATAL) {
            return
          }

          // play() 后等待恢复确认
          await new Promise<void>((resolve) => {
            this.recoveryWaitResolve = resolve
            this.recoveryConfirmTimer = globalTimerRegistry.setTimeout(
              TimerNamespace.PLAYER,
              () => { this.recoveryConfirmTimer = null; this.recoveryWaitResolve = null; resolve() },
              RECOVERY_CONFIRM_MS,
              'HealthMonitor-RecoveryConfirm',
            )
          })

          if (this.isDestroyed) return

          // 可能是 exitState(clearRecoveryTimers) 主动 resolve 了上面的等待。
          // 若此时状态已经离开 RECOVERING/FATAL，说明新一轮播放事实已经接管，
          // 旧回调不能再继续调度后续重试。
          const stateAfterConfirmWait = this.state.value
          if (stateAfterConfirmWait !== HealthState.RECOVERING && stateAfterConfirmWait !== HealthState.FATAL) {
            return
          }

          // 确认是否真正恢复
          if (this.isPlaybackConfirmed(RECOVERY_ACTIVE_MS)) {
            this.transitionTo(HealthState.HEALTHY)
            return
          }

          // 未恢复，继续下一次
          this.scheduleNextRecoveryRetry()
        }
        catch (err) {
          console.warn(`[HealthMonitor] 重试 play() 失败 (${this.recoveryRetryCount}/${RECOVERY_RETRY_MAX}):`, err)
          this.scheduleNextRecoveryRetry()
        }
      },
      RECOVERY_RETRY_INTERVAL_MS,
      'HealthMonitor-RecoverySchedule',
    )
  }

  // ============================================
  // STREAM_PENDING：轮询等待推流
  // ============================================

  private scheduleNextStreamPendingRetry(delayOverrideMs?: number): void {
    const elapsed = Date.now() - this.streamPendingStartTime
    if (elapsed >= STREAM_PENDING_MAX_DURATION_MS) {
      console.warn('[HealthMonitor] STREAM_PENDING 超时（5分钟），升级 FATAL')
      this.transitionTo(HealthState.FATAL)
      return
    }

    this.streamPendingTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      async () => {
        this.streamPendingTimer = null
        if (this.isDestroyed) return
        if (this.state.value !== HealthState.STREAM_PENDING) return

        this.streamPendingRetryCount++
        if (this.activeSilentRetry) {
          this.activeSilentRetry.attempt = this.streamPendingRetryCount
        }
        console.log(`[HealthMonitor] 推流轮询 (${this.streamPendingRetryCount}, 已等 ${Math.round((Date.now() - this.streamPendingStartTime) / 1000)}s)`)

        try {
          await this.callbacks.onRetryPlay()
          // play() 后的恢复判定由 onPlaybackSignal 处理
        }
        catch {
          // play() 失败不中断轮询
        }

        // STREAM_PENDING 轮询期间也可能已被新的播放信号切回 HEALTHY。
        // 这里需要在安排下一轮轮询前再次确认当前状态，避免恢复成功后旧轮询残留。
        if (this.state.value !== HealthState.STREAM_PENDING) {
          return
        }

        // 指数退避
        this.streamPendingInterval = Math.min(
          this.streamPendingInterval * 1.5,
          STREAM_PENDING_INTERVAL_MAX_MS,
        )

        this.scheduleNextStreamPendingRetry()
      },
      delayOverrideMs ?? this.streamPendingInterval,
      'HealthMonitor-StreamPending',
    )
  }

  // ============================================
  // HEALTHY：健康哨兵（滑动窗口）
  // ============================================

  private restartWatchdog(): void {
    this.clearWatchdog()
    this.watchdogTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        this.watchdogTimer = null
        if (this.state.value !== HealthState.HEALTHY) return

        // 哨兵触发：检查是否有近期信号
        if (this.callbacks.isPlaybackActive(HEALTH_WATCHDOG_MS)) {
          // 仍在活跃，重启哨兵
          this.restartWatchdog()
          return
        }

        // 无信号 → 降级
        console.warn('[HealthMonitor] 健康哨兵: 无播放信号，进入 DEGRADED')
        this.transitionTo(HealthState.DEGRADED)
      },
      HEALTH_WATCHDOG_MS,
      'HealthMonitor-Watchdog',
    )
  }

  // ============================================
  // 定时器清理
  // ============================================

  private clearStateTimers(state: HealthState): void {
    switch (state) {
      case HealthState.DEGRADED:
        this.clearDegradedTimer()
        break
      case HealthState.RECOVERING:
      case HealthState.FATAL:
        this.clearRecoveryTimers()
        break
      case HealthState.STREAM_PENDING:
        this.clearStreamPendingTimer()
        break
      case HealthState.HEALTHY:
        this.clearHealthyStableTimer()
        this.clearWatchdog()
        break
    }
  }

  private clearAllTimers(): void {
    this.clearDegradedTimer()
    this.clearRecoveryTimers()
    this.clearStreamPendingTimer()
    this.clearHealthyStableTimer()
    this.clearWatchdog()
  }

  private scheduleHealthyBudgetReset(fromState: HealthState): void {
    this.clearHealthyStableTimer()

    // 初始进入健康态、手动刷新后重建成功、或推流等待成功恢复时，直接清空重试预算。
    if (
      fromState === HealthState.IDLE
      || fromState === HealthState.STREAM_PENDING
    ) {
      this.recoveryRetryCount = 0
      return
    }

    // 从 RECOVERING / FATAL / DEGRADED 短暂恢复到健康态时，先保留累计重试次数。
    // 只有真正稳定一段时间后才重置，避免 “recovering → healthy → degraded” 循环中永远不弹错。
    this.healthyStableTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        this.healthyStableTimer = null
        if (this.isDestroyed || this.state.value !== HealthState.HEALTHY) return
        this.recoveryRetryCount = 0
      },
      HEALTHY_STABLE_RESET_MS,
      'HealthMonitor-HealthyStableReset',
    )
  }

  private revealFatalOverlay(): void {
    if (this.fatalOverlayVisible) return
    this.fatalOverlayVisible = true
    this.callbacks.onFatalOverlayVisible?.(this.activeSilentRetry ? this.getSilentRetrySnapshot() : null)
    this.callbacks.onShowErrorOverlay()
  }

  private startSilentRetry(
    phase: SilentRetryPhase,
    maxAttempts?: number,
    preserveStartedAt?: number,
    initialAttempt = 0,
  ): void {
    this.activeSilentRetry = {
      phase,
      attempt: initialAttempt,
      maxAttempts,
      startedAt: preserveStartedAt ?? Date.now(),
    }
    this.callbacks.onSilentRetryStart?.(this.getSilentRetrySnapshot())
  }

  private reportSilentRetrySuccess(fromState: HealthState): void {
    const phase = this.mapStateToPhase(fromState)
    if (!phase || !this.activeSilentRetry || this.activeSilentRetry.phase !== phase) {
      this.activeSilentRetry = null
      return
    }
    this.callbacks.onSilentRetrySuccess?.(this.getSilentRetrySnapshot())
    this.activeSilentRetry = null
  }

  private mapStateToPhase(state: HealthState): SilentRetryPhase | null {
    switch (state) {
      case HealthState.RECOVERING:
        return 'recovering'
      case HealthState.FATAL:
        return 'fatal'
      case HealthState.STREAM_PENDING:
        return 'stream_pending'
      default:
        return null
    }
  }

  private getSilentRetrySnapshot(): SilentRetrySnapshot {
    return {
      phase: this.activeSilentRetry?.phase || 'fatal',
      attempt: this.activeSilentRetry?.attempt || 0,
      maxAttempts: this.activeSilentRetry?.maxAttempts,
      startedAt: this.activeSilentRetry?.startedAt || Date.now(),
      elapsedMs: this.activeSilentRetry?.startedAt
        ? Math.max(Date.now() - this.activeSilentRetry.startedAt, 0)
        : 0,
    }
  }

  private clearDegradedTimer(): void {
    if (this.degradedObserveTimer) {
      globalTimerRegistry.clearTimeout(this.degradedObserveTimer)
      this.degradedObserveTimer = null
    }
  }

  private clearRecoveryTimers(): void {
    if (this.recoveryScheduleTimer) {
      globalTimerRegistry.clearTimeout(this.recoveryScheduleTimer)
      this.recoveryScheduleTimer = null
    }
    if (this.recoveryConfirmTimer) {
      globalTimerRegistry.clearTimeout(this.recoveryConfirmTimer)
      this.recoveryConfirmTimer = null
    }
    if (this.recoveryWaitResolve) {
      this.recoveryWaitResolve()
      this.recoveryWaitResolve = null
    }
  }

  private clearStreamPendingTimer(): void {
    if (this.streamPendingTimer) {
      globalTimerRegistry.clearTimeout(this.streamPendingTimer)
      this.streamPendingTimer = null
    }
  }

  private clearWatchdog(): void {
    if (this.watchdogTimer) {
      globalTimerRegistry.clearTimeout(this.watchdogTimer)
      this.watchdogTimer = null
    }
  }

  private clearHealthyStableTimer(): void {
    if (this.healthyStableTimer) {
      globalTimerRegistry.clearTimeout(this.healthyStableTimer)
      this.healthyStableTimer = null
    }
  }
}
