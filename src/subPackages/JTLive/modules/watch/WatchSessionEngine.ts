/**
 * @module modules/watch/WatchSessionEngine
 * @description 观看会话状态机
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 *
 * @description
 * 统一管理观看时长状态机，实现「Effective Watch Session」设计：
 *
 * ## 核心职责
 * 1. 状态管理：IDLE → TRACKING → PAUSED → FINALIZED 四状态
 * 2. 状态迁移：事件驱动，严格校验迁移规则
 * 3. 时间计算：有效观看时间（不含暂离）
 * 4. 暂停追踪：记录暂停时长，排除在上报区间外
 *
 * ## 设计原则
 * - 单一数据源：所有时间数据由 Engine 统一管理
 * - 事件驱动：状态迁移由事件触发，不直接暴露状态修改
 * - 门禁机制：FINALIZED 状态禁止任何迁移
 * - 幂等上报：finalReported 标记防止重复最终上报
 *
 * @example
 * ```typescript
 * const engine = new WatchSessionEngine({ debug: true })
 *
 * // 初始化
 * engine.setup()
 *
 * // 开始计时
 * engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.COURSE_CONFIRMED_STREAMING)
 *
 * // 暂离
 * engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.APP_HIDE)
 *
 * // 获取有效观看时间
 * const seconds = engine.getEffectiveWatchSeconds()
 *
 * // 课程结束
 * engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.COURSE_ENDED)
 *
 * // 清理
 * engine.reset()
 * ```
 */

import type {
  WatchReportSegment,
  WatchSessionData,
  WatchSessionEngineConfig,
  WatchStateChangeCallback,
} from './types'
import { WatchSessionEvent, WatchSessionState } from './types'
import { reportWatchStatusConfirm } from '../player/liveMonitor'


// ============================================
// 工具函数
// ============================================

/**
 * 生成唯一 ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

// ============================================
// WatchSessionEngine 类
// ============================================

/**
 * 观看会话状态机
 *
 * @description
 * 统一管理观看时长的状态和数据，不依赖网络和播放器。
 * 只有 Orchestrator 能调用 transition() 方法。
 */
export class WatchSessionEngine {
  // ============================================
  // 私有属性
  // ============================================

  /** 当前状态 */
  private _state: WatchSessionState = WatchSessionState.IDLE

  /** 状态数据 */
  private _data: WatchSessionData

  /** 配置 */
  private _config: WatchSessionEngineConfig

  /** 状态变化回调列表 */
  private _stateChangeCallbacks: WatchStateChangeCallback[] = []

  // ============================================
  // 公共属性（只读）
  // ============================================

  /** 获取当前状态 */
  get state(): WatchSessionState {
    return this._state
  }

  /** 获取状态数据 */
  get data(): WatchSessionData {
    return this._data
  }

  // ============================================
  // 构造函数
  // ============================================

  constructor(config?: WatchSessionEngineConfig) {
    this._config = config || {}
    this._data = this.createInitialData()
  }

  // ============================================
  // 初始化
  // ============================================

  /**
   * 创建初始数据
   */
  private createInitialData(): WatchSessionData {
    return {
      sessionId: '',
      accumulatedEffectiveSeconds: 0,
      segmentStartedAt: null,
      pendingReportSegments: [],
      lastReportedEffectiveSeconds: 0,
      finalReported: false,
      initReported: false,
      statusConfirmed: false,
      pauseStartTime: null,
      accumulatedPauseDuration: 0,
      currentGeneration: '',
      pauseReason: null,
    }
  }

  /**
   * 初始化会话
   *
   * @description
   * 设置 sessionId 和 generation，准备开始计时。
   */
  setup(): void {
    this._data = this.createInitialData()
    this._data.sessionId = generateId()
    this._data.currentGeneration = generateId()
    this._state = WatchSessionState.IDLE

    if (this._config.debug) {
    }
  }

  // ============================================
  // 状态迁移（核心逻辑）
  // ============================================

