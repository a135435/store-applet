/**
 * @module pages/index/hooks/useLiveWatchSession
 * @description 直播观看时长 Hook - 新版状态机实现
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 *
 * @description
 * 借鉴 livecore-lite "Effective Watch Session" 设计，统一管理观看时长：
 * - WatchSessionEngine：状态机（IDLE → TRACKING → PAUSED → FINALIZED）
 * - PlayerWatchGate：播放器门禁（复用 playerStore 和 usePlayerRetry）
 * - WatchReporter：上报器（区间上报 + 幂等最终上报）
 * - WatchLifecycleOrchestrator：生命周期编排（三阶段恢复门禁）
 *
 * @design
 * 核心设计原则：
 * 1. 有效观看时间：排除暂离时间，只计算真正观看时长
 * 2. 三阶段恢复门禁：generation → 状态刷新 → 播放器检查
 * 3. 取消机制：generation token 防止 cleanup/resume 竞态
 * 4. 幂等最终上报：finalReported 标记防止重复
 * 5. 状态未确认阻断：恢复时必须刷新课程状态
 *
 * @features
 * - 进度恢复：setup 从课程详情恢复观看进度
 * - 本地缓存：节流写入进度到本地存储（与 Reporter.syncProgressCache 集成）
 * - 进度上报：区间上报 + 最终上报（幂等）
 * - 完播判断：syncCompletionState 判断是否达到完播阈值
 * - 播放事件：handlePlay/handlePause/handleEnded/handleTimeUpdate
 * - 页面生命周期：pauseForPageHide/resumeForPageShow
 * - 播放器事件：onPlayerError/onPlayerRetrySuccess
 * - 播放器门禁：仅 PLAYING 状态可计时
 *
 * @example
 * ```ts
 * const session = useLiveWatchSession({
 *   playerStore,
 *   isRetrying,
 * })
 *
 * session.setup(courseDetail, roomConfig)
 *
 * // 播放器事件
 * session.handlePlay()
 * session.handlePause()
 * session.handleEnded()
 * session.handleTimeUpdate(currentTime)
 *
 * // 页面生命周期
 * session.pauseForPageHide()
 * session.resumeForPageShow()
 *
 * // 播放器错误/重试
 * session.onPlayerError(error)
 * session.onPlayerRetrySuccess()
 *
 * // 清理
 * session.cleanup()
 * ```
 */

import type { ComputedRef, Ref } from 'vue'
import { onUnmounted, ref, watch } from 'vue'
import { createCacheStorage } from '@/utils/cache/storage'
import { CacheConfig } from '@/utils/S/cache/config'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'
import type { PlayerError, PlayerStatus } from '@/subPackages/JTLive/modules/player/types'
import {
  WatchSessionEngine,
  WatchReporter,
  WatchLifecycleOrchestrator,
  PlayerWatchGate,
  WatchSessionState,
} from '@/subPackages/JTLive/modules/watch'
import type { OrchestratorResumeResult } from '@/subPackages/JTLive/modules/watch'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'

// ============================================
// 配置接口
// ============================================

/**
 * useLiveWatchSession 配置选项
 */
export interface UseLiveWatchSessionOptions {
  /** 播放器 Store */
  playerStore: {
    playState: Ref<PlayerStatus> | ComputedRef<PlayerStatus>
    isPlaying: Ref<boolean> | ComputedRef<boolean>
    hasError: Ref<boolean> | ComputedRef<boolean>
    error: Ref<PlayerError | null> | ComputedRef<PlayerError | null>
  }

  /** 是否正在重试（来自 usePlayerRetry） */
  isRetrying: Ref<boolean> | ComputedRef<boolean>

  /** 调试模式 */
  debug?: boolean
}

// ============================================
// Hook 实现
// ============================================

/**
 * 直播观看时长 Hook - 新版状态机实现
 *
 * @description
 * 借鉴 livecore-lite "Effective Watch Session" 设计，统一管理观看时长。
 */
