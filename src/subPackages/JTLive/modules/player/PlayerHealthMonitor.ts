/**
 * @module modules/player/PlayerHealthMonitor
 * @description 播放器健康状态机 - 统一管理播放器超时/重试/恢复逻辑
 * @author JTLive Team
 * @date 2026-04-24
 * @version 2.1.9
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
 *
 * @changes v2.1.9
 *   - ✅ m3u8 onWaiting 不再直接进 RECOVERING，改为 startStallCheck 模式（对齐 Demo）
 *   - ✅ 新增 startStallCheck: waiting → 1s观察 → probe → play() → 3s确认 → 决定
 *   - ✅ 检测期间保持 HEALTHY 状态，不影响业务计时（红包/积分/观看倒计时）
 *   - ✅ play GOLD 信号自动取消卡顿检测（对齐 Demo: play 事件取消所有检测）
 *
 * @changes v2.1.5
 *   - ✅ 新增策略感知恢复：m3u8/mp4 策略差异化恢复路径
 *   - ✅ m3u8 策略：play 信号 + 宽窗口活跃判定即可恢复（单次）
 *   - ✅ mp4 策略：保持原有 timeupdate 连续信号恢复
 *   - ✅ 新增 getStrategyKind callback
 *   - ✅ 新增 probeSourceForRecovery callback（可选补充）
 *   - ✅ 移除无效的 recoveryPlayableSignalStreak 计数逻辑
 *
 * @changes v2.0.0
 *   - ✅ 使用统一常量配置 playerConstants
 *   - ✅ 移除本地硬编码常量定义
 */

import { ref, type Ref } from 'vue'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'
import {
  DEGRADED_OBSERVE_MS,
  RECOVERY_RETRY_INTERVAL_MS,
  RECOVERY_CONFIRM_MS,
  RECOVERY_ACTIVE_MS,
  RECOVERY_TIMEUPDATE_STREAK_WINDOW_MS,
  RECOVERY_RETRY_MAX,
  STREAM_PENDING_INTERVAL_MS,
  STREAM_PENDING_INITIAL_RETRY_MS,
  STREAM_PENDING_INTERVAL_MAX_MS,
  STREAM_PENDING_MAX_DURATION_MS,
  HEALTH_WATCHDOG_MS,
  PLAYBACK_SIGNAL_GRACE_MS,
  MAX_DEGRADED_RECOVERY_DEFERRALS,
  VIDEO_STALLED_TIMEOUT_MS,
  PLAYBACK_CONFIRM_WINDOW_MS,
  // 新常量（Demo 对齐）
  MAX_AUTO_RETRY,
  RETRY_DELAYS_MS,
  STALL_CONFIRM_MS,
  STALL_RECOVERY_WAIT_MS,
  STREAM_PENDING_RECOVERY_DELAY_MS,
} from './playerConstants'

// ============================================
// 常量配置（已迁移到 playerConstants.ts）
// ============================================

// 所有常量已从 playerConstants.ts 导入，保留此注释作为历史参考
// - DEGRADED_OBSERVE_MS = 8000
// - RECOVERY_RETRY_INTERVAL_MS = 8000
// - RECOVERY_CONFIRM_MS = 2000
// - RECOVERY_ACTIVE_MS = 1000
// - RECOVERY_TIMEUPDATE_STREAK_WINDOW_MS = 1500
// - RECOVERY_RETRY_MAX = 5
// - STREAM_PENDING_INTERVAL_MS = 3000
// - STREAM_PENDING_INITIAL_RETRY_MS = 1000
// - STREAM_PENDING_INTERVAL_MAX_MS = 30000
// - STREAM_PENDING_MAX_DURATION_MS = 300000
// - HEALTH_WATCHDOG_MS = 5000
// - PLAYBACK_SIGNAL_GRACE_MS = 3000
// - MAX_DEGRADED_RECOVERY_DEFERRALS = 2
// - HEALTHY_STABLE_RESET_MS = 15000
// - VIDEO_STALLED_TIMEOUT_MS = 5000

// ============================================
// 健康状态枚举
// ============================================

/**
 * 播放器健康状态枚举
 *
 * @description
 * - IDLE:           初始态/重置后
 * - HEALTHY:        正常播放中（自动运行健康哨兵）
 * - DEGRADED:       短暂卡顿/缓冲（观察期，等待自恢复）
 * - RECOVERING:     自动恢复中（重试 play）
 * - STREAM_PENDING: 推流未就绪（轮询等待中）
 * - VIDEO_STALLED:  画面停滞（声音继续但画面卡住）
 * - FATAL:          不可恢复（显示错误弹窗）
 */
export enum HealthState {
  IDLE = 'idle',
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  RECOVERING = 'recovering',
  STREAM_PENDING = 'stream_pending',
  VIDEO_STALLED = 'video_stalled',
  FATAL = 'fatal',
}

// ============================================
// 静默重试类型
// ============================================

/**
 * 静默重试阶段类型
 */
export type SilentRetryPhase = 'recovering' | 'fatal' | 'stream_pending'

/**
 * 静默重试快照
 */