  /**
   * 状态迁移
   *
   * @description
   * 事件驱动的状态迁移，严格校验迁移规则。
   *
   * 迁移规则：
   * - FINALIZED 状态禁止任何迁移
   * - IDLE → TRACKING：开始计时
   * - TRACKING → PAUSED：累计当前片段，记录暂停开始时间
   * - PAUSED → TRACKING：累计暂停时长，开始新片段
   * - * → FINALIZED：清空片段起点
   *
   * @param newState 目标状态
   * @param event 触发事件
   * @returns 是否迁移成功
   */
  transition(newState: WatchSessionState, event: WatchSessionEvent): boolean {
    const oldState = this._state

    // 1. 检查迁移是否允许
    if (!this.canTransition(newState, event)) {
      if (this._config.debug) {
        console.warn('[WatchSessionEngine] 状态迁移被拒绝:', {
          from: oldState,
          to: newState,
          event,
          reason: this._state === WatchSessionState.FINALIZED
            ? 'FINALIZED 状态禁止迁移'
            : '迁移规则不允许',
        })
      }
      return false
    }

    // 2. 执行迁移前的数据处理
    this.processTransition(oldState, newState, event)

    // 3. 更新状态
    this._state = newState

    // 4. 通知状态变化
    this.notifyStateChange(newState, oldState, event)

    if (this._config.debug) {
    }

    return true
  }

  /**
   * 检查迁移是否允许
   */
  private canTransition(newState: WatchSessionState, event: WatchSessionEvent): boolean {
    // FINALIZED 状态禁止任何迁移
    if (this._state === WatchSessionState.FINALIZED) {
      return false
    }

    // 目标状态与当前状态相同，允许（用于事件记录）
    if (newState === this._state) {
      return true
    }

    // 迁移规则矩阵
    const allowedTransitions: Record<WatchSessionState, WatchSessionState[]> = {
      [WatchSessionState.IDLE]: [WatchSessionState.TRACKING, WatchSessionState.FINALIZED],
      [WatchSessionState.TRACKING]: [WatchSessionState.PAUSED, WatchSessionState.FINALIZED],
      [WatchSessionState.PAUSED]: [WatchSessionState.TRACKING, WatchSessionState.FINALIZED],
      [WatchSessionState.FINALIZED]: [], // 已在上面处理
    }

    return allowedTransitions[this._state]?.includes(newState) ?? false
  }

  /**
   * 处理迁移前的数据
   *
   * @description
   * 根据迁移类型执行相应的数据处理：
   * - TRACKING → PAUSED：累计当前片段，记录暂停开始时间
   * - PAUSED → TRACKING：累计暂停时长，开始新片段
   * - * → FINALIZED：清空片段起点
   */
  private processTransition(
    oldState: WatchSessionState,
    newState: WatchSessionState,
    event: WatchSessionEvent,
  ): void {
    const now = Date.now()

    // IDLE -> TRACKING：启动首段计时片段
    if (oldState === WatchSessionState.IDLE && newState === WatchSessionState.TRACKING) {
      this._data.segmentStartedAt = now
      this._data.pauseStartTime = null
      this._data.pauseReason = null
    }

    // TRACKING → PAUSED：累计当前片段，记录暂停开始时间
    if (oldState === WatchSessionState.TRACKING && newState === WatchSessionState.PAUSED) {
      this.closeCurrentSegment(now)

      // 清空片段起点
      this._data.segmentStartedAt = null

      // 记录暂停开始时间
      this._data.pauseStartTime = now
      this._data.pauseReason = event

      // 设置状态未确认（恢复时需要刷新）
      if (event === WatchSessionEvent.APP_HIDE) {
        this._data.statusConfirmed = false
      }
    }

    // PAUSED → TRACKING：累计暂停时长，开始新片段
    if (oldState === WatchSessionState.PAUSED && newState === WatchSessionState.TRACKING) {
      // 累计暂停时长
      if (this._data.pauseStartTime !== null) {
        const pauseDuration = now - this._data.pauseStartTime
        this._data.accumulatedPauseDuration += pauseDuration

        if (this._config.debug) {
        }
      }

      // 清空暂停时间
      this._data.pauseStartTime = null
      this._data.pauseReason = null

      // 开始新片段
      this._data.segmentStartedAt = now

      // 设置状态已确认
      this.confirmStatus('processTransition:PAUSED_TO_TRACKING')

    }

    // * → FINALIZED：清空片段起点
    if (newState === WatchSessionState.FINALIZED) {
      // 如果还在 TRACKING，先累计当前片段
      if (oldState === WatchSessionState.TRACKING) {
        this.closeCurrentSegment(now)
      }

      this._data.segmentStartedAt = null
      this._data.pauseStartTime = null
    }
  }

