/**
 * @module modules/watch/WatchLifecycleOrchestrator
 * @description 观看时长生命周期编排器
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 *
 * @description
 * 统一编排观看时长的生命周期：
 *
 * ## 核心职责
 * 1. 初始化：setup 设置课程详情和房间配置
 * 2. 暂离处理：onHide 设置 generation + 进入 PAUSED + 上报区间
 * 3. 恢复处理：onShow 三阶段门禁（generation → 状态刷新 → 播放器检查）
 * 4. 播放器错误：onPlayerError 进入 PAUSED + 禁止上报
 * 5. 重试成功：onPlayerRetrySuccess 课程二次确认 + 恢复计时
 * 6. 课程结束：onCourseEnded 进入 FINALIZED + 最终上报
 * 7. 清理：cleanup 使 generation 失效 + 最终上报 + 重置
 *
 * ## 三阶段恢复门禁
 * 1. generation 检查：确保恢复请求未被 cleanup 取消
 * 2. 状态确认：使用外部预刷新结果或信任本地状态
 * 3. 播放器检查：通过 PlayerWatchGate 验证播放器状态
 *
 * ## 取消机制
 * - onHide 时设置新 generation
 * - cleanup 时使 generation 失效
 * - onShow 时检查 generation 是否匹配
 *
 * @example
 * ```typescript
 * const orchestrator = new WatchLifecycleOrchestrator(engine, reporter, gate)
 *
 * // 初始化
 * orchestrator.setup(courseDetail, roomConfig)
 *
 * // 页面隐藏
 * await orchestrator.onHide()
 *
 * // 页面显示（三阶段门禁）
 * await orchestrator.onShow()
 *
 * // 播放器错误
 * orchestrator.onPlayerError(error)
 *
 * // 重试成功
 * await orchestrator.onPlayerRetrySuccess()
 *
 * // 课程结束
 * await orchestrator.onCourseEnded()
 *
 * // 清理
 * await orchestrator.cleanup()
 * ```
 */

import type { JTLiveCourseDetail, JTLiveRoomConfig } from '../../types/room'
import type { OrchestratorResumeResult, WatchSessionData } from './types'
import type { PlayerError } from '../player/types'
import { CourseStatusEnum } from '../../types/course'
import { WatchSessionEvent, WatchSessionState } from './types'
import { WatchSessionEngine } from './WatchSessionEngine'
import { WatchReporter } from './WatchReporter'
import { PlayerWatchGate } from './PlayerWatchGate'

// ============================================
// WatchLifecycleOrchestrator 类
// ============================================

/**
 * 观看时长生命周期编排器
 *
 * @description
 * 统一编排所有生命周期事件，驱动 Engine 状态迁移。
 */
export class WatchLifecycleOrchestrator {
  // ============================================
  // 私有属性
  // ============================================

  private engine: WatchSessionEngine
  private reporter: WatchReporter
  private gate: PlayerWatchGate
  private config: { debug?: boolean }

  /** 课程详情 */
  private courseDetail: JTLiveCourseDetail | null = null

  /** 房间配置 */
  private roomConfig: JTLiveRoomConfig | null = null

  /** 保存的 generation（用于恢复验证） */
  private savedGeneration: string = ''

  /** 课程结束回调 */
  private onCourseEndedCallback?: () => void

  // ============================================
  // 构造函数
  // ============================================

  constructor(
    engine: WatchSessionEngine,
    reporter: WatchReporter,
    gate: PlayerWatchGate,
    config?: { debug?: boolean },
  ) {
    this.engine = engine
    this.reporter = reporter
    this.gate = gate
    this.config = config || { debug: false }

    // 注册状态变化回调
    this.engine.onStateChange(this.handleStateChange.bind(this))
  }

  // ============================================
  // 初始化
  // ============================================