export interface SilentRetrySnapshot {
  phase: SilentRetryPhase
  attempt: number
  maxAttempts?: number
  startedAt: number
  elapsedMs: number
}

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
  /** probe 成功后的轻量恢复（仅 play()，不重建组件） */
  onSoftRecover?: () => Promise<void>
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
  /** ✅ v2.1.5 新增：获取播放策略类型（用于策略感知恢复） */
  getStrategyKind?: () => 'mp-live-m3u8' | 'mp-live-replay-mp4' | 'generic-video-playback'
  /** ✅ v2.1.5 新增：probe 验证（用于信号可疑时的补充判断） */
  probeSourceForRecovery?: () => Promise<boolean>
  /** 获取 watchdog 的实际延迟时间（含 grace） */
  getWatchdogDelay?: () => number
  /** 获取播放器诊断快照（用于 watchdog / 恢复日志排查） */
  getPlaybackDebugSnapshot?: () => Record<string, unknown>
  /** 是否应继续留在 DEGRADED 观察，避免轻微卡顿被过早升级为 RECOVERING */
  shouldDeferRecovery?: () => boolean
  /** 静默重试阶段开始 */
  onSilentRetryStart?: (snapshot: SilentRetrySnapshot) => void
  /** 静默重试实际发起尝试 */
  onSilentRetryAttempt?: (snapshot: SilentRetrySnapshot) => void
  /** 静默重试恢复成功 */
  onSilentRetrySuccess?: (snapshot: SilentRetrySnapshot) => void
  /** 静默重试彻底耗尽 */
  onSilentRetryExhausted?: (snapshot: SilentRetrySnapshot) => void
  /** 致命错误弹层已对用户可见 */
  onFatalOverlayVisible?: (snapshot: SilentRetrySnapshot | null) => void
  /** 从 RECOVERING / DEGRADED / FATAL 回到 HEALTHY（用于业务计时恢复兜底） */
  onRecoveredToHealthy?: (fromState: HealthState) => void
  /** 从 STREAM_PENDING 恢复成功（需要标记播放已确认） */
  onRecoveredFromStreamPending?: () => void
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
  private degradedRecoveryDeferralCount = 0
  /** watchdog 版本号：每次 restartWatchdog 增加，用于阻止已入队列的旧回调执行 */
  private watchdogVersion = 0

  // ---------- 信号追踪 ----------
  private lastSignalTime = 0
  private lastTimeupdateSignalTime = 0
  private recoveryTimeupdateStreak = 0
  /** FATAL 状态下是否已真正展示错误弹层 */
  private fatalOverlayVisible = false
  /** 当前静默重试上下文 */
  private activeSilentRetry: Omit<SilentRetrySnapshot, 'elapsedMs'> | null = null

  // ✅ v2.1.7 新增：恢复期 play 信号追踪
  /** RECOVERING 期间是否收到过 play 信号（用于恢复确认） */
  private receivedPlaySignalInRecovery = false

  /** 是否处于重试周期内（用于区分重试 play 与自发 play） */
  private isRecoveryRetryInProgress = false

  // ✅ v2.0.0 新增：画面停滞追踪
  /** 上次 timeupdate 的播放时间（用于检测画面停滞） */
  private lastCurrentTime = -1
  /** 画面停滞开始时间 */
  private videoStalledStartTime = 0
  /** 画面停滞定时器 */
  private videoStalledTimer: ReturnType<typeof setTimeout> | null = null

  /** ✅ v2.1.3 新增：STREAM_PENDING 延迟恢复确认定时器 */
  private streamPendingRecoveryTimer: ReturnType<typeof setTimeout> | null = null

  /** ✅ v2.1.9 新增：m3u8 卡顿检测定时器（对齐 Demo startStallCheck） */
  private stallCheckObserveTimer: ReturnType<typeof setTimeout> | null = null
  private stallCheckConfirmTimer: ReturnType<typeof setTimeout> | null = null

  /** 连续卡顿检测频率追踪：30s 窗口内的 stallCheck 时间戳 */
  private recentStallCheckTimestamps: number[] = []
  /** 是否处于连续卡顿模式（30s 内 ≥3 次 stallCheck，降级为 soft recover） */
  private isConsecutiveStallMode = false

  constructor(callbacks: HealthMonitorCallbacks) {
    this.callbacks = callbacks
  }

  private isPlaybackActive(windowMs: number): boolean {
    return this.callbacks.isPlaybackActive(windowMs)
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
    const now = Date.now()
    this.lastSignalTime = now

    if (signal === 'timeupdate') {
      this.recoveryTimeupdateStreak = now - this.lastTimeupdateSignalTime <= RECOVERY_TIMEUPDATE_STREAK_WINDOW_MS
        ? this.recoveryTimeupdateStreak + 1
        : 1
      this.lastTimeupdateSignalTime = now
    }

    const current = this.state.value
    const strategy = this.callbacks.getStrategyKind?.()
    const isM3u8Live = strategy === 'mp-live-m3u8'

    // ✅ m3u8 策略：play 信号是 GOLD（对齐 Demo）
    // 从任何非 IDLE 状态直接恢复到 HEALTHY，无条件清除所有恢复定时器
    if (isM3u8Live && signal === 'play' && current !== HealthState.IDLE) {
      this.clearStallCheckTimers() // 取消卡顿检测（对齐 Demo: play 事件取消所有检测）
      // 连续卡顿模式下，play GOLD 信号重置连续模式（说明播放已恢复）
      if (this.isConsecutiveStallMode && this.recentStallCheckTimestamps.length > 0) {
        const stableMs = Date.now() - this.recentStallCheckTimestamps[0]
        // 仅当距离首次 stallCheck >10s 时才重置，避免短暂恢复立即重置
        if (stableMs > 10000) {
          console.log('[HealthMonitor] m3u8 GOLD play信号: 连续卡顿模式重置（稳定播放 >10s）')
          this.isConsecutiveStallMode = false
          this.recentStallCheckTimestamps = []
        }
      }
      // 重试周期内的 play 信号不无条件跳 HEALTHY，交给 confirm 窗口验证
      if (this.isRecoveryRetryInProgress) {
        this.receivedPlaySignalInRecovery = true
        console.log('[HealthMonitor] m3u8 play 信号在重试中收到，等待 confirm 窗口验证')
        return
      }
      console.log(`[HealthMonitor] m3u8 GOLD play信号: ${current} → HEALTHY`)
      this.transitionTo(HealthState.HEALTHY)
      return
    }

    switch (current) {
      case HealthState.IDLE:
        this.transitionTo(HealthState.HEALTHY)
        break

      case HealthState.DEGRADED:
        // mp4 策略：保持原有 timeupdate 连续信号恢复
        if (signal === 'timeupdate' && this.canRecoverByTimeupdate()) {
          console.log(`[HealthMonitor] DEGRADED 恢复: mp4策略 timeupdate连续信号`)
          this.transitionTo(HealthState.HEALTHY)
        }
        break

      case HealthState.RECOVERING:
        // mp4 策略：解除恢复确认等待
        if (signal === 'timeupdate' && this.canRecoverByTimeupdate()) {
          console.log('[HealthMonitor] RECOVERING 恢复: mp4策略 timeupdate连续信号')
          this.resolveRecoveryWait()
        }
        break

      case HealthState.STREAM_PENDING:
        if (signal === 'timeupdate' && this.canRecoverByTimeupdate()) {
          this.transitionTo(HealthState.HEALTHY)
          break
        }
        if ((signal === 'play' || signal === 'canplay' || signal === 'loadedmetadata')
          && this.isPlaybackActive(PLAYBACK_CONFIRM_WINDOW_MS)) {
          console.log('[HealthMonitor] STREAM_PENDING 恢复: 收到', signal, '信号 + 活跃判定')
          this.transitionTo(HealthState.HEALTHY)
          break
        }
        break

      case HealthState.VIDEO_STALLED:
        if (signal === 'timeupdate' && this.canRecoverByTimeupdate()) {
          this.transitionTo(HealthState.HEALTHY)
        }
        break

      case HealthState.HEALTHY:
        this.restartWatchdog()
        break

      case HealthState.FATAL:
        if (signal === 'timeupdate' && this.canRecoverByTimeupdate()) {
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
    const current = this.state.value

    if (current === HealthState.IDLE) {
      console.log('[HealthMonitor] IDLE 状态忽略 waiting 信号，等待首次 play 信号初始化')
      return
    }

    const strategy = this.callbacks.getStrategyKind?.()
    const isM3u8Live = strategy === 'mp-live-m3u8'

    if (isM3u8Live) {
      // m3u8 策略：对齐 Demo 的 enterBuffering + startStallCheck 模式
      // waiting → 保持 HEALTHY + 启动卡顿检测 → 1s观察 → probe → 决定是否进入 RECOVERING
      // 期间 play GOLD 信号会自动取消检测
      if (current === HealthState.HEALTHY) {
        console.log('[HealthMonitor] m3u8 waiting: 启动卡顿检测（3s观察 → probe → 决定）')
        this.startStallCheck()
      }
      // RECOVERING/FATAL 等状态下的 waiting 不做处理（play GOLD 信号负责恢复）
    } else {
      // mp4 策略：保持原有 DEGRADED 观察
      if (current === HealthState.HEALTHY) {
        this.transitionTo(HealthState.DEGRADED)
      }
    }
  }

  /**
   * ✅ v2.0.0 新增：带播放时间的 timeupdate 入口
   *
   * @description
   * 检测画面停滞情况（声音继续但画面卡住）。
   * 当 currentTime 连续多次不变时，进入 VIDEO_STALLED 状态。
   *
   * @param currentTime - 当前播放时间（秒）
   */
  onTimeUpdateWithCurrentTime(currentTime: number): void {
    if (this.isDestroyed) return

    // 仅在 HEALTHY 状态下检测画面停滞
    if (this.state.value !== HealthState.HEALTHY) {
      // 其他状态下重置追踪
      this.lastCurrentTime = currentTime
      this.clearVideoStalledTimer()
      return
    }

    // 检测 currentTime 是否变化
    const currentTimeChanged = currentTime !== this.lastCurrentTime
    this.lastCurrentTime = currentTime

    if (currentTimeChanged) {
      // currentTime 变化：画面正常推进，重置停滞追踪
      this.clearVideoStalledTimer()
      this.videoStalledStartTime = 0
    } else {
      // currentTime 不变：画面可能停滞
      if (this.videoStalledStartTime === 0) {
        // 开始追踪停滞
        this.videoStalledStartTime = Date.now()
        this.scheduleVideoStalledTimeout()
      }
      // 已在追踪中，不重复调度
    }
  }

  /**
   * ✅ v2.0.0 新增：调度画面停滞超时
   */
  private scheduleVideoStalledTimeout(): void {
    this.clearVideoStalledTimer()
    this.videoStalledTimer = setTimeout(async () => {
      if (this.state.value === HealthState.HEALTHY && this.videoStalledStartTime > 0) {
        const strategy = this.callbacks.getStrategyKind?.()
        const shouldProbeBeforeRecovering =
          strategy === 'mp-live-m3u8' && !!this.callbacks.probeSourceForRecovery

        // 对齐 M3u8PlayerDemo：
        // 真直播 m3u8 出现“疑似异常”时，先做一次主动探测判断是否真异常。
        // - probe 成功：说明流当前仍可达，优先判为瞬态/假异常，忽略本轮恢复；
        // - probe 失败：再进入统一恢复链路。
        if (shouldProbeBeforeRecovering) {
          try {
            const probeOk = await this.callbacks.probeSourceForRecovery?.()
            if (this.isDestroyed) return
            if (this.state.value !== HealthState.HEALTHY || this.videoStalledStartTime <= 0) {
              return
            }

            if (probeOk) {
              console.log('[HealthMonitor] 画面停滞超时前置探测成功，判定为非真异常，忽略本轮恢复')
              return
            }

            console.warn('[HealthMonitor] 画面停滞超时前置探测失败，判定为真异常，进入 RECOVERING')
          }
          catch (error) {
            console.warn('[HealthMonitor] 画面停滞前置探测异常，按真异常处理:', error)
            if (this.isDestroyed) return
            if (this.state.value !== HealthState.HEALTHY || this.videoStalledStartTime <= 0) {
              return
            }
          }
        }

        // 停滞超时：直接进入 RECOVERING。
        // 对齐 Demo：video stalled 只是进入恢复链路的原因，而不是独立业务状态。
        console.warn('[HealthMonitor] 画面停滞超时，进入 RECOVERING 自动恢复链路')
        this.transitionTo(HealthState.RECOVERING)
      }
    }, VIDEO_STALLED_TIMEOUT_MS)
  }

  /**
   * ✅ v2.0.0 新增：清理画面停滞定时器
   */
  private clearVideoStalledTimer(): void {
    if (this.videoStalledTimer) {
      clearTimeout(this.videoStalledTimer)
      this.videoStalledTimer = null
    }
  }

  /**
   * ✅ v2.1.9 新增：m3u8 卡顿检测（对齐 Demo startStallCheck）
   *
   * @description
   * waiting 后先等 1s 观察是否自动恢复（play GOLD 信号会取消本检测），
   * 若未恢复则 probe 探测源，根据探测结果决定是否进入 RECOVERING。
   * 整个检测期间 HealthMonitor 保持 HEALTHY 状态，不影响业务计时。
   *
   * 对齐 M3u8PlayerDemo startStallCheck：
   *   阶段1: 1s 观察（RECOVERY_WAIT）→ 检查自动恢复
   *   阶段2: probe 探测源 → 失败则 RECOVERING
   *   阶段3: probe 成功 → play() 恢复
   *   阶段4: 3s 确认（STALL_INTERVAL）→ 未恢复则 RECOVERING
   *   任何阶段 play GOLD 信号到达 → 自动取消检测
   */
  private startStallCheck(): void {
    this.clearStallCheckTimers()

    const now = Date.now()
    const STALL_FREQUENCY_WINDOW_MS = 30000
    const STALL_SOFT_RECOVER_THRESHOLD = 2
    const STALL_SKIP_THRESHOLD = 3

    // 清理窗口外的时间戳
    this.recentStallCheckTimestamps = this.recentStallCheckTimestamps.filter(
      t => now - t < STALL_FREQUENCY_WINDOW_MS
    )
    this.recentStallCheckTimestamps.push(now)

    const recentCount = this.recentStallCheckTimestamps.length

    // ≥3 次/30s：连续卡顿模式，跳过本轮（给播放器自然恢复的时间）
    if (recentCount >= STALL_SKIP_THRESHOLD) {
      this.isConsecutiveStallMode = true
      console.warn('[HealthMonitor] m3u8 stallCheck: 连续卡顿模式（%d次/30s），跳过本轮等待自然恢复', recentCount)
      return
    }

    // ≥2 次/30s：降级为 soft recover（仅 play()，不进入完整 stallCheck 链路）
    if (recentCount >= STALL_SOFT_RECOVER_THRESHOLD) {
      console.warn('[HealthMonitor] m3u8 stallCheck: 短间隔连续卡顿（%d次/30s），降级 soft recover', recentCount)
      // 延迟 2s 后尝试一次 play()，给播放器缓冲恢复的时间
      this.stallCheckObserveTimer = setTimeout(async () => {
        this.stallCheckObserveTimer = null
        if (this.isDestroyed) return
        if (this.state.value !== HealthState.HEALTHY) return

        try {
          if (this.callbacks.onSoftRecover) {
            await this.callbacks.onSoftRecover()
          } else {
            await this.callbacks.onRetryPlay()
          }
        } catch {}
      }, 2000)
      return
    }

    // 首次 stallCheck：走完整流程
    // 阶段1：1s 观察窗（对齐 Demo RECOVERY_WAIT = 1000ms）
    this.stallCheckObserveTimer = setTimeout(async () => {
      this.stallCheckObserveTimer = null
      if (this.isDestroyed) return
      if (this.state.value !== HealthState.HEALTHY) return

      // 安全检查：观察期内是否收到 play 信号
      // 正常情况下 play GOLD 信号会通过 clearStallCheckTimers 取消定时器，此为兜底
      if (this.isPlaybackActive(STALL_RECOVERY_WAIT_MS + 500)) {
        console.log('[HealthMonitor] m3u8 stallCheck: 自动恢复，跳过探测')
        return
      }

      // 阶段2：probe 探测源（对齐 Demo probe）
      console.log('[HealthMonitor] m3u8 stallCheck: 未自动恢复，开始探测...')
      const probeOk = this.callbacks.probeSourceForRecovery
        ? await this.callbacks.probeSourceForRecovery()
        : false

      if (this.isDestroyed) return
      if (this.state.value !== HealthState.HEALTHY) return

      if (!probeOk) {
        console.warn('[HealthMonitor] m3u8 stallCheck: probe 失败，进入 RECOVERING')
        this.transitionTo(HealthState.RECOVERING)
        return
      }

      // 阶段3：probe 成功 → 源可达，仅需轻量 play() 恢复，无需重建组件
      // probe 成功说明流正常，waiting 只是网络缓冲，play() 让播放器继续即可
      console.log('[HealthMonitor] m3u8 stallCheck: probe 成功，轻量 play() 恢复')
      try {
        if (this.callbacks.onSoftRecover) {
          await this.callbacks.onSoftRecover()
        } else {
          await this.callbacks.onRetryPlay()
        }
      } catch {}

      if (this.isDestroyed) return
      if (this.state.value !== HealthState.HEALTHY) return

      // 阶段4：等待 3s 后二次 probe 确认
      // play GOLD 信号会提前清除定时器，到这里说明 play() 后未自然恢复。
      // 二次 probe：如果源仍可达，说明是播放器侧缓冲问题，给一次 play() 机会；
      // 如果源不可达，说明流断了，升级到 RECOVERING 走完整重试。
      this.stallCheckConfirmTimer = setTimeout(async () => {
        this.stallCheckConfirmTimer = null
        if (this.isDestroyed) return
        if (this.state.value !== HealthState.HEALTHY) return

        // 二次 probe 确认
        const secondProbeOk = this.callbacks.probeSourceForRecovery
          ? await this.callbacks.probeSourceForRecovery()
          : false

        if (this.isDestroyed) return
        if (this.state.value !== HealthState.HEALTHY) return

        if (secondProbeOk) {
          // 源仍可达，播放器侧问题，再尝试一次 soft recover
          console.warn('[HealthMonitor] m3u8 stallCheck: 3s 未恢复但二次 probe 成功，再尝试 play()')
          try {
            if (this.callbacks.onSoftRecover) {
              await this.callbacks.onSoftRecover()
            } else {
              await this.callbacks.onRetryPlay()
            }
          } catch {}
          // 这次 play 后不再设确认定时器，交给 play GOLD 信号或下一轮 waiting 处理
        } else {
          // 源不可达，流断了，升级到完整重试
          console.warn('[HealthMonitor] m3u8 stallCheck: 3s 未恢复且二次 probe 失败，进入 RECOVERING')
          this.transitionTo(HealthState.RECOVERING)
        }
      }, STALL_CONFIRM_MS)
    }, STALL_RECOVERY_WAIT_MS)
  }

  /**
   * ✅ v2.1.9 新增：清理卡顿检测定时器
   */
  private clearStallCheckTimers(): void {
    if (this.stallCheckObserveTimer) {
      clearTimeout(this.stallCheckObserveTimer)
      this.stallCheckObserveTimer = null
    }
    if (this.stallCheckConfirmTimer) {
      clearTimeout(this.stallCheckConfirmTimer)
      this.stallCheckConfirmTimer = null
    }
  }

  /**
   * ✅ v2.1.3 新增：延迟恢复确认
   *
   * @description
   * STREAM_PENDING 状态下收到 play/canplay 信号，但 isPlaybackActive 暂不满足时，
   * 延迟一段时间后再检查恢复条件。避免首帧延迟导致的误判。
   *
   * @param trigger 触发信号类型
   */
  private scheduleStreamPendingRecoveryConfirm(trigger: string): void {
    this.clearStreamPendingRecoveryTimer()

    this.streamPendingRecoveryTimer = setTimeout(() => {
      this.streamPendingRecoveryTimer = null

      // 状态已变化则中止
      if (this.state.value !== HealthState.STREAM_PENDING) return

      // 延迟后再次检查活跃状态（使用宽窗口）
      if (this.isPlaybackActive(PLAYBACK_CONFIRM_WINDOW_MS)) {
        console.log('[HealthMonitor] STREAM_PENDING 延迟恢复成功:', { trigger })
        this.transitionTo(HealthState.HEALTHY)
      }
    }, STREAM_PENDING_RECOVERY_DELAY_MS)
  }

  /**
   * ✅ v2.1.3 新增：清理 STREAM_PENDING 延迟恢复定时器
   */
  private clearStreamPendingRecoveryTimer(): void {
    if (this.streamPendingRecoveryTimer) {
      clearTimeout(this.streamPendingRecoveryTimer)
      this.streamPendingRecoveryTimer = null
    }
  }

  /**
   * 错误事件入口
   *
   * @description
   * 根据错误策略决定状态转换（简化版，对齐 Demo 三级分类）：
   * - IGNORE → 不触发状态转换
   * - RETRY → RECOVERING（自动重试）
   * - FATAL → FATAL（致命弹层）
   */
  onError(strategy: string, _isStreamStartPhase?: boolean): void {
    if (this.isDestroyed) return

    switch (strategy) {
      case 'ignore':
        // IGNORE 错误：完全静默，不触发状态转换（对齐 Demo）
        return

      case 'retry':
        // 可重试错误：进入恢复
        if (this.state.value === HealthState.FATAL && this.fatalOverlayVisible) {
          return
        }
        if (this.state.value === HealthState.RECOVERING) {
          // 已在 RECOVERING 中，transitionTo 是 no-op，需显式重置 play 信号标记
          this.receivedPlaySignalInRecovery = false
        }
        this.transitionTo(HealthState.RECOVERING)
        break

      case 'fatal':
        // 致命错误：直接弹层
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

    // ✅ IDLE 状态直接转 HEALTHY，与 onPlaybackSignal 保持一致
    // 解决 m3u8 策略 syncHealthMonitor=false 导致播放信号不传递的死锁：
    // - m3u8 策略所有信号 syncHealthMonitor=false → HealthMonitor 收不到 onPlaybackSignal
    // - init session active-fallback → 调用 onSessionConfirmed
    // - 如果 IDLE 也要 isPlaybackConfirmed，而 isPlaybackConfirmed 要求 hasConfirmedPlaybackOnce=true
    // - 但 hasConfirmedPlaybackOnce 只能由 markPlaybackConfirmed 设置 → 死锁
    if (current === HealthState.IDLE) {
      this.transitionTo(HealthState.HEALTHY)
      return
    }

    const isActive = this.isPlaybackConfirmed(RECOVERY_ACTIVE_MS)
    if (!isActive) return

    switch (current) {
      case HealthState.DEGRADED:
      case HealthState.RECOVERING:
      case HealthState.STREAM_PENDING:
      case HealthState.VIDEO_STALLED: // ✅ v2.0.0 新增：画面停滞状态也可以恢复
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
    this.receivedPlaySignalInRecovery = false
    this.isRecoveryRetryInProgress = false
    this.isConsecutiveStallMode = false
    this.recentStallCheckTimestamps = []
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

    if (newState !== HealthState.HEALTHY) {
      this.resetRecoverySignalTracking()
    }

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
      case HealthState.VIDEO_STALLED:
        // ✅ v2.0.0 新增：画面停滞状态
        this.onEnterVideoStalled()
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
      case HealthState.VIDEO_STALLED:
        // ✅ v2.0.0 新增：离开画面停滞状态时清理定时器
        this.clearVideoStalledTimer()
        this.callbacks.onHideRecovery()
        break
    }
  }

  // ============================================
  // 状态进入行为
  // ============================================

  private onEnterIdle(): void {
    this.degradedRecoveryDeferralCount = 0
    this.recoveryRetryCount = 0
    this.streamPendingRetryCount = 0
    this.streamPendingInterval = STREAM_PENDING_INTERVAL_MS
    this.lastSignalTime = 0
    this.resetRecoverySignalTracking()
    this.fatalOverlayVisible = false
    this.activeSilentRetry = null
  }

  private resetRecoverySignalTracking(): void {
    this.lastTimeupdateSignalTime = 0
    this.recoveryTimeupdateStreak = 0
  }

  private canRecoverByTimeupdate(): boolean {
    return this.recoveryTimeupdateStreak >= 2
      && this.isPlaybackActive(RECOVERY_ACTIVE_MS)
  }

  private onEnterHealthy(_fromState: HealthState): void {
    this.degradedRecoveryDeferralCount = 0
    this.receivedPlaySignalInRecovery = false
    this.isRecoveryRetryInProgress = false
    // ✅ v2.1.8 修复：立即重置重试计数，而非延迟重置
    // 旧逻辑：从 RECOVERING/FATAL 恢复时保留计数，等 15 秒稳定后才重置。
    // 问题：HEALTHY → DEGRADED 在 15 秒内发生时，healthyStableTimer 被清除，
    //       导致 recoveryRetryCount 永远不重置，后续重试从残余计数继续，
    //       可能跳过有效重试直接进入 FATAL。
    // 修复：参考 Demo 设计，恢复即代表新一轮，立即重置计数。
    this.recoveryRetryCount = 0
    this.clearHealthyStableTimer()
    this.streamPendingRetryCount = 0
    this.streamPendingInterval = STREAM_PENDING_INTERVAL_MS
    this.fatalOverlayVisible = false
    this.reportSilentRetrySuccess(_fromState)
    // 启动健康哨兵（滑动窗口）
    this.restartWatchdog()

    // 从 STREAM_PENDING 恢复：通知 useLiveRoomPage 标记播放已确认
    // 这样 isStableNormalPlayback() 才能返回 true，恢复业务计时
    if (_fromState === HealthState.STREAM_PENDING) {
      this.callbacks.onRecoveredFromStreamPending?.()
      return
    }

    if (_fromState !== HealthState.IDLE) {
      this.callbacks.onRecoveredToHealthy?.(_fromState)
    }
  }

  private onEnterDegraded(): void {
    // 启动观察期定时器
    const observeStartAt = Date.now()
    this.degradedObserveTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        this.degradedObserveTimer = null
        if (this.state.value !== HealthState.DEGRADED) return
        // 观察期结束时仍然只认”已确认恢复”，不再因为单次弱信号直接回健康态。
        // 这样可以避免恢复期内的瞬态 timeupdate 把状态误抬回 HEALTHY。
        if (this.isPlaybackConfirmed(PLAYBACK_CONFIRM_WINDOW_MS)) {
          this.transitionTo(HealthState.HEALTHY)
          return
        }
        if (this.lastSignalTime > observeStartAt) {
          console.warn('[HealthMonitor] DEGRADED 观察期内仅收到弱信号，继续进入 RECOVERING')
        }
        if (
          this.degradedRecoveryDeferralCount < MAX_DEGRADED_RECOVERY_DEFERRALS &&
          this.callbacks.shouldDeferRecovery?.()
        ) {
          this.degradedRecoveryDeferralCount += 1
          console.warn('[HealthMonitor] DEGRADED 观察超时，但命中轻微卡顿兜底，继续留在 DEGRADED 观察', {
            deferralCount: this.degradedRecoveryDeferralCount,
            ...(this.callbacks.getPlaybackDebugSnapshot?.() ?? {}),
          })
          this.onEnterDegraded()
          return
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
    this.degradedRecoveryDeferralCount = 0
    this.receivedPlaySignalInRecovery = false
    this.isRecoveryRetryInProgress = true
    this.startSilentRetry('recovering', this.getRecoveryRetryBudget(), undefined, this.recoveryRetryCount)
    this.callbacks.onShowRecovery()
    this.scheduleNextRecoveryRetry()
  }

  private onEnterStreamPending(): void {
    this.degradedRecoveryDeferralCount = 0
    this.streamPendingRetryCount = 0
    this.streamPendingStartTime = Date.now()
    this.streamPendingInterval = STREAM_PENDING_INTERVAL_MS
    this.startSilentRetry('stream_pending')
    this.callbacks.onShowStreamPending()
    this.scheduleNextStreamPendingRetry(STREAM_PENDING_INITIAL_RETRY_MS)
  }

  /**
   * ✅ v2.0.0 新增：进入画面停滞状态
   *
   * @description
   * 当 currentTime 连续不变超过 VIDEO_STALLED_TIMEOUT_MS 时进入此状态。
   * 场景：声音继续播放但画面卡住（常见于网络波动/解码问题）。
   * 行为：显示恢复中提示，启动自动重试机制。
   */
  private onEnterVideoStalled(): void {
    this.degradedRecoveryDeferralCount = 0
    this.videoStalledStartTime = 0 // 重置追踪时间
    // 复用 RECOVERING 的重试机制
    this.startSilentRetry('recovering', this.getRecoveryRetryBudget(), undefined, this.recoveryRetryCount)
    this.callbacks.onShowRecovery()
    this.scheduleNextRecoveryRetry()
  }

  private onEnterFatal(): void {
    this.degradedRecoveryDeferralCount = 0
    this.callbacks.onFatalStop()
    // 进入 FATAL 后复用当前静默重试上下文。
    // 若此前已在 RECOVERING 中耗尽总次数，则此处直接展示弹层，不再开启第二轮重试。
    // 若是直接 fatal/force_reload 进入，则仍允许在 FATAL 内执行本轮静默重试。
    const preserveStartedAt = this.activeSilentRetry?.startedAt
    this.startSilentRetry('fatal', this.getRecoveryRetryBudget(), preserveStartedAt, this.recoveryRetryCount)
    this.scheduleNextRecoveryRetry()
  }

  // ============================================
  // RECOVERING / FATAL：自动重试
  // ============================================

  private getRecoveryRetryBudget(): number {
    const strategy = this.callbacks.getStrategyKind?.()
    if (strategy === 'mp-live-m3u8') {
      return Math.max(MAX_AUTO_RETRY, RETRY_DELAYS_MS.length)
    }

    return RECOVERY_RETRY_MAX
  }

  private scheduleNextRecoveryRetry(): void {
    // 检测是否为 m3u8 策略
    const strategy = this.callbacks.getStrategyKind?.()
    const isM3u8Live = strategy === 'mp-live-m3u8'
    const maxRetry = this.getRecoveryRetryBudget()

    if (this.recoveryRetryCount >= maxRetry) {
      if (this.state.value === HealthState.RECOVERING) {
        console.warn('[HealthMonitor] RECOVERING 重试耗尽，升级 FATAL')
        this.transitionTo(HealthState.FATAL)
        return
      }
      // FATAL 重试用尽 → 展示错误弹层
      console.warn('[HealthMonitor] 自动静默重试已达上限，展示错误弹层等待用户操作')
      this.callbacks.onSilentRetryExhausted?.(this.getSilentRetrySnapshot())
      this.revealFatalOverlay()
      return
    }

    // m3u8：指数退避 2/4/8s；其他：固定间隔
    const delayMs = isM3u8Live
      ? RETRY_DELAYS_MS[Math.min(this.recoveryRetryCount, RETRY_DELAYS_MS.length - 1)]
      : RECOVERY_RETRY_INTERVAL_MS

    // m3u8：确认窗口使用 STALL_CONFIRM_MS（3s）；其他：RECOVERY_CONFIRM_MS（2s）
    const confirmMs = isM3u8Live ? STALL_CONFIRM_MS : RECOVERY_CONFIRM_MS

    this.recoveryScheduleTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      async () => {
        this.recoveryScheduleTimer = null
        if (this.isDestroyed) return
        const currentState = this.state.value
        if (
          currentState !== HealthState.RECOVERING
          && currentState !== HealthState.FATAL
          && currentState !== HealthState.VIDEO_STALLED
        ) return

        this.recoveryRetryCount++
        if (this.activeSilentRetry) {
          this.activeSilentRetry.attempt = this.recoveryRetryCount
        }
        this.callbacks.onSilentRetryAttempt?.(this.getSilentRetrySnapshot())
        console.log(`[HealthMonitor] 自动静默重试 (${this.recoveryRetryCount}/${maxRetry})，delay=${delayMs}ms`)

        try {
          await this.callbacks.onRetryPlay()

          const stateAfterRetryInvoke = this.state.value
          if (
            stateAfterRetryInvoke !== HealthState.RECOVERING
            && stateAfterRetryInvoke !== HealthState.FATAL
            && stateAfterRetryInvoke !== HealthState.VIDEO_STALLED
          ) {
            return
          }

          // play() 后等待恢复确认
          await new Promise<void>((resolve) => {
            this.recoveryWaitResolve = resolve
            this.recoveryConfirmTimer = globalTimerRegistry.setTimeout(
              TimerNamespace.PLAYER,
              () => { this.recoveryConfirmTimer = null; this.recoveryWaitResolve = null; resolve() },
              confirmMs,
              'HealthMonitor-RecoveryConfirm',
            )
          })

          if (this.isDestroyed) return

          const stateAfterConfirmWait = this.state.value
          if (
            stateAfterConfirmWait !== HealthState.RECOVERING
            && stateAfterConfirmWait !== HealthState.FATAL
            && stateAfterConfirmWait !== HealthState.VIDEO_STALLED
          ) {
            return
          }

          // m3u8 策略：重试中 play 信号已 defer 到此 confirm 窗口，
          // 通过 receivedPlaySignalInRecovery 判断是否收到过稳定 play 信号
          if (isM3u8Live) {
            // m3u8 策略：重试中 play 信号已 defer，此处检查 confirm 窗口验证结果
            if (this.receivedPlaySignalInRecovery) {
              console.log('[HealthMonitor] m3u8 恢复确认通过：重试 play 信号在 confirm 窗口内稳定')
              this.transitionTo(HealthState.HEALTHY)
              return
            }
            console.log(`[HealthMonitor] m3u8 重试后 ${confirmMs}ms 未收到 play 信号，继续下一轮`)
            this.scheduleNextRecoveryRetry()
          } else {
            // mp4 策略：使用 timeupdate 连续信号确认恢复
            if (this.receivedPlaySignalInRecovery) {
              console.log('[HealthMonitor] 恢复确认通过：play 信号后无 waiting 事件')
              this.transitionTo(HealthState.HEALTHY)
              return
            }
            this.scheduleNextRecoveryRetry()
          }
        }
        catch (err) {
          console.warn(`[HealthMonitor] 重试 play() 失败 (${this.recoveryRetryCount}/${maxRetry}):`, err)
          this.scheduleNextRecoveryRetry()
        }
      },
      delayMs,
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

  private shouldEnableWatchdog(): boolean {
    const strategy = this.callbacks.getStrategyKind?.()
    // 直播分包 m3u8 已有 waiting / pause / error + 主动探测 恢复链路，
    // 不再需要额外的“无信号 watchdog”降级，否则容易与会话确认成功后的 loading 态冲突并误伤。
    return strategy !== 'mp-live-m3u8'
  }

  private restartWatchdog(): void {
    this.clearWatchdog()
    if (!this.shouldEnableWatchdog()) {
      console.log('[HealthMonitor] m3u8策略跳过健康哨兵：改由主动探测与可靠事件驱动恢复')
      return
    }

    // ✅ 版本号机制：每次重启增加版本号，用于阻止已入事件队列的旧回调执行。
    const currentVersion = ++this.watchdogVersion

    // ✅ v3.0.0 重构：watchdog 统一复用外部 isPlaybackActive callback
    // mp4 / 其他策略继续依赖 timeupdate / currentTime 推进；
    // m3u8 已在 shouldEnableWatchdog() 中禁用。
    const watchdogDelayMs = this.callbacks.getWatchdogDelay?.()
      ?? HEALTH_WATCHDOG_MS + RECOVERY_ACTIVE_MS + PLAYBACK_SIGNAL_GRACE_MS

    // 非 m3u8 策略，检查窗口使用基础值（依赖 timeupdate 信号窗口）
    const strategy = this.callbacks.getStrategyKind?.()
    const watchdogCheckWindowMs = HEALTH_WATCHDOG_MS + RECOVERY_ACTIVE_MS

    this.watchdogTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        this.watchdogTimer = null
        // ✅ 版本号检查：阻止已入队列的旧回调执行
        if (currentVersion !== this.watchdogVersion) {
          console.log('[HealthMonitor] 健康哨兵: 版本号不匹配，跳过旧回调', {
            currentVersion,
            latestVersion: this.watchdogVersion,
          })
          return
        }
        if (this.state.value !== HealthState.HEALTHY) return

        const isActive = this.isPlaybackActive(watchdogCheckWindowMs)

        if (isActive) {
          // 仍在活跃，重启哨兵
          this.restartWatchdog()
          return
        }

        // 无信号 → 降级
        console.warn('[HealthMonitor] 健康哨兵: 无播放信号，进入 DEGRADED', {
          watchdogDelayMs,
          watchdogCheckWindowMs,
          watchdogVersion: currentVersion,
          ...(this.callbacks.getPlaybackDebugSnapshot?.() ?? {}),
        })
        this.transitionTo(HealthState.DEGRADED)
      },
      watchdogDelayMs,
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
        this.clearStreamPendingRecoveryTimer() // ✅ v2.1.3 新增
        break
      case HealthState.HEALTHY:
        this.clearHealthyStableTimer()
        this.clearWatchdog()
        this.clearStallCheckTimers() // ✅ v2.1.9 新增：清理卡顿检测
        break
    }
  }

  private clearAllTimers(): void {
    this.clearDegradedTimer()
    this.clearRecoveryTimers()
    this.clearStreamPendingTimer()
    this.clearStreamPendingRecoveryTimer() // ✅ v2.1.3 新增
    this.clearHealthyStableTimer()
    this.clearWatchdog()
    this.clearVideoStalledTimer() // ✅ v2.0.0 新增
    this.clearStallCheckTimers() // ✅ v2.1.9 新增
  }

  /**
   * @deprecated v2.1.8 已弃用。恢复计数现在在 onEnterHealthy 中立即重置。
   * 保留方法体供未来可能的重试预算策略参考。
   */
  private scheduleHealthyBudgetReset(_fromState: HealthState): void {
    this.clearHealthyStableTimer()
    // 已在 onEnterHealthy 中直接重置 recoveryRetryCount = 0
    return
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

  /**
   * ✅ v2.1.7 新增：解除恢复确认等待
   *
   * 在 RECOVERING 状态下，play 信号不直接跳 HEALTHY，
   * 而是解除 recoveryConfirmTimer 等待，让 scheduleNextRecoveryRetry
   * 中的恢复确认做最终验证。
   */
  private resolveRecoveryWait(): void {
    this.receivedPlaySignalInRecovery = true
    if (this.recoveryConfirmTimer) {
      globalTimerRegistry.clearTimeout(this.recoveryConfirmTimer)
      this.recoveryConfirmTimer = null
    }
    if (this.recoveryWaitResolve) {
      this.recoveryWaitResolve()
      this.recoveryWaitResolve = null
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
