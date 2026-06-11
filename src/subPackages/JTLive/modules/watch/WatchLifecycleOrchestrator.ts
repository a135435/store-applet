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
import type { OrchestratorResumeResult, WatchResumeResult, WatchSessionData } from './types'
import type { PlayerError } from '../player/types'
import { CourseStatusEnum } from '../../types/course'
import { WatchSessionEvent, WatchSessionState } from './types'
import type { OrchestratorConfig, WatchReadinessContext, WatchReadinessPurpose, WatchReadinessReason, WatchReadinessResult } from './types'
import { WatchSessionEngine } from './WatchSessionEngine'
import { WatchReporter } from './WatchReporter'
import { PlayerWatchGate } from './PlayerWatchGate'
import { reportWatchStatusConfirm } from '../player/liveMonitor'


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
  private config: OrchestratorConfig

  /** 课程详情 */
  private courseDetail: JTLiveCourseDetail | null = null

  /** 房间配置 */
  private roomConfig: JTLiveRoomConfig | null = null

  /** 保存的 generation（用于恢复验证） */
  private savedGeneration: string = ''

  /** 课程结束回调 */
  private onCourseEndedCallback?: () => void

  /**
   * 强制刷新当前累计进度。
   *
   * @description
   * 仅用于真正的终态场景（如课程结束 / 离房 / cleanup）。
   * 这些场景通常已经把 Engine 切到 PAUSED，常规 reportInterval 会因为状态门禁被跳过，
   * 因此这里统一走 forceReportProgress，确保最后一段累计时长不会丢失。
   *
   * 注意：暂停/恢复链路（如息屏、来电、断网）不能调用这里，
   * 否则会提前推进 lastReportedEffectiveSeconds，导致恢复后随机区间不再“接着原区间继续累计”。
   */
  private async flushCurrentProgress(scene: string): Promise<void> {
    if (!this.courseDetail || !this.roomConfig) {
      return
    }

    try {
      await this.reporter.forceReportProgress(this.courseDetail, this.roomConfig)
    } catch (err) {
      console.error(`[Orchestrator] ${scene} 强制进度上报失败:`, err)
    }
  }

  // ============================================
  // 构造函数
  // ============================================

  constructor(
    engine: WatchSessionEngine,
    reporter: WatchReporter,
    gate: PlayerWatchGate,
    config?: OrchestratorConfig,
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
    // maxDurationSeconds 对齐到实际上报间隔上限（ongoingTimeSecondMax），
    // 而非 periodInterval（intervalTime）。intervalTime 是服务端期望的单次最大时长，
    // 但实际上报节奏由 ongoingTimeSecondMin/Max 驱动；若 maxDuration 远大于上报间隔，
    // 当 accumulated 远超 lastReported 时（如 syncFromExternal 跳跃），
    // 每次 report 只消耗 maxDuration 秒，剩余大 interval 在下一 tick（1s 后）立即重触发，
    // 形成"N 次 × maxDuration"的连发上报。
    this.reporter.config.maxDurationSeconds = Math.min(
      400,
      Math.max(60, roomConfig.ongoingTimeSecondMax || roomConfig.intervalTime || 400),
    )

    // 如果课程状态为 success，仅确认“课程已开播”事实，
    // 不在 setup 阶段直接进入 TRACKING。
    //
    // 原因：
    // 1. 直播状态 success 只代表服务端判定“已开播”，不代表播放器已经真正出流。
    // 2. 小程序 video + m3u8 在流未就绪时，课程状态可能已 success，但播放器仍未真正播放。
    // 3. 若这里直接进入 TRACKING，会导致观看埋点、红包倒计时在“未真正播放”时提前启动。
    //
    // 真正进入 TRACKING 必须等待播放器 play / retry-success 等真实播放信号。
    if (courseDetail.status === CourseStatusEnum.success) {
      this.engine.confirmStatus('setup:course-status-success')
    } else {
      reportWatchStatusConfirm({
        action: 'no_permission',
        scene: `setup:course-status-not-success:${String(courseDetail.status)}`,
        sessionId: this.engine.data.sessionId,
        state: this.engine.state,
        pauseReason: this.engine.data.pauseReason || '',
        statusConfirmed: this.engine.isStatusConfirmed(),
      })

    }




    // 保存 generation
    this.savedGeneration = this.engine.data.currentGeneration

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
   * 3. 保留当前区间累计，等待恢复后继续按原随机周期上报
   * 4. 标记状态未确认
   */
  async onHide(): Promise<void> {
    if (!this.courseDetail || !this.roomConfig) {
      return
    }

    // 1. 设置新 generation（取消机制）
    this.savedGeneration = this.engine.setNewGeneration()
    // onHide 后强制要求 onShow 二次确认课程状态
    this.engine.unconfirmStatus('onHide')


    // 2. Engine 进入 PAUSED
    this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.APP_HIDE)

    // 3. 暂停场景不主动上报：
    // - onHide 同时承载 page-hide / audio-interruption / network-down 统一暂停入口
    // - 若这里强制上报，会直接重置随机区间基线
    // - 恢复后用户看到的就不是“继续原区间累计”，而是“从 0 重新计随机间隔”
    // 因此这里仅暂停，不推进 lastReportedEffectiveSeconds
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
    const emptyResult = (reason?: string): OrchestratorResumeResult => ({
      resumed: false,
      courseEnded: false,
      trackingState: this.engine.state,
      reason,
    })

    if (!this.courseDetail || !this.roomConfig) {
      return emptyResult('missing-course-context')
    }

    // 阶段 1：generation 检查
    if (!this.engine.checkGeneration(this.savedGeneration)) {
      if (this.config.debug) {
        console.warn('[Orchestrator] generation 不匹配，取消恢复:', {
          saved: this.savedGeneration,
          current: this.engine.data.currentGeneration,
        })
      }
      return emptyResult('generation-mismatch')
    }

    // 检查 Engine 是否可以恢复
    if (!this.engine.canResume()) {
      if (this.config.debug) {
        console.warn('[Orchestrator] Engine 状态不可恢复:', {
          state: this.engine.state,
          finalReported: this.engine.isFinalReported(),
        })
      }
      return emptyResult(`engine-state-${this.engine.state}`)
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
      await this.flushCurrentProgress('onShow-课程结束')

      // 再进入 FINALIZED
      this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.COURSE_NOT_STREAMING)
      await this.reporter.finalReport(this.courseDetail, this.roomConfig)

      // 课程结束回调由 handleStateChange 统一触发，避免重复调用
      return {
        resumed: false,
        courseEnded: true,
        trackingState: this.engine.state,
        reason: `course-status-${effectiveStatus}`,
      }
    }

    // 确认状态有效
    this.engine.confirmStatus('onShow:status-confirmed')

    // 阶段 3：播放器状态检查

    // page-show：页面前后台切换后的恢复检查，复用页面层的 session 稳定性口径。
    const gateResult = await this.gate.checkCanResume('page-show')
    if (!gateResult.canResume) {
      if (this.config.debug) {
        console.warn('[Orchestrator] 播放器状态不可恢复:', gateResult.reason)
      }

      // 保持 PAUSED 状态，等待播放器恢复
      return emptyResult(gateResult.reason || 'player-gate-blocked')
    }

    // 所有检查通过，恢复计时
    this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.APP_SHOW)

    return {
      resumed: true,
      courseEnded: false,
      trackingState: this.engine.state,
    }
  }

  // ============================================
  // 播放器事件处理
  // ============================================

  /**
   * 播放器开始播放
   */
  onPlayerPlay(): void {
    const currentState = this.engine.state

    // IDLE → TRACKING：首次播放（回放/录播场景，setup 未自动进入 TRACKING）
    if (currentState === WatchSessionState.IDLE) {
      this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.PLAYER_PLAYING)
      this.engine.confirmStatus('onPlayerPlay:idle-to-tracking')
      return
    }


    // PAUSED → TRACKING：恢复播放
    if (currentState === WatchSessionState.PAUSED) {
      // 检查状态是否已确认。
      // 兜底：仅当“播放器错误后恢复”且当前播放信号稳定时，允许自动确认，
      // 避免 play 事件被吞掉导致会话长期卡在 PAUSED。
      if (!this.engine.isStatusConfirmed()) {
        const pausedByPlayerError = this.engine.data.pauseReason === WatchSessionEvent.PLAYER_ERROR
        const canAutoConfirmFromPlay = pausedByPlayerError
          && this.courseDetail?.status === CourseStatusEnum.success
          && this.gate.canTrackSignal()
          && !this.gate.getHasError()
          && !this.gate.getIsRetrying()

        if (!canAutoConfirmFromPlay) {
          console.warn('[Orchestrator] PAUSED 但状态未确认，忽略 play 事件', {
            pauseReason: this.engine.data.pauseReason,
            playState: this.gate.getPlayState(),
            hasError: this.gate.getHasError(),
            isRetrying: this.gate.getIsRetrying(),
            courseStatus: this.courseDetail?.status,
          })
          return
        }

        this.engine.confirmStatus('onPlayerPlay:auto-confirm-after-player-error')
        console.warn('[Orchestrator] PAUSED 未确认但满足播放器错误恢复条件，自动确认并恢复计时')

      }

      // 注意：不再做 gate.canTrackSignal() 二次检查
      // 调用方（watcher / handlePlay）已做过门禁检查，二次检查在播放器状态快速变化时引入竞态

      this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.PLAYER_PLAYING)
    }

  }

  /**
   * 播放器暂停
   */
  onPlayerPause(): void {
    // 只要拉流成功就可以上报 播放器暂停 不停止上报
    // 仅在 TRACKING 状态下响应
    // if (this.engine.state === WatchSessionState.TRACKING) {
    //   this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.PLAYER_NOT_PLAYING)
    // }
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
    // 只要拉流成功就可以上报 播放器暂停 不停止上报
    // Engine 进入 PAUSED
    // this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.PLAYER_ERROR)
    // // 设置状态未确认
    // this.engine.unconfirmStatus('onPlayerError')


  }

  /**
   * 准备重试（预确认状态）
   *
   * @description
   * 在调用 player.play() 之前调用，用于：
   * - 确认状态（让 Engine 从 unconfirmed 变为 confirmed）
   * - 这样后续的 play 事件不会被忽略
   *
   * @remarks
   * 解决的问题：
   * 1. onPlayerError 调用 unconfirmStatus()
   * 2. 重试时调用 play()，触发 play 事件
   * 3. onPlayerPlay 检查 statusConfirmed (false) → 忽略 play 事件
   * 4. 导致播放器播放但计时系统没有响应
   *
   * 解决方案：
   * 1. 在 play() 之前调用 prepareRetry()
   * 2. 确认状态，允许 play 事件通过
   * 3. 验证成功后调用 onPlayerRetrySuccess() 完成恢复
   */
  prepareRetry(): void {
    // 确认状态，允许后续 play 事件通过
    this.engine.confirmStatus('prepareRetry')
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
  async onPlayerRetrySuccess(): Promise<WatchResumeResult> {
    const buildResult = (overrides?: Partial<WatchResumeResult>): WatchResumeResult => ({
      resumed: false,
      courseEnded: false,
      trackingState: this.engine.state,
      ...overrides,
    })

    if (!this.courseDetail || !this.roomConfig) {
      return buildResult({ reason: 'missing-course-context' })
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
      await this.flushCurrentProgress('onPlayerRetrySuccess-课程结束')

      // 再进入 FINALIZED
      this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.COURSE_ENDED)
      await this.reporter.finalReport(this.courseDetail, this.roomConfig)

      // 课程结束回调由 handleStateChange 统一触发，避免重复调用
      return buildResult({
        courseEnded: true,
        reason: 'course-ended',
      })
    }

    // 2. 播放器状态检查
    // retry-success：播放器重试成功后的恢复检查，复用页面层 retry 口径。
    const gateResult = await this.gate.checkCanResume('retry-success')
    if (!gateResult.canResume) {
      if (this.config.debug) {
        console.warn('[Orchestrator] 播放器状态不可恢复:', gateResult.reason)
      }
      return buildResult({
        reason: gateResult.reason || 'player-gate-blocked',
      })
    }

    // 3. 恢复计时
    // 设置状态已确认，允许上报
    this.engine.confirmStatus('onPlayerRetrySuccess')
    this.engine.transition(WatchSessionState.TRACKING, WatchSessionEvent.PLAYER_RETRY_SUCCESS)

    return buildResult({
      resumed: true,
      trackingState: this.engine.state,
    })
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

    // 1. 先进入 PAUSED（触发当前片段累计）
    if (this.engine.state === WatchSessionState.TRACKING) {
      this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.COURSE_ENDED)
    }

    // 2. 上报最后区间
    await this.flushCurrentProgress('onCourseEnded')

    // 3. 再进入 FINALIZED
    this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.COURSE_ENDED)

    // 4. 执行最终上报
    await this.reporter.finalReport(this.courseDetail, this.roomConfig)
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

    // 1. 先进入 PAUSED（触发当前片段累计）
    if (this.engine.state === WatchSessionState.TRACKING) {
      this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.LEAVE_ROOM)
    }

    // 2. 上报最后区间
    await this.flushCurrentProgress('onLeaveRoom')

    // 3. 再进入 FINALIZED
    this.engine.transition(WatchSessionState.FINALIZED, WatchSessionEvent.LEAVE_ROOM)

    // 4. 执行最终上报
    await this.reporter.finalReport(this.courseDetail, this.roomConfig)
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
    // 1. 使 generation 失效
    this.engine.invalidateGeneration()

    // 2. 如果未最终上报且有上下文，先上报区间再最终上报
    if (!this.engine.isFinalReported() && this.courseDetail && this.roomConfig) {
      // 先进入 PAUSED（如果还在 TRACKING，触发片段累计）
      if (this.engine.state === WatchSessionState.TRACKING) {
        this.engine.transition(WatchSessionState.PAUSED, WatchSessionEvent.LEAVE_ROOM)
      }

      // 实际观看时长守卫：有效观看 <2s 视为虚假 TRACKING（如 Android 短暂 PLAYING 误入 TRACKING），
      // 跳过 forceReportProgress 避免上报未实际播放的"锚点"数据。
      const effectiveSeconds = this.engine.getEffectiveWatchSeconds()
      if (effectiveSeconds >= 2) {
        await this.flushCurrentProgress('cleanup')
      } else {
        console.warn('[Orchestrator] cleanup: 有效观看时长不足，跳过 forceReportProgress', { effectiveSeconds })
      }

      // 最终上报（上报终态标记，即使观看时长为 0 也是合法的终态）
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
   * 统一观看就绪度评估
   *
   * @description
   * 根据 purpose 按优先级检查各条件，返回结构化结果。
   * 消费方（useLiveWatchSession / useLiveRoomFeatures）不再各自散布条件判断。
   *
   * 评估链（按优先级）：
   * 1. engine FINALIZED → engine_finalized
   * 2. engine state 对 purpose 的要求
   * 3. player state（via gate.evaluatePlayerState()）
   * 4. statusConfirmed 检查（report_interval 专用）
   * 5. playbackConfirmedOnce 检查（按 purpose）
   * 6. effectiveSeconds 阈值（force_flush / anchor_flush）
   * 7. BUFFERING 超时（replay 模式，start_tracking 专用）
   * 8. external resume check（resume_tracking 专用）
   *
   * 注意：此方法在 setup 前调用可能因 courseDetail 为 null 导致 getMode 返回 null，
   * 默认按 live 模式处理。
   */
  evaluateWatchReadiness(
    purpose: WatchReadinessPurpose,
    context?: WatchReadinessContext,
  ): WatchReadinessResult {
    const effectiveSeconds = context?.effectiveSeconds ?? this.engine.getEffectiveWatchSeconds()
    const playbackConfirmedOnce = this.config.getPlaybackConfirmedOnce?.() ?? true
    const bufferingSince = this.config.getBufferingSince?.() ?? null
    const mode = this.config.getMode?.() ?? 'live'
    const engineState = this.engine.state
    const statusConfirmed = this.engine.isStatusConfirmed()
    const playerState = this.gate.evaluatePlayerState()
    const bufferingDurationMs = bufferingSince !== null ? Date.now() - bufferingSince : null

    const buildResult = (ready: boolean, reason: WatchReadinessReason): WatchReadinessResult => ({
      ready,
      reason,
      purpose,
      details: {
        playState: playerState.playState,
        engineState,
        statusConfirmed,
        playbackConfirmedOnce,
        hasError: playerState.hasError,
        isRetrying: playerState.isRetrying,
        effectiveSeconds,
        bufferingDurationMs,
      },
    })

    // 1. engine FINALIZED → 一律拒绝
    if (engineState === WatchSessionState.FINALIZED) {
      return buildResult(false, 'engine_finalized')
    }

    // 2. engine state 对 purpose 的要求
    const requiresTracking = purpose === 'report_interval'
      || purpose === 'anchor_flush'
      || purpose === 'reward_unlock'
    const requiresPaused = purpose === 'resume_tracking'

    if (requiresTracking && engineState !== WatchSessionState.TRACKING) {
      return buildResult(false, engineState === WatchSessionState.PAUSED ? 'engine_paused' : 'engine_not_tracking')
    }
    if (requiresPaused && engineState !== WatchSessionState.PAUSED && engineState !== WatchSessionState.IDLE) {
      return buildResult(false, 'engine_not_tracking')
    }

    // 3. player state 检查
    if (purpose !== 'force_flush' && purpose !== 'anchor_flush') {
      const requiresPlaying = purpose === 'start_tracking'
      const requiresConfirmed = purpose === 'resume_tracking' || purpose === 'report_interval' || purpose === 'reward_unlock'

      if (requiresPlaying && !playerState.canStartTracking) {
        return buildResult(false, playerState.reason === 'ready' ? 'player_not_playing' : playerState.reason)
      }
      if (requiresConfirmed && !playerState.canResumeTracking) {
        return buildResult(false, playerState.reason === 'ready' ? 'player_not_playing' : playerState.reason)
      }
    }

    // 4. statusConfirmed 检查（仅 report_interval）
    if (purpose === 'report_interval' && !statusConfirmed) {
      return buildResult(false, 'status_unconfirmed')
    }

    // 5. playbackConfirmedOnce 检查（按 purpose）
    if (mode === 'live') {
      if (purpose === 'start_tracking' && !playbackConfirmedOnce) {
        return buildResult(false, 'playback_not_confirmed')
      }
      if (purpose === 'reward_unlock' && !playbackConfirmedOnce) {
        return buildResult(false, 'playback_not_confirmed')
      }
      if ((purpose === 'force_flush' || purpose === 'anchor_flush') && !playbackConfirmedOnce && effectiveSeconds < 30) {
        return buildResult(false, 'watch_time_insufficient')
      }
    }

    // 6. effectiveSeconds 阈值
    if ((purpose === 'force_flush' || purpose === 'anchor_flush') && effectiveSeconds < 2) {
      return buildResult(false, 'watch_time_insufficient')
    }

    // 7. BUFFERING 超时（仅 replay 模式 + start_tracking / resume_tracking）
    if (mode === 'replay' && playerState.playState === 'buffering' && bufferingDurationMs !== null && bufferingDurationMs > 15000) {
      if (purpose === 'start_tracking' || purpose === 'resume_tracking') {
        return buildResult(false, 'player_buffering_replay_timeout')
      }
    }

    // 8. external resume check（仅 resume_tracking）
    if (purpose === 'resume_tracking') {
      const externalResult = this.gate.getExternalResumeCheckResult?.('playback-stable')
      if (externalResult && !externalResult.canResume) {
        return buildResult(false, 'external_blocked')
      }
    }

    return buildResult(true, 'ready')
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
    readiness: WatchReadinessResult
  } {
    return {
      engine: this.engine.getDebugInfo(),
      gate: this.gate.getDebugInfo(),
      courseDetail: this.courseDetail,
      roomConfig: this.roomConfig,
      savedGeneration: this.savedGeneration,
      readiness: this.evaluateWatchReadiness('start_tracking'),
    }
  }
}