  /**
   * 初始化观看会话
   *
   * @description
   * 设置课程详情和房间配置，初始化 Engine 和 Reporter。
   *
   * @param courseDetail 课程详情
   * @param roomConfig 房间配置
   */
  setup(courseDetail: JTLiveCourseDetail, roomConfig: JTLiveRoomConfig): void {
    this.courseDetail = courseDetail
    this.roomConfig = roomConfig

    // 初始化 Engine
    this.engine.setup()

    // 设置上报间隔（min/max → 动态生成首次间隔）和最大时长
    this.reporter.setupIntervalConfig(
      roomConfig.ongoingTimeSecondMin || 30,
      roomConfig.ongoingTimeSecondMax || 60,
    )
    this.reporter.config.maxDurationSeconds = Math.max(60, roomConfig.intervalTime || 600)

    // 如果课程状态为 success，开始计时
    if (courseDetail.status === CourseStatusEnum.success) {
      this.engine.transition(
        WatchSessionState.TRACKING,
        WatchSessionEvent.COURSE_CONFIRMED_STREAMING,
      )

      // 设置状态已确认
      this.engine.confirmStatus()
    }

    // 保存 generation
    this.savedGeneration = this.engine.data.currentGeneration

    console.info('[Orchestrator] setup 完成:', {
      courseStatus: courseDetail.status,
      playType: courseDetail.playType,
      hasLivePlayback: courseDetail.hasLivePlayback,
      engineState: this.engine.state,
      sessionId: this.engine.data.sessionId,
    })
  }

  // ============================================
  // 暂离处理（onHide）
  // ============================================

  /**
   * 页面隐藏处理
   *
   * @description
   * 暂离时执行：
   * 1. 设置新 generation（取消机制）
   * 2. Engine 进入 PAUSED
   * 3. 上报当前区间
   * 4. 标记状态未确认
   */
  async onHide(): Promise<void> {
    if (!this.courseDetail || !this.roomConfig) {
      return
    }

    if (this.config.debug) {
      console.debug('[Orchestrator] onHide 触发')
    }

    // 1. 设置新 generation（取消机制）
    this.savedGeneration = this.engine.setNewGeneration()
    // onHide 后强制要求 onShow 二次确认课程状态
    this.engine.unconfirmStatus()

    // 2. Engine 进入 PAUSED
    this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.APP_HIDE)

    // 3. 上报当前区间
    try {
      await this.reporter.reportInterval(this.courseDetail, this.roomConfig)
    } catch (err) {
      console.error('[Orchestrator] onHide 上报失败:', err)
    }

