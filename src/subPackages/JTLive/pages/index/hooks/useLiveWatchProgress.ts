/**
 * @module pages/index/hooks/useLiveWatchProgress
 * @description 直播观看进度 Hook - 简化版（移除补偿轨道）
 * @author JTLive Team
 * @date 2026-04-17
 * @version 2.0.0
 *
 * @description
 * 独立管理 JTLive 的观看进度恢复、缓存和上报逻辑。
 *
 * @design
 * 计时模式分工：
 * - 真直播（playType=1）：tick() 主定时器累加进度，每秒执行
 * - 录播/回放（playType=0 或 playType=1 + hasLivePlayback=1）：
 *   - 进度由 timeupdate 事件同步（从播放器 currentTime）
 *   - tick() 仅累加上报计时
 *
 * @features
 * - 进度恢复：setup 从课程详情恢复观看进度
 * - 本地缓存：节流写入进度到本地存储（15秒间隔）
 * - 进度上报：pushVideoProcess 定时上报到后端
 * - 完播判断：syncCompletionState 判断是否达到完播阈值
 * - 播放事件：handlePlay/handlePause/handleEnded/handleTimeUpdate
 * - 页面生命周期：pauseForPageHide/resumeForPageShow
 * - Watchdog：定时器停滞时自动恢复
 */

import { ref } from 'vue'
import { postVideoProcess, VideoProcessPlayFlagEnum } from '@/services/api/S/stream'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { createCacheStorage } from '@/utils/cache/storage'
import { CacheConfig } from '@/utils/S/cache/config'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { RoomStyleEnum } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils/timers/registry'

const PROGRESS_CACHE_FLUSH_INTERVAL = 15 * 1000
const WATCHDOG_INTERVAL = 5 * 1000