  // ============================================
  // 时间计算
  // ============================================

  /**
   * 获取有效观看秒数
   *
   * @description
   * 计算有效观看时间（不含暂离时间）。
   *
   * 计算公式：
   * - TRACKING 状态：accumulated + runningSegment
   * - 非 TRACKING 状态：仅 accumulated
   *
   * @returns 有效观看秒数
   */
  getEffectiveWatchSeconds(): number {
    // 非 TRACKING 状态，返回累计值
    if (this._state !== WatchSessionState.TRACKING) {
      return Math.floor(this._data.accumulatedEffectiveSeconds)
    }

    // TRACKING 状态，加上当前运行片段
    const runningSegment = this._data.segmentStartedAt !== null
      ? (Date.now() - this._data.segmentStartedAt) / 1000
      : 0

    return Math.floor(this._data.accumulatedEffectiveSeconds + runningSegment)
  }

  /**
   * 获取区间秒数
   *
   * @description
   * 计算本次上报的区间（当前有效秒 - 上次已上报秒）。
   *
   * @returns 区间秒数（用于上报）
   */
  getIntervalSeconds(): number {
    const currentEffective = this.getEffectiveWatchSeconds()
    const interval = currentEffective - this._data.lastReportedEffectiveSeconds
    return Math.max(0, interval)
  }

  /**
   * 获取累计暂停时长（毫秒）
   */
  getAccumulatedPauseDuration(): number {
    return this._data.accumulatedPauseDuration
  }

  /**
   * 获取暂停时长（秒）
   */
  getAccumulatedPauseSeconds(): number {
    return Math.floor(this._data.accumulatedPauseDuration / 1000)
  }

  closeCurrentSegmentForReport(now = Date.now()): void {
    if (this._state !== WatchSessionState.TRACKING) return
    this.closeCurrentSegment(now)
    this._data.segmentStartedAt = now
  }

  getReportSegments(maxDurationSeconds: number): WatchReportSegment[] {
    let remaining = Math.max(0, Math.floor(maxDurationSeconds))
    if (remaining <= 0) return []

    const segments: WatchReportSegment[] = []
    for (const segment of this._data.pendingReportSegments) {
      if (remaining <= 0) break
      const durationSeconds = Math.min(segment.durationSeconds, remaining)
      if (durationSeconds <= 0) continue

      segments.push({
        startedAt: segment.startedAt,
        endedAt: segment.startedAt + durationSeconds * 1000,
        durationSeconds,
      })
      remaining -= durationSeconds
    }

    return segments
  }

  // ============================================
  // 上报相关
  // ============================================

  /**
   * 更新上次已上报秒数
   *
   * @description
   * 上报成功后调用，更新 lastReportedEffectiveSeconds。
   */
  updateLastReportedSeconds(): void {
    this._data.lastReportedEffectiveSeconds = this.getEffectiveWatchSeconds()

    if (this._config.debug) {
    }
  }

  /**
   * 按增量推进已上报基线。
   *
   * @description
   * Reporter 在失败补偿场景下会把失败区间先计入本地基线，
   * 后续成功请求只应继续推进当前新增区间，避免把补偿秒数重复计入基线。
   */
  advanceLastReportedSeconds(duration: number): void {
    if (duration <= 0) return
    const consumedDuration = Math.floor(duration)
    this._data.lastReportedEffectiveSeconds += consumedDuration
    this.consumeReportSegments(consumedDuration)
  }

  private closeCurrentSegment(now: number): void {
    const startedAt = this._data.segmentStartedAt
    if (startedAt === null || now <= startedAt) return

    const durationSeconds = Math.floor((now - startedAt) / 1000)
    if (durationSeconds <= 0) return

    const endedAt = startedAt + durationSeconds * 1000
    this._data.accumulatedEffectiveSeconds += durationSeconds
    this._data.pendingReportSegments.push({
      startedAt,
      endedAt,
      durationSeconds,
    })

    if (this._config.debug) {
    }
  }