    if (this.config.debug) {
      console.debug('[Orchestrator] onHide 完成:', {
        generation: this.engine.data.currentGeneration,
        state: this.engine.state,
        effectiveSeconds: this.engine.getEffectiveWatchSeconds(),
      })
    }
  }

  // ============================================
  // 恢复处理（onShow - 三阶段门禁）
  // ============================================

  /**
   * 页面显示处理（三阶段门禁）
   *
   * @description
   * 恢复时执行三阶段门禁检查：
   * 1. generation 检查：确保恢复请求未被 cleanup 取消
   * 2. 状态确认：使用外部预刷新结果或信任本地状态
   * 3. 播放器检查：通过 PlayerWatchGate 验证播放器状态
   *
   * @param prefetchedStatus 外部已预刷新的课程状态。
   *   - 有值：长暂离（>5s）外层已调 API，直接复用，不再重复请求
   *   - 无值：短暂离（<5s）信任本地状态，直接确认
   *
   * @returns 恢复结果，供外层判断业务副作用
   */
  async onShow(prefetchedStatus?: CourseStatusEnum): Promise<OrchestratorResumeResult> {
    const emptyResult: OrchestratorResumeResult = { resumed: false, courseEnded: false }

    if (!this.courseDetail || !this.roomConfig) {
      return emptyResult
    }

    if (this.config.debug) {
      console.debug('[Orchestrator] onShow 触发, prefetched:', prefetchedStatus)
    }

    // 阶段 1：generation 检查
    if (!this.engine.checkGeneration(this.savedGeneration)) {
      if (this.config.debug) {
        console.warn('[Orchestrator] generation 不匹配，取消恢复:', {
          saved: this.savedGeneration,
          current: this.engine.data.currentGeneration,
        })
      }
      return emptyResult
    }

    // 检查 Engine 是否可以恢复
    if (!this.engine.canResume()) {
      if (this.config.debug) {
        console.warn('[Orchestrator] Engine 状态不可恢复:', {
          state: this.engine.state,
          finalReported: this.engine.isFinalReported(),
        })
      }
      return emptyResult
    }

    // 阶段 2：状态确认
    // 有预刷新结果 → 直接使用（外层已调 API，不重复请求）
    // 无预刷新结果 → 信任本地状态（短暂离场景）
    const effectiveStatus = prefetchedStatus ?? this.courseDetail.status

    // 检查课程是否已结束
    if (effectiveStatus !== CourseStatusEnum.success) {
      if (this.config.debug) {
        console.warn('[Orchestrator] 课程已结束，进入 FINALIZED:', effectiveStatus)
      }

      // 先进入 PAUSED（触发片段累计）
      if (this.engine.state === WatchSessionState.TRACKING) {
        this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.COURSE_NOT_STREAMING)
      }

      // 上报最后区间
      try {
        await this.reporter.reportInterval(this.courseDetail, this.roomConfig)
      } catch (err) {
        console.error('[Orchestrator] onShow 检测课程结束区间上报失败:', err)
      }

      // 再进入 FINALIZED
      this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.COURSE_NOT_STREAMING)
      await this.reporter.finalReport(this.courseDetail, this.roomConfig)

      // 课程结束回调由 handleStateChange 统一触发，避免重复调用
      return { resumed: false, courseEnded: true }
    }

    // 确认状态有效
    this.engine.confirmStatus()

    // 阶段 3：播放器状态检查
    const gateResult = await this.gate.checkCanResume()
    if (!gateResult.canResume) {
      if (this.config.debug) {
        console.warn('[Orchestrator] 播放器状态不可恢复:', gateResult.reason)
      }

      // 保持 PAUSED 状态，等待播放器恢复
      return emptyResult
    }

    // 所有检查通过，恢复计时
    this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.APP_SHOW)

    if (this.config.debug) {
      console.debug('[Orchestrator] onShow 完成，恢复计时:', {
        state: this.engine.state,
        effectiveSeconds: this.engine.getEffectiveWatchSeconds(),
        pauseDuration: this.engine.getAccumulatedPauseSeconds(),
      })
    }

    return { resumed: true, courseEnded: false }
  }

  // ============================================
  // 播放器事件处理
  // ============================================

  /**
   * 播放器开始播放
   */
  onPlayerPlay(): void {
    const currentState = this.engine.state

    console.info('[Orchestrator] onPlayerPlay 触发:', {
      currentState,
      statusConfirmed: this.engine.isStatusConfirmed(),
    })

    // IDLE → TRACKING：首次播放（回放/录播场景，setup 未自动进入 TRACKING）
    if (currentState === WatchSessionState.IDLE) {
      this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.PLAYER_PLAYING)
      this.engine.confirmStatus()
      console.info('[Orchestrator] IDLE → TRACKING 完成, tick 应启动')
      return
    }

    // PAUSED → TRACKING：恢复播放
    if (currentState === WatchSessionState.PAUSED) {
      // 检查状态是否已确认
      if (!this.engine.isStatusConfirmed()) {
        console.warn('[Orchestrator] PAUSED 但状态未确认，忽略 play 事件')
        return
      }

      // 注意：不再做 gate.canTrackSignal() 二次检查
      // 调用方（watcher / handlePlay）已做过门禁检查，二次检查在播放器状态快速变化时引入竞态

      this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.PLAYER_PLAYING)
      console.info('[Orchestrator] PAUSED → TRACKING 完成')
    }
  }

  /**
   * 播放器暂停
   */
  onPlayerPause(): void {
    // 仅在 TRACKING 状态下响应
    if (this.engine.state === WatchSessionState.TRACKING) {
      this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.PLAYER_NOT_PLAYING)
    }
  }

  /**
   * 播放器错误
   *
   * @description
   * 播放器 error 时：
   * - Engine 进入 PAUSED
   * - 设置状态未确认
   * - 禁止上报
   */
  onPlayerError(error: PlayerError): void {
    if (this.config.debug) {
      console.debug('[Orchestrator] 播放器错误:', error.errMsg || error.message)
    }

    // Engine 进入 PAUSED
    this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.PLAYER_ERROR)

    // 设置状态未确认
    this.engine.unconfirmStatus()

    if (this.config.debug) {
      console.debug('[Orchestrator] 已进入 PAUSED，禁止上报')
    }
  }

  /**
   * 播放器重试成功
   *
   * @description
   * 重试成功且验证通过后：
   * 1. 课程状态二次确认
   * 2. 播放器状态检查
   * 3. 恢复计时
   */
  async onPlayerRetrySuccess(): Promise<void> {
    if (!this.courseDetail || !this.roomConfig) {
      return
    }

    if (this.config.debug) {
      console.debug('[Orchestrator] 播放器重试成功')
    }

    // 1. 课程状态二次确认
    if (this.isCourseAlreadyEnded()) {
      if (this.config.debug) {
        console.warn('[Orchestrator] 课程已结束，进入 FINALIZED')
      }

      // 先进入 PAUSED（触发片段累计）
      if (this.engine.state === WatchSessionState.TRACKING) {
        this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.COURSE_ENDED)
      }

      // 上报最后区间
      try {
        await this.reporter.reportInterval(this.courseDetail, this.roomConfig)
      } catch (err) {
        console.error('[Orchestrator] onPlayerRetrySuccess 检测课程结束区间上报失败:', err)
      }

      // 再进入 FINALIZED
      this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.COURSE_ENDED)
      await this.reporter.finalReport(this.courseDetail, this.roomConfig)

      // 课程结束回调由 handleStateChange 统一触发，避免重复调用
      return
    }

    // 2. 播放器状态检查
    const gateResult = await this.gate.checkCanResume()
    if (!gateResult.canResume) {
      if (this.config.debug) {
        console.warn('[Orchestrator] 播放器状态不可恢复:', gateResult.reason)
      }
      return
    }

    // 3. 恢复计时
    // 设置状态已确认，允许上报
    this.engine.confirmStatus()
    this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.PLAYER_RETRY_SUCCESS)

    if (this.config.debug) {
      console.debug('[Orchestrator] 重试成功，恢复计时')
    }
  }

  // ============================================
  // 课程事件处理
  // ============================================

  /**
   * 课程结束
   *
   * @description
   * 课程结束时：
   * 1. 先进入 PAUSED（触发当前片段累计）
   * 2. 上报最后区间
   * 3. 再进入 FINALIZED
   * 4. 执行最终上报
   *
   * @fix 课程结束时先上报最后区间，再最终上报
   */
  async onCourseEnded(): Promise<void> {
    if (!this.courseDetail || !this.roomConfig) {
      return
    }

    if (this.config.debug) {
      console.debug('[Orchestrator] 课程结束')
    }

    // 1. 先进入 PAUSED（触发当前片段累计）
    if (this.engine.state === WatchSessionState.TRACKING) {
      this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.COURSE_ENDED)
    }

    // 2. 上报最后区间
    try {
      await this.reporter.reportInterval(this.courseDetail, this.roomConfig)
      if (this.config.debug) {
        console.debug('[Orchestrator] 课程结束区间上报成功')
      }
    } catch (err) {
      console.error('[Orchestrator] 课程结束区间上报失败:', err)
    }

    // 3. 再进入 FINALIZED
    this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.COURSE_ENDED)

    // 4. 执行最终上报
    await this.reporter.finalReport(this.courseDetail, this.roomConfig)

    if (this.config.debug) {
      console.debug('[Orchestrator] 课程结束处理完成')
    }
  }

  /**
   * 离开直播间
   *
   * @description
   * 用户主动离开时：
   * 1. 先进入 PAUSED（触发当前片段累计）
   * 2. 上报最后区间
   * 3. 再进入 FINALIZED
   * 4. 执行最终上报
   *
   * @fix 离开直播间时先上报最后区间，再最终上报
   */
  async onLeaveRoom(): Promise<void> {
    if (!this.courseDetail || !this.roomConfig) {
      return
    }

    if (this.config.debug) {
      console.debug('[Orchestrator] 离开直播间')
    }

    // 1. 先进入 PAUSED（触发当前片段累计）
    if (this.engine.state === WatchSessionState.TRACKING) {
      this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.LEAVE_ROOM)
    }

    // 2. 上报最后区间
    try {
      await this.reporter.reportInterval(this.courseDetail, this.roomConfig)
      if (this.config.debug) {
        console.debug('[Orchestrator] 离开直播间区间上报成功')
      }
    } catch (err) {
      console.error('[Orchestrator] 离开直播间区间上报失败:', err)
    }

    // 3. 再进入 FINALIZED
    this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.LEAVE_ROOM)

    // 4. 执行最终上报
    await this.reporter.finalReport(this.courseDetail, this.roomConfig)

    if (this.config.debug) {
      console.debug('[Orchestrator] 离开直播间处理完成')
    }
  }

  // ============================================
  // 清理
  // ============================================

  /**
   * 清理观看会话
   *
   * @description
   * cleanup 时执行：
   * 1. 使 generation 失效（取消所有恢复尝试）
   * 2. 如果未最终上报，先上报区间再最终上报
   * 3. 重置 Engine 和 Reporter
   *
   * @fix 清理时先上报最后区间，再最终上报
   */
  async cleanup(): Promise<void> {
    if (this.config.debug) {
      console.debug('[Orchestrator] 开始清理')
    }

    // 1. 使 generation 失效
    this.engine.invalidateGeneration()

    // 2. 如果未最终上报且有上下文，先上报区间再最终上报
    if (!this.engine.isFinalReported() && this.courseDetail && this.roomConfig) {
      // 先进入 PAUSED（如果还在 TRACKING，触发片段累计）
      if (this.engine.state === WatchSessionState.TRACKING) {
        this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.LEAVE_ROOM)
      }

      // 上报最后区间
      try {
        await this.reporter.reportInterval(this.courseDetail, this.roomConfig)
        if (this.config.debug) {
          console.debug('[Orchestrator] cleanup 区间上报成功')
        }
      } catch (err) {
        console.error('[Orchestrator] cleanup 区间上报失败:', err)
      }

      // 最终上报
      try {
        await this.reporter.finalReport(this.courseDetail, this.roomConfig)
      } catch (err) {
        console.error('[Orchestrator] 最终上报失败:', err)
      }
    }

    // 3. 重置 Engine 和 Reporter
    this.engine.reset()
    this.reporter.reset()

    // 4. 清空引用
    this.courseDetail = null
    this.roomConfig = null
    this.savedGeneration = ''

    if (this.config.debug) {
      console.debug('[Orchestrator] 清理完成')
    }
  }

  // ============================================
  // 状态变化处理
  // ============================================

  /**
   * 状态变化回调处理
   */
  private handleStateChange(
    newState: WatchSessionState,
    oldState: WatchSessionState,
    event: WatchSessionEvent,
    data: WatchSessionData,
  ): void {
    if (this.config.debug) {
      console.debug('[Orchestrator] 状态变化:', {
        from: oldState,
        to: newState,
        event,
        sessionId: data.sessionId,
        effectiveSeconds: this.engine.getEffectiveWatchSeconds(),
      })
    }

    // 进入 FINALIZED 状态时触发课程结束回调
    if (newState === WatchSessionState.FINALIZED && oldState !== WatchSessionState.FINALIZED) {
      this.onCourseEndedCallback?.()
    }
  }

  // ============================================
  // 辅助方法
  // ============================================

  /**
   * 检查课程是否已结束
   */
  private isCourseAlreadyEnded(): boolean {
    if (!this.courseDetail?.playEndTime) {
      return false
    }

    const endTimestamp = new Date(this.courseDetail.playEndTime.replace(' ', 'T')).getTime()
    if (endTimestamp <= 0) {
      return false
    }

    return Date.now() >= endTimestamp
  }

  /**
   * 设置课程结束回调
   */
  setOnCourseEndedCallback(callback: () => void): void {
    this.onCourseEndedCallback = callback
  }

  /**
   * 获取调试信息
   */
  getDebugInfo(): {
    engine: ReturnType<WatchSessionEngine['getDebugInfo']>
    gate: ReturnType<PlayerWatchGate['getDebugInfo']>
    courseDetail: JTLiveCourseDetail | null
    roomConfig: JTLiveRoomConfig | null
    savedGeneration: string
  } {
    return {
      engine: this.engine.getDebugInfo(),
      gate: this.gate.getDebugInfo(),
      courseDetail: this.courseDetail,
      roomConfig: this.roomConfig,
      savedGeneration: this.savedGeneration,
    }
  }
}