export function useLiveWatchSession(options: UseLiveWatchSessionOptions) {
  const { playerStore, isRetrying, debug = false } = options

  // ============================================
  // 时间校准工具
  // ============================================

  const { getDateAfterCalibration } = useLocalTimeCalibration()

  // ============================================
  // 缓存存储
  // ============================================

  const videoFinishedStorage = createCacheStorage(CacheConfig.VideoFinished)
  const isWatchedStorage = createCacheStorage(CacheConfig.IsWatched)

  // ============================================
  // 响应式状态
  // ============================================

  const watchedSeconds = ref(0)
  const isMediaCompleted = ref(false)

  // ============================================
  // 内部状态
  // ============================================

  let courseDetail: JTLiveCourseDetail | null = null
  let roomConfig: JTLiveRoomConfig | null = null
  let hasMarkedWatched = false
  let hasPersistedCompletion = false
  let lastKnownPosition = 0

  // ============================================
  // 核心模块实例
  // ============================================

  // 状态机 Engine
  const engine = new WatchSessionEngine({ debug })

  // 播放器门禁 Gate
  const gate = new PlayerWatchGate({
    playerStore,
    isRetrying,
    debug,
  })

  // 上报器 Reporter
  const reporter = new WatchReporter(engine, {
    reportIntervalSeconds: 30,
    maxDurationSeconds: 600,
    debug,
  })

  // 生命周期编排器 Orchestrator
  const orchestrator = new WatchLifecycleOrchestrator(engine, reporter, gate, {
    debug,
  })

  // ============================================
  // 模式判断函数
  // ============================================

  /**
   * 判断当前是否为"回放类"模式（录播 或 直播回放）
   * 这类模式下进度由 timeupdate 事件驱动，tick 仅累加上报计时
   */
  function isPlaybackLikeMode(): boolean {
    if (!courseDetail) return false
    return courseDetail.playType === 0
      || (courseDetail.playType === 1 && courseDetail.hasLivePlayback === 1)
  }

  /**
   * 判断是否为学员房间
   */
  function isMemberRoom(): boolean {
    return roomConfig?.roleType === RoleTypeEnum.Member
  }

  // ============================================
  // 完播判断
  // ============================================

  /**
   * 获取完播阈值
   */
  function getCompletionThreshold(): number {
    if (!courseDetail || !roomConfig) return 0
    if (courseDetail.playType === 1) {
      return Math.max(0, Number(courseDetail.completionTime || 0))
    }
    return Math.max(0, Math.ceil(courseDetail.duration * (roomConfig.periodPercent / 100)))
  }

  /**
   * 同步完播状态
   */
  function syncCompletionState(): void {
    if (!courseDetail) return
    const threshold = getCompletionThreshold()
    const currentSeconds = engine.getEffectiveWatchSeconds()
    const completed = threshold > 0 && currentSeconds >= threshold

    isMediaCompleted.value = completed

    if (completed && !hasPersistedCompletion) {
      videoFinishedStorage.set(true, courseDetail.videoCode)
      hasPersistedCompletion = true
      markAsWatched()
    }
  }

  /**
   * 标记已观看
   */
  function markAsWatched(): void {
    if (!courseDetail || hasMarkedWatched) return
    isWatchedStorage.set(1, courseDetail.id)
    hasMarkedWatched = true
  }

  // ============================================
  // 缓存同步
  // ============================================

  /**
   * 同步进度缓存到 Reporter
   */
  function syncProgressCacheToReporter(force = false): void {
    if (!courseDetail || !roomConfig) return

    // 同步有效观看秒数到 watchedSeconds
    watchedSeconds.value = engine.getEffectiveWatchSeconds()

    // 同步到 Reporter 的缓存
    reporter.syncProgressCache(courseDetail, force)
  }

  // ============================================
  // 状态变化监听
  // ============================================

  /**
   * 注册 Engine 状态变化回调
   */
  engine.onStateChange((newState, oldState, event, data) => {
    if (debug) {
      console.debug('[useLiveWatchSession] 状态变化:', {
        from: oldState,
        to: newState,
        event,
        effectiveSeconds: engine.getEffectiveWatchSeconds(),
      })
    }

    // 更新 watchedSeconds
    watchedSeconds.value = engine.getEffectiveWatchSeconds()

    // 同步缓存
    if (newState === WatchSessionState.TRACKING) {
      syncProgressCacheToReporter()
    }

    // 暂离/结束时强制刷新缓存
    if (newState === WatchSessionState.PAUSED || newState === WatchSessionState.FINALIZED) {
      syncProgressCacheToReporter(true)
    }

    // 同步完播状态
    syncCompletionState()
  })

  // ============================================
  // 播放器状态监听（自动触发 Engine 状态变化）
  // ============================================

  /**
   * 监听播放器状态变化
   * - PLAYING → 触发 onPlayerPlay
   * - 非 PLAYING → 触发 onPlayerPause
   */
  watch(
    () => playerStore.playState.value,
    (newState) => {
      // 仅在 TRACKING 或 PAUSED 状态下响应
      if (engine.state === WatchSessionState.FINALIZED) {
        return
      }

      // 播放器 PLAYING 且不在重试中 → 尝试恢复计时
      if (gate.canTrackSignal()) {
        orchestrator.onPlayerPlay()
      }
      else {
        orchestrator.onPlayerPause()
      }
    },
  )

  // ============================================
  // 初始化
  // ============================================

  /**
   * 初始化观看进度管理器
   *
   * @description
   * 从课程详情恢复观看进度，启动生命周期编排。
   */
  function setup(detail: JTLiveCourseDetail, config: JTLiveRoomConfig): void {
    courseDetail = detail
    roomConfig = config
    lastKnownPosition = Number(detail.lastPosition || 0)
    hasMarkedWatched = false
    hasPersistedCompletion = false

    // 初始化编排器
    orchestrator.setup(detail, config)

    // 设置初始观看秒数（从 detail.watchSec 恢复）
    // 使用 Engine 提供的方法恢复进度，保持封装
    if (Number(detail.watchSec || 0) > 0) {
      engine.restoreProgress(Number(detail.watchSec || 0))
      watchedSeconds.value = Number(detail.watchSec || 0)
    }

    // 同步缓存
    syncProgressCacheToReporter(true)

    // 同步完播状态
    syncCompletionState()

    // 标记已观看（如果有历史进度）
    if (Number(detail.watchSec || 0) > 0) {
      markAsWatched()
    }

    if (debug) {
      console.debug('[useLiveWatchSession] setup 完成:', {
        sessionId: engine.data.sessionId,
        generation: engine.data.currentGeneration,
        state: engine.state,
        watchedSeconds: watchedSeconds.value,
        isPlaybackLike: isPlaybackLikeMode(),
      })
    }
  }

  // ============================================
  // 播放事件处理（手动调用）
  // ============================================

  /**
   * 播放器开始播放
   *
   * @description
   * 由外部调用，触发 orchestrator.onPlayerPlay。
   * 注意：播放器状态变化监听也会自动触发。
   */
  async function handlePlay(): Promise<void> {
    if (!courseDetail || !roomConfig || !isMemberRoom()) {
      if (debug) {
        console.warn('[useLiveWatchSession] handlePlay 被跳过:', {
          noCourseDetail: !courseDetail,
          noRoomConfig: !roomConfig,
          notMemberRoom: !isMemberRoom(),
        })
      }
      return
    }

    if (debug) {
      console.debug('[useLiveWatchSession] handlePlay 触发')
    }

    // 初始播放上报（幂等，仅首次播放时上报）
    if (!engine.isInitReported()) {
      try {
        await reporter.reportInit(courseDetail, roomConfig)
        if (debug) {
          console.debug('[useLiveWatchSession] init 上报成功')
        }
      } catch (err) {
        console.error('[useLiveWatchSession] init 上报失败:', err)
      }
    }

    orchestrator.onPlayerPlay()
    markAsWatched()
  }

  /**
   * 播放器暂停
   */
  function handlePause(): void {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    if (debug) {
      console.debug('[useLiveWatchSession] handlePause 触发')
    }

    orchestrator.onPlayerPause()
  }

  /**
   * 播放器结束
   */
  function handleEnded(): void {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    if (debug) {
      console.debug('[useLiveWatchSession] handleEnded 触发')
    }

    // 课程结束处理
    orchestrator.onCourseEnded()
  }

  /**
   * 播放器时间更新
   *
   * @description
   * 仅录播/回放模式使用，真直播模式由 Engine 自动计时。
   */
  function handleTimeUpdate(currentTime?: number): void {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    // 真直播模式跳过，由 Engine 自动计时
    if (!isPlaybackLikeMode()) return

    // 暂停状态下跳过
    if (engine.state !== WatchSessionState.TRACKING) return

    // 更新最后位置
    const normalizedTime = Math.max(0, Math.floor(Number(currentTime || 0)))
    lastKnownPosition = normalizedTime

    // 录播/回放模式：从播放器位置同步进度
    // 使用 Engine 提供的方法同步，保持封装
    const currentEffective = engine.getEffectiveWatchSeconds()
    if (normalizedTime > currentEffective) {
      engine.syncFromExternal(normalizedTime)
      watchedSeconds.value = normalizedTime

      // 同步缓存
      syncProgressCacheToReporter()

      // 同步完播状态
      syncCompletionState()
    }
  }

  // ============================================
  // 页面生命周期
  // ============================================

  /**
   * 页面隐藏（暂离）
   *
   * @description
   * 触发 orchestrator.onHide：
   * 1. 设置新 generation
   * 2. Engine 进入 PAUSED
   * 3. 上报当前区间
   */
  async function pauseForPageHide(): Promise<void> {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    if (debug) {
      console.debug('[useLiveWatchSession] 页面隐藏，暂停计时')
    }

    await orchestrator.onHide()
  }

  /**
   * 页面显示（恢复）
   *
   * @description
   * 触发 orchestrator.onShow（三阶段门禁）：
   * 1. generation 检查
   * 2. 状态确认（使用外部预刷新结果或信任本地状态）
   * 3. 播放器检查
   *
   * @param prefetchedStatus 外部已预刷新的课程状态，传给 Orchestrator 复用，避免重复 API 调用
   * @returns 恢复结果，供外层判断课程是否已结束等业务副作用
   */
  async function resumeForPageShow(prefetchedStatus?: CourseStatusEnum): Promise<OrchestratorResumeResult | null> {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return null

    if (debug) {
      console.debug('[useLiveWatchSession] 页面显示，恢复计时')
    }

    return orchestrator.onShow(prefetchedStatus)
  }

  // ============================================
  // 播放器错误/重试事件
  // ============================================

  /**
   * 播放器错误
   *
   * @description
   * Engine 进入 PAUSED + 禁止上报。
   */
  function onPlayerError(error: any): void {
    if (!courseDetail || !roomConfig) return

    if (debug) {
      console.debug('[useLiveWatchSession] 播放器错误:', error.errMsg || error.message)
    }

    orchestrator.onPlayerError(error)
  }

  /**
   * 播放器重试成功
   *
   * @description
   * 课程二次确认 + 恢复计时。
   */
  async function onPlayerRetrySuccess(): Promise<void> {
    if (!courseDetail || !roomConfig) return

    if (debug) {
      console.debug('[useLiveWatchSession] 播放器重试成功')
    }

    await orchestrator.onPlayerRetrySuccess()
  }

  // ============================================
  // 课程结束判断
  // ============================================

  /**
   * 判断课程是否已结束
   */
  function isCourseAlreadyEnded(): boolean {
    if (!courseDetail?.playEndTime) return false
    const endTimestamp = new Date(courseDetail.playEndTime.replace(' ', 'T')).getTime()
    return endTimestamp > 0 && getDateAfterCalibration().getTime() >= endTimestamp
  }

  // ============================================
  // 生命周期管理
  // ============================================

  /**
   * 刷新进度缓存（强制）
   */
  async function flush(): Promise<void> {
    syncProgressCacheToReporter(true)
  }

  /**
   * 清理资源
   *
   * @description
   * 触发 orchestrator.cleanup：
   * 1. 使 generation 失效
   * 2. 执行最终上报
   * 3. 重置 Engine 和 Reporter
   */
  async function cleanup(): Promise<void> {
    if (debug) {
      console.debug('[useLiveWatchSession] 开始清理')
    }

    await orchestrator.cleanup()

    // 清空内部状态
    courseDetail = null
    roomConfig = null
    hasMarkedWatched = false
    hasPersistedCompletion = false
    lastKnownPosition = 0
    watchedSeconds.value = 0
    isMediaCompleted.value = false

    if (debug) {
      console.debug('[useLiveWatchSession] 清理完成')
    }
  }

  /**
   * 重置状态
   */
  function reset(): void {
    engine.reset()
    reporter.reset()
    gate.getDebugInfo() // 保持 Gate 状态

    courseDetail = null
    roomConfig = null
    watchedSeconds.value = 0
    isMediaCompleted.value = false
    hasMarkedWatched = false
    hasPersistedCompletion = false
    lastKnownPosition = 0

    if (debug) {
      console.debug('[useLiveWatchSession] 已重置')
    }
  }

  // ============================================
  // 调试信息
  // ============================================

  /**
   * 获取调试信息
   */
  function getDebugInfo(): {
    engine: ReturnType<WatchSessionEngine['getDebugInfo']>
    gate: ReturnType<PlayerWatchGate['getDebugInfo']>
    orchestrator: ReturnType<WatchLifecycleOrchestrator['getDebugInfo']>
    courseDetail: JTLiveCourseDetail | null
    roomConfig: JTLiveRoomConfig | null
  } {
    return {
      engine: engine.getDebugInfo(),
      gate: gate.getDebugInfo(),
      orchestrator: orchestrator.getDebugInfo(),
      courseDetail,
      roomConfig,
    }
  }

  // ============================================
  // 生命周期钩子
  // ============================================

  onUnmounted(() => {
    if (debug) {
      console.debug('[useLiveWatchSession] Hook 卸载')
    }
    // 注意：不自动调用 cleanup，由外部控制
  })

  // ============================================
  // 返回值
  // ============================================

  return {
    // 响应式状态
    watchedSeconds,
    isMediaCompleted,

    // 初始化
    setup,

    // 播放事件
    handlePlay,
    handlePause,
    handleEnded,
    handleTimeUpdate,

    // 页面生命周期
    pauseForPageHide,
    resumeForPageShow,

    // 播放器错误/重试
    onPlayerError,
    onPlayerRetrySuccess,

    // 课程结束判断
    isCourseAlreadyEnded,

    // 生命周期管理
    flush,
    cleanup,
    reset,

    // 调试
    getDebugInfo,

    // 内部实例（供外部高级使用）
    engine,
    gate,
    reporter,
    orchestrator,
  }
}