  private consumeReportSegments(duration: number): void {
    let remaining = Math.max(0, Math.floor(duration))
    if (remaining <= 0) return

    while (remaining > 0 && this._data.pendingReportSegments.length > 0) {
      const segment = this._data.pendingReportSegments[0]
      if (segment.durationSeconds <= remaining) {
        remaining -= segment.durationSeconds
        this._data.pendingReportSegments.shift()
        continue
      }

      segment.startedAt += remaining * 1000
      segment.durationSeconds -= remaining
      remaining = 0
    }
  }

  /**
   * 标记最终上报完成
   *
   * @description
   * 最终上报成功后调用，设置 finalReported = true。
   */
  markFinalReported(): void {
    this._data.finalReported = true

    if (this._config.debug) {
    }
  }

  /**
   * 检查是否已最终上报
   */
  isFinalReported(): boolean {
    return this._data.finalReported
  }

  /**
   * 标记初始播放上报完成
   *
   * @description
   * init 上报成功后调用，设置 initReported = true。
   */
  markInitReported(): void {
    this._data.initReported = true

    if (this._config.debug) {
    }
  }

  /**
   * 检查是否已初始播放上报
   */
  isInitReported(): boolean {
    return this._data.initReported
  }

  // ============================================
  // 进度恢复与外部同步
  // ============================================

  /**
   * 从历史进度恢复
   *
   * @description
   * setup 时调用，恢复上次观看进度。
   * 用于初始化时从课程详情的 watchSec 字段恢复累计观看时长。
   *
   * @param watchSec 上次累计观看秒数
   */
  restoreProgress(watchSec: number): void {
    if (watchSec > 0) {
      this._data.accumulatedEffectiveSeconds = watchSec
      this._data.lastReportedEffectiveSeconds = watchSec

      if (this._config.debug) {
      }
    }
  }

  /**
   * 从外部同步进度（录播/回放模式）
   *
   * @description
   * handleTimeUpdate 时调用，仅确保 TRACKING 片段存在。
   * 播放器位置可能因为 seek、倍速、缓冲恢复等原因跳变，不能直接作为真实观看秒数。
   *
   * @param currentTime 播放器当前位置（秒）
   */
  syncFromExternal(_currentTime: number): void {
    if (this._state !== WatchSessionState.TRACKING) return

    if (this._data.segmentStartedAt === null) {
      this._data.segmentStartedAt = Date.now()

      if (this._config.debug) {
      }
    }
  }

  /**
   * 确保当前 TRACKING 片段已经建立。
   *
   * @description
   * 恢复链路里偶发会出现“状态已经是 TRACKING，但片段起点没有重新立起来”的情况。
   * 这时有效观看秒数不会继续增长，区间上报也会一直停在 0。
   *
   * 该方法只在 segmentStartedAt 为空时补一个起点，避免覆盖正常播放中的片段时间。
   *
   * @param now 片段起点时间戳，默认使用当前时间
   * @returns 是否实际补写了片段起点
   */
  ensureTrackingSegmentStarted(now: number = Date.now()): boolean {
    if (this._state !== WatchSessionState.TRACKING) return false
    if (this._data.segmentStartedAt !== null) return false

    this._data.segmentStartedAt = now

    if (this._config.debug) {
    }

    return true
  }

  // ============================================
  // 状态检查
  // ============================================

  /**
   * 检查是否可以恢复计时
   *
   * @description
   * 用于恢复门禁检查：
   * - 状态必须是 PAUSED
   * - 未最终上报
   * - generation 有效
   */
  canResume(): boolean {
    return this._state === WatchSessionState.PAUSED
      && !this._data.finalReported
      && this._data.currentGeneration !== ''
  }

  /**
   * 检查是否正在计时
   */
  isTracking(): boolean {
    return this._state === WatchSessionState.TRACKING
  }

  /**
   * 检查是否已暂停
   */
  isPaused(): boolean {
    return this._state === WatchSessionState.PAUSED
  }

  /**
   * 检查是否已结束
   */
  isFinalized(): boolean {
    return this._state === WatchSessionState.FINALIZED
  }

  /**
   * 检查状态是否已确认
   */
  isStatusConfirmed(): boolean {
    return this._data.statusConfirmed
  }

  /**
   * 确认状态有效性
   *
   * @description
   * 恢复门禁通过后调用，标记状态已确认，允许恢复计时和上报。
   * 封装 engine.data.statusConfirmed 的写操作，避免外部直接修改内部数据。
   */
  confirmStatus(scene: string = 'unknown'): void {
    this._data.statusConfirmed = true
    this.reportStatusConfirmLog('confirm', scene)
  }

  /**
   * 取消状态确认
   *
   * @description
   * 暂离、播放器错误等场景调用，标记状态未确认，
   * 恢复时必须重新刷新课程状态。
   * 封装 engine.data.statusConfirmed 的写操作，避免外部直接修改内部数据。
   */
  unconfirmStatus(scene: string = 'unknown'): void {
    this._data.statusConfirmed = false
    this.reportStatusConfirmLog('unconfirm', scene)
  }

  /**
   * 上报状态确认日志（腾讯 Aegis）
   */
  private reportStatusConfirmLog(action: 'confirm' | 'unconfirm', scene: string): void {
    try {
      reportWatchStatusConfirm({
        action,
        scene,
        sessionId: this._data.sessionId,
        state: this._state,
        pauseReason: this._data.pauseReason || '',
        statusConfirmed: this._data.statusConfirmed,
      })
    } catch (err) {
      if (this._config.debug) {
        console.warn('[WatchSessionEngine] 状态确认日志上报失败:', err)
      }
    }
  }


  // ============================================
  // 取消机制
  // ============================================

  /**
   * 设置新 generation
   *
   * @description
   * 暂离时调用，使旧 generation 失效。
   * 恢复时检查 generation 是否匹配。
   */
  setNewGeneration(): string {
    const oldGeneration = this._data.currentGeneration
    this._data.currentGeneration = generateId()

    if (this._config.debug) {
    }

    return this._data.currentGeneration
  }

  /**
   * 检查 generation 是否匹配
   */
  checkGeneration(generation: string): boolean {
    return this._data.currentGeneration === generation
  }

  /**
   * 使当前 generation 失效
   *
   * @description
   * cleanup 时调用，使所有恢复尝试失败。
   */
  invalidateGeneration(): void {
    this._data.currentGeneration = ''

    if (this._config.debug) {
    }
  }

  // ============================================
  // 状态变化通知
  // ============================================

  /**
   * 注册状态变化回调
   */
  onStateChange(callback: WatchStateChangeCallback): void {
    this._stateChangeCallbacks.push(callback)
  }

  /**
   * 移除状态变化回调
   */
  offStateChange(callback: WatchStateChangeCallback): void {
    const index = this._stateChangeCallbacks.indexOf(callback)
    if (index !== -1) {
      this._stateChangeCallbacks.splice(index, 1)
    }
  }

  /**
   * 通知状态变化
   */
  private notifyStateChange(
    newState: WatchSessionState,
    oldState: WatchSessionState,
    event: WatchSessionEvent,
  ): void {
    for (const callback of this._stateChangeCallbacks) {
      try {
        callback(newState, oldState, event, this._data)
      } catch (err) {
        console.error('[WatchSessionEngine] 状态变化回调执行失败:', err)
      }
    }
  }

  // ============================================
  // 重置与清理
  // ============================================

  /**
   * 重置所有状态和数据
   *
   * @description
   * cleanup 时调用，清空所有数据。
   */
  reset(): void {
    this._state = WatchSessionState.IDLE
    this._data = this.createInitialData()
    this._stateChangeCallbacks = []

    if (this._config.debug) {
    }
  }

  // ============================================
  // 调试方法
  // ============================================

  /**
   * 获取调试信息
   */
  getDebugInfo(): {
    state: WatchSessionState
    data: WatchSessionData
    effectiveSeconds: number
    intervalSeconds: number
    pauseDuration: number
  } {
    return {
      state: this._state,
      data: { ...this._data },
      effectiveSeconds: this.getEffectiveWatchSeconds(),
      intervalSeconds: this.getIntervalSeconds(),
      pauseDuration: this._data.accumulatedPauseDuration,
    }
  }
}