export function useLiveWatchProgress() {
  const userStore = useUserStoreWithoutSetup()
  const { getDateAfterCalibration, getDateAfterCalibrationFormat } = useLocalTimeCalibration()

  const streamProcessSecStorage = createCacheStorage(CacheConfig.StreamProcessSeconds)
  const videoFinishedStorage = createCacheStorage(CacheConfig.VideoFinished)
  const isWatchedStorage = createCacheStorage(CacheConfig.IsWatched)
  const stateCacheStorage = createCacheStorage(CacheConfig.State)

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
  let timer: TimerId | null = null
  let progressCacheTimer: TimerId | null = null
  let watchdogTimer: TimerId | null = null
  let isPlaying = false
  let lastTickTimestamp = 0
  let pendingReportSeconds = 0
  let sessionWatchedSeconds = 0
  let baseWatchedSeconds = 0
  let lastKnownPosition = 0
  let reportWindowStart = ''
  let isReporting = false
  let isInitReporting = false
  let hasReportedInit = false
  let hasPendingProgressCacheWrite = false
  let lastPersistedProgressSeconds: number | null = null
  let lastPersistedVideoCode = ''
  let hasMarkedWatched = false
  let hasPersistedCompletion = false

  // ============================================
  // 模式判断函数
  // ============================================

  /**
   * 判断当前是否为"回放类"模式（录播 或 直播回放）。
   * 这类模式下进度由 timeupdate 事件驱动，tick 仅累加上报计时。
   */
  function isPlaybackLikeMode(): boolean {
    if (!courseDetail) return false
    return courseDetail.playType === 0
      || (courseDetail.playType === 1 && courseDetail.hasLivePlayback === 1)
  }

  function isMemberRoom(): boolean {
    return roomConfig?.roleType === RoleTypeEnum.Member
  }

  // ============================================
  // 进度缓存管理
  // ============================================

  function clearProgressCacheTimer() {
    if (progressCacheTimer) {
      globalTimerRegistry.clearTimeout(progressCacheTimer)
      progressCacheTimer = null
    }
  }

  function resolveProgressCacheValue(): number {
    if (!roomConfig) return 0
    if (roomConfig.roomStyle === RoomStyleEnum.stream && !roomConfig.isStreamCycleMode) {
      return watchedSeconds.value
    }
    return 0
  }

  function markAsWatched() {
    if (!courseDetail || hasMarkedWatched) return
    isWatchedStorage.set(1, courseDetail.id)
    hasMarkedWatched = true
  }

  function getCompletionThreshold(): number {
    if (!courseDetail || !roomConfig) return 0
    if (courseDetail.playType === 1) {
      return Math.max(0, Number(courseDetail.completionTime || 0))
    }
    return Math.max(0, Math.ceil(courseDetail.duration * (roomConfig.periodPercent / 100)))
  }

  function syncCompletionState() {
    if (!courseDetail) return
    const threshold = getCompletionThreshold()
    const completed = threshold > 0 && watchedSeconds.value >= threshold
    isMediaCompleted.value = completed
    if (completed && !hasPersistedCompletion) {
      videoFinishedStorage.set(true, courseDetail.videoCode)
      hasPersistedCompletion = true
      markAsWatched()
    }
  }

  function flushProgressCache() {
    if (!courseDetail || !roomConfig) {
      clearProgressCacheTimer()
      hasPendingProgressCacheWrite = false
      return
    }

    const nextValue = resolveProgressCacheValue()
    const nextVideoCode = String(courseDetail.videoCode || '')
    const hasChanged = nextValue !== lastPersistedProgressSeconds || nextVideoCode !== lastPersistedVideoCode

    clearProgressCacheTimer()
    if (!hasPendingProgressCacheWrite && !hasChanged) return

    streamProcessSecStorage.set(nextValue, courseDetail.videoCode)
    lastPersistedProgressSeconds = nextValue
    lastPersistedVideoCode = nextVideoCode
    hasPendingProgressCacheWrite = false
  }

  function syncProgressCache(force = false) {
    if (!courseDetail || !roomConfig) return

    const nextValue = resolveProgressCacheValue()
    const nextVideoCode = String(courseDetail.videoCode || '')
    const hasChanged = nextValue !== lastPersistedProgressSeconds || nextVideoCode !== lastPersistedVideoCode

    if (!hasChanged && !hasPendingProgressCacheWrite) {
      if (force) clearProgressCacheTimer()
      return
    }

    hasPendingProgressCacheWrite = true
    if (force) {
      flushProgressCache()
      return
    }

    if (progressCacheTimer) return

    progressCacheTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => flushProgressCache(),
      PROGRESS_CACHE_FLUSH_INTERVAL,
      'LiveWatchProgress - flushProgressCache',
    )
  }

  // ============================================
  // Watchdog 定时器
  // ============================================

  function startWatchdog() {
    if (watchdogTimer) return

    watchdogTimer = globalTimerRegistry.setInterval(
      TimerNamespace.ROOM,
      () => {
        if (isPlaying && !timer) {
          console.warn('[useLiveWatchProgress] Watchdog 检测到 timer 停滞，自动恢复')
          lastTickTimestamp = getDateAfterCalibration().getTime()
          startTimer()
        }
      },
      WATCHDOG_INTERVAL,
      'LiveWatchProgress - watchdog',
    )
  }

  function stopWatchdog() {
    if (watchdogTimer) {
      globalTimerRegistry.clearInterval(watchdogTimer)
      watchdogTimer = null
    }
  }

  // ============================================
  // 初始化
  // ============================================

  /**
   * 初始化观看进度管理器
   *
   * @description
   * 从课程详情恢复观看进度，启动 Watchdog 定时器。
   *
   * @param detail - 课程详情（包含 playType, hasLivePlayback, watchSec 等）
   * @param config - 房间配置（包含 periodPercent, ongoingTimeSecond 等）
   *
   * @note
   * 当前版本所有模式统一使用 tick() 或 timeupdate 计时，
   * 仅 playType 和 hasLivePlayback 决定计时模式。
   */
  function setup(detail: JTLiveCourseDetail, config: JTLiveRoomConfig) {
    courseDetail = detail
    roomConfig = config
    baseWatchedSeconds = Number(detail.watchSec || 0)
    watchedSeconds.value = baseWatchedSeconds
    sessionWatchedSeconds = 0
    pendingReportSeconds = 0
    lastKnownPosition = Number(detail.lastPosition || 0)
    reportWindowStart = ''
    isPlaying = false
    lastTickTimestamp = 0
    isInitReporting = false
    hasReportedInit = false
    clearProgressCacheTimer()
    hasPendingProgressCacheWrite = false
    lastPersistedProgressSeconds = null
    lastPersistedVideoCode = ''
    hasMarkedWatched = false
    hasPersistedCompletion = false

    syncProgressCache(true)
    syncCompletionState()
    startWatchdog()
    if (baseWatchedSeconds > 0) markAsWatched()

    console.log('[useLiveWatchProgress] setup 完成, playType:', detail.playType,
      'isPlaybackLike:', isPlaybackLikeMode())
  }

  // ============================================
  // 上报参数构建
  // ============================================

  function buildVideoProcessParams(
    playFlag: VideoProcessPlayFlagEnum,
    durationTime: number,
    reportStart: string,
    reportEnd: string,
  ): Parameters<typeof postVideoProcess>[0] {
    if (!courseDetail || !roomConfig) {
      throw new Error('观看进度上下文未初始化')
    }

    const officialState = stateCacheStorage.get() || {}
    const wxappEntityId = String(officialState?.id || userStore.officialState?.id || '')

    const params: Parameters<typeof postVideoProcess>[0] = {
      courseId: courseDetail.id,
      playFlag,
      shareId: courseDetail.shareId,
      wxappEntityId,
      createBy: userStore.userInfo?.id,
      groupMgrId: courseDetail.groupMgrId || userStore.userInfo?.groupMgrId,
      dealerId: courseDetail.dealerId,
      videoPlayStartTime: reportStart,
      videoPlayEndTime: reportEnd,
      courseStartDate: courseDetail.playStartTime,
      courseEndDate: courseDetail.playEndTime,
      isLiveCycle: roomConfig.isLiveCycle,
      durationTime,
      videoId: courseDetail.videoEntityId,
      periodPercent: roomConfig.periodPercent,
      periodInterval: roomConfig.intervalTime,
      courseType: courseDetail.playType,
      lastPosition: lastKnownPosition,
      lastPositionSeconds: lastKnownPosition,
    }

    if (courseDetail.playType === 1) {
      params.completionSeconds = courseDetail.completionTime
      params.liveStreamingStart = courseDetail.playStartTime
      params.liveStreamingEnd = courseDetail.playEndTime
    }

    return params
  }

  // ============================================
  // 主定时器
  // ============================================

  function startTimer() {
    if (timer) return

    timer = globalTimerRegistry.setInterval(
      TimerNamespace.ROOM,
      () => tick(),
      1000,
      'LiveWatchProgress - tick',
    )
  }

  function stopTimer() {
    if (timer) {
      globalTimerRegistry.clearInterval(timer)
      timer = null
    }
  }

  /**
   * 每秒钟推进一次观看时长。
   *
   * @design
   * - 真直播模式：累加 watchedSeconds 和 pendingReportSeconds
   * - 录播/回放模式：只累加 pendingReportSeconds，进度由 handleTimeUpdate 控制
   */
  function tick() {
    if (!isPlaying || !courseDetail || !roomConfig || !isMemberRoom()) {
      return
    }

    const nowTimestamp = getDateAfterCalibration().getTime()

    // ✅ 初始化基准时间（首次 tick 或从暂停恢复）
    if (!lastTickTimestamp) {
      lastTickTimestamp = nowTimestamp
      console.debug('[useLiveWatchProgress] tick 初始化基准时间')
      return
    }

    const elapsedMs = nowTimestamp - lastTickTimestamp
    const diffSeconds = Math.max(0, Math.floor(elapsedMs / 1000))
    if (diffSeconds <= 0) return

    // ✅ 累加后重置基准时间，保持计时稳定
    lastTickTimestamp = nowTimestamp

    // 录播/回放模式：只累加上报计时
    if (isPlaybackLikeMode()) {
      pendingReportSeconds += diffSeconds
      syncCompletionState()
      if (pendingReportSeconds >= Math.max(1, roomConfig.ongoingTimeSecond)) {
        void pushVideoProcess()
      }
      return
    }

    // 真直播模式：累加进度和上报计时
    sessionWatchedSeconds += diffSeconds
    pendingReportSeconds += diffSeconds
    watchedSeconds.value = baseWatchedSeconds + sessionWatchedSeconds
    courseDetail.watchSec = watchedSeconds.value

    syncProgressCache()
    syncCompletionState()

    if (pendingReportSeconds >= Math.max(1, roomConfig.ongoingTimeSecond)) {
      void pushVideoProcess()
    }
  }

  // ============================================
  // 上报逻辑
  // ============================================

  async function pushVideoProcess(force = false) {
    if (!courseDetail || !roomConfig || !isMemberRoom() || isReporting) return

    const durationTime = pendingReportSeconds
    if (!force && durationTime < Math.max(1, roomConfig.ongoingTimeSecond)) return
    if (durationTime <= 0) return

    const reportStart = reportWindowStart || getDateAfterCalibrationFormat(
      new Date(getDateAfterCalibration().getTime() - durationTime * 1000),
    )
    const reportEnd = getDateAfterCalibrationFormat()
    const params = buildVideoProcessParams(
      VideoProcessPlayFlagEnum.ongoing,
      durationTime,
      reportStart,
      reportEnd,
    )

    isReporting = true
    pendingReportSeconds = 0
    reportWindowStart = reportEnd

    try {
      await postVideoProcess(params)
    }
    catch (error) {
      pendingReportSeconds += durationTime
      reportWindowStart = reportStart
      throw error
    }
    finally {
      isReporting = false
    }
  }

  async function reportInitAnchor() {
    if (
      !courseDetail
      || !roomConfig
      || !isMemberRoom()
      || courseDetail.playType !== 1
      || hasReportedInit
      || isInitReporting
    ) return

    const reportTime = reportWindowStart || getDateAfterCalibrationFormat()
    const params = buildVideoProcessParams(
      VideoProcessPlayFlagEnum.init,
      0,
      reportTime,
      reportTime,
    )

    isInitReporting = true
    try {
      await postVideoProcess(params)
      hasReportedInit = true
    }
    finally {
      isInitReporting = false
    }
  }

  // ============================================
  // 播放事件处理
  // ============================================

  function handlePlay() {
    console.log('[useLiveWatchProgress] handlePlay 触发, courseDetail:', !!courseDetail, 'roomConfig:', !!roomConfig, 'isMemberRoom:', isMemberRoom())

    if (!courseDetail || !roomConfig || !isMemberRoom()) {
      console.warn('[useLiveWatchProgress] handlePlay 被跳过，原因:', {
        noCourseDetail: !courseDetail,
        noRoomConfig: !roomConfig,
        notMemberRoom: !isMemberRoom(),
        roleType: roomConfig?.roleType,
      })
      return
    }

    isPlaying = true
    lastTickTimestamp = getDateAfterCalibration().getTime()

    if (!reportWindowStart) {
      reportWindowStart = getDateAfterCalibrationFormat()
    }

    markAsWatched()
    startTimer()
    console.log('[useLiveWatchProgress] 计时器已启动, watchedSeconds:', watchedSeconds.value)

    if (courseDetail.playType === 1) {
      void reportInitAnchor()
    }
  }

  function handlePause() {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    console.log('[useLiveWatchProgress] handlePause 触发')

    tick()
    isPlaying = false
    stopTimer()
    syncProgressCache(true)
  }

  function handleEnded() {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    console.log('[useLiveWatchProgress] handleEnded 触发')

    tick()
    isPlaying = false
    stopTimer()

    const threshold = getCompletionThreshold()
    if (threshold > 0 && watchedSeconds.value < threshold) {
      const missingSeconds = threshold - watchedSeconds.value
      sessionWatchedSeconds += missingSeconds
      pendingReportSeconds += missingSeconds
      watchedSeconds.value = baseWatchedSeconds + sessionWatchedSeconds
      courseDetail.watchSec = watchedSeconds.value
    }

    syncProgressCache(true)
    syncCompletionState()
    void pushVideoProcess(true)
  }

  function handleTimeUpdate(currentTime?: number) {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    // ✅ 真直播模式直接跳过，由 tick() 主定时器控制进度
    if (!isPlaybackLikeMode()) return

    // ✅ 暂停状态下跳过进度同步，防止错误累加
    if (!isPlaying) return

    const normalizedTime = Math.max(0, Math.floor(Number(currentTime || 0)))
    lastKnownPosition = normalizedTime

    // 录播/回放模式：从播放器位置同步进度
    const nextWatchedSeconds = Math.max(baseWatchedSeconds + sessionWatchedSeconds, normalizedTime)
    if (nextWatchedSeconds === watchedSeconds.value) return

    watchedSeconds.value = nextWatchedSeconds
    sessionWatchedSeconds = Math.max(0, watchedSeconds.value - baseWatchedSeconds)
    courseDetail.watchSec = watchedSeconds.value
    syncProgressCache()
    syncCompletionState()
  }

  // ============================================
  // 页面生命周期
  // ============================================

  function pauseForPageHide() {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    console.log('[useLiveWatchProgress] 页面隐藏，暂停计时')
    tick()
    stopTimer()
    stopWatchdog()
    syncProgressCache(true)
    void pushVideoProcess(true)
  }

  function resumeForPageShow() {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    console.log('[useLiveWatchProgress] 页面显示，恢复计时，isPlaying:', isPlaying)
    startWatchdog()
    if (isPlaying) {
      lastTickTimestamp = getDateAfterCalibration().getTime()
      // ✅ 确保 reportWindowStart 有效，避免上报时间窗口丢失
      if (!reportWindowStart) {
        reportWindowStart = getDateAfterCalibrationFormat()
      }
      startTimer()
    }
  }

  // ============================================
  // 生命周期管理
  // ============================================

  async function flush() {
    await syncWatchProgress(true)
  }

  async function syncWatchProgress(force = false, preservePlayingState = true) {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return

    const wasPlaying = isPlaying
    tick()
    syncProgressCache(force)

    if (!preservePlayingState) {
      isPlaying = false
    }

    try {
      await pushVideoProcess(force)
    }
    finally {
      if (preservePlayingState && wasPlaying) {
        isPlaying = true
        lastTickTimestamp = getDateAfterCalibration().getTime()
      }
    }
  }

  async function cleanup() {
    stopTimer()
    stopWatchdog()
    await syncWatchProgress(true, false)
    clearProgressCacheTimer()

    courseDetail = null
    roomConfig = null
    pendingReportSeconds = 0
    sessionWatchedSeconds = 0
    baseWatchedSeconds = 0
    lastTickTimestamp = 0
    reportWindowStart = ''
    lastKnownPosition = 0
    isPlaying = false
    isReporting = false
    isInitReporting = false
    hasReportedInit = false
    hasPendingProgressCacheWrite = false
    lastPersistedProgressSeconds = null
    lastPersistedVideoCode = ''
    hasMarkedWatched = false
    hasPersistedCompletion = false
  }

  function reset() {
    stopTimer()
    stopWatchdog()
    clearProgressCacheTimer()
    courseDetail = null
    roomConfig = null
    watchedSeconds.value = 0
    isMediaCompleted.value = false
    pendingReportSeconds = 0
    sessionWatchedSeconds = 0
    baseWatchedSeconds = 0
    lastTickTimestamp = 0
    reportWindowStart = ''
    lastKnownPosition = 0
    isPlaying = false
    isReporting = false
    isInitReporting = false
    hasReportedInit = false
    hasPendingProgressCacheWrite = false
    lastPersistedProgressSeconds = null
    lastPersistedVideoCode = ''
    hasMarkedWatched = false
    hasPersistedCompletion = false
  }

  function isCourseAlreadyEnded(): boolean {
    if (!courseDetail?.playEndTime) return false
    const endTimestamp = new Date(courseDetail.playEndTime.replace(' ', 'T')).getTime()
    return endTimestamp > 0 && getDateAfterCalibration().getTime() >= endTimestamp
  }

  return {
    watchedSeconds,
    isMediaCompleted,
    setup,
    handlePlay,
    handlePause,
    handleEnded,
    handleTimeUpdate,
    syncWatchProgress,
    flush,
    cleanup,
    reset,
    isCourseAlreadyEnded,
    pauseForPageHide,
    resumeForPageShow,
  }
}