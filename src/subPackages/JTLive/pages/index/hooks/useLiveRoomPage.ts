/**
 * @module pages/index/hooks/useLiveRoomPage
 * @description 直播页面级组合 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 页面级编排层，负责拼装三类页面级能力：
 * 1. 初始化总控（useLiveInit）：媒体源加载、IM 连接、观看进度
 * 2. 房间特性装配（useLiveRoomFeatures）：红包、优惠券、商品、完播奖励
 * 3. UI 状态管理（useLiveRoomUI）：播放器状态、评论输入、状态展示
 * 4. 错误辅助（usePlayerRetry）：错误去抖、致命错误追踪
 *
 * @features
 * - 播放进度恢复：录播课程自动跳转到上次观看位置
 * - 无感回放切换：直播流结束/断流时自动切换到回放源
 * - 错误兜底：播放器错误时尝试回放接管，避免停留在错误态
 * - 循环模式处理：直播循环模式下特殊处理进度计算
 * - 页面会话管理：页面隐藏/显示时的播放器暂停/恢复
 * - 错误去抖动：防止重复 Toast
 * - 致命错误追踪：连续致命错误自动停止播放器
 * - 播放器恢复依赖 BasePlayer 的 HLS/FLV 原生机制
 *
 * @example
 * ```typescript
 * const page = useLiveRoomPage()
 * provideLiveRoomPageContext(page)
 * ```
 */

import { computed, ref, watch } from 'vue'
import { PlayerType } from '@/subPackages/JTLive/modules/player/types'
import { resolvePlayerType, isTrueLiveMode } from '@/subPackages/JTLive/modules/player/utils/resolvePlayerType'
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry'
import { usePlayerErrorHandler } from '@/subPackages/JTLive/modules/player/usePlayerErrorHandler'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import { useLiveInit } from './useLiveInit'
import { useLiveRoomFeatures } from './useLiveRoomFeatures'
import { useLiveRoomPageSession } from './useLiveRoomPageSession'
import { useLiveRoomUI } from './useLiveRoomUI'
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store'
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types'

/**
 * 播放地址转换：FLV → M3U8
 * @description 小程序 live-player 不支持 FLV，需转换为 M3U8
 */
function normalizePlaybackSrc(src: string): string {
  if (!src) return src
  return src.replace(/\.flv(?=([?#]|$))/i, '.m3u8')
}

export function useLiveRoomPage() {
  // ✅ 时间校准工具（用于录播/伪直播进度同步和直播时间校准）
  const { getDateAfterCalibration } = useLocalTimeCalibration()

  const {
    initStatus,
    errorMessage,
    liveInfo,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    courseStatus,
    businessMessage,
    isCourseEnded,
    switchToLivePlayback,
    initialize,
    cleanup,
    sendComment,
    onlineCount,
    watchedSeconds,
    isMediaCompleted,
    flushWatchProgress,
    playerBridge,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    markCourseEnded,
    handlePlayerTimeUpdate,
    pauseForPageHide,
    resumeForPageShow,
  } = useLiveInit()

  const features = useLiveRoomFeatures({
    courseStatus,
    isCourseEnded,
    watchedSeconds,
    isMediaCompleted,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
    sendComment,
  })

  // ============================================
  // 播放器错误辅助
  // ============================================

  /**
   * 播放器错误辅助 Hook（精简版）
   *
   * @description
   * 只保留 UI 辅助机制，播放器恢复依赖 BasePlayer 的 HLS/FLV 原生机制：
   * - ErrorDebouncer：3 秒去抖，防止重复 Toast
   * - FatalErrorTracker：连续致命错误追踪，达到阈值自动停止
   * - isStreamStartRetryPeriod：推流状态（供 ErrorHandler 策略判断）
   * - isPlayerStopped：播放器停止状态（供 UI 层判断）
   */
  const playerRetry = usePlayerRetry()

  // ✅ 播放器 Store（用于刷新时更新播放地址）
  const playerStore = usePlayerStore()

  // ✅ 错误处理器（在 useLiveRoomPage 中直接创建）
  const errorHandler = usePlayerErrorHandler({
    isStreamStartRetryPeriod: playerRetry.isStreamStartRetryPeriod,
    isInConfirmPeriod: computed(() => false), // 当前项目未使用推流结束确认期
    isStreamReadyWaitPeriod: computed(() => false), // 当前项目未使用推流就绪等待期
    onShowError: (error, message) => {
      // ✅ 致命错误：显示错误 UI
      ui.showPlayerError()
    },
  })

  const ui = useLiveRoomUI({
    courseStatus,
    isCourseEnded,
    businessMessage,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    sendComment,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    handlePlayerTimeUpdate,
  })

  const pendingResumeSeekSeconds = ref(0)
  const appliedResumeSeekKey = ref('')
  // ✅ 播放器组件重建 key（刷新按钮点击时更新，触发 BasePlayer 组件重新挂载）
  const playerKey = ref(0)

  // ============================================
  // ✅ 循环模式进度同步逻辑（录播/伪直播 + 直播回放循环播放）
  // ============================================

  /**
   * 辅助函数：将日期字符串转换为时间戳（兼容多种格式）
   */
  function toTimestamp(dateTimeString: string): number {
    if (!dateTimeString) return 0
    // 尝试 ISO 格式解析
    let isoString = dateTimeString.replace(' ', 'T')
    if (!isoString.includes('.') && !isoString.includes('Z') && !isoString.includes('+')) {
      isoString += '.000+08:00'
    }
    const timestamp = new Date(isoString).getTime()
    // 如果解析失败，尝试直接解析
    if (Number.isNaN(timestamp)) {
      return new Date(dateTimeString).getTime() || 0
    }
    return timestamp
  }

  /**
   * 判断当前时间是否在第一段播放周期
   *
   * @description
   * - 第一段：当前时间 < (课程开始时间 + 视频时长)
   * - 后续段：当前时间 >= (课程开始时间 + 视频时长)
   *
   * @returns true = 第一段（按时间同步），false = 后续段（从进度恢复）
   */
  function isInFirstChunk(): boolean {
    if (!liveRoomConfigReactive.isStreamCycleMode) {
      return true // 非循环模式，始终视为第一段
    }

    const playStartTime = liveCourseDetailReactive.playStartTime
    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))

    if (!playStartTime || duration <= 0) {
      return true
    }

    const nowTimestamp = getDateAfterCalibration().getTime()
    const startTimestamp = toTimestamp(playStartTime)
    const firstChunkEndTime = startTimestamp + (duration * 1000)

    return nowTimestamp < firstChunkEndTime
  }

  /**
   * 根据时间同步播放进度（页面恢复专用）
   *
   * @description
   * 此函数主要用于 iOS Safari 场景下的进度同步：
   * - iOS Safari 在页面切换时会自动暂停视频
   * - 返回页面时需要重新同步进度到当前时间点
   *
   * @remarks
   * - 初始化时的进度恢复由 resolvePlayerResumeSeconds 统一处理
   * - 此函数仅在页面恢复等特殊场景下调用
   * - 仅处理第一段（时间同步），后续段已在初始化时处理
   */
  async function syncProgressByDate(): Promise<void> {
    if (!liveRoomConfigReactive.isStreamCycleMode) {
      return // 非循环模式，不处理
    }

    if (!isInFirstChunk()) {
      // 后续段：进度恢复已在初始化时处理
      return
    }

    // 第一段：按时间同步进度
    const playStartTime = liveCourseDetailReactive.playStartTime
    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))

    if (!playStartTime || duration <= 0) {
      return
    }

    const nowTimestamp = getDateAfterCalibration().getTime()
    const startTimestamp = toTimestamp(playStartTime)
    const progressSeconds = Math.floor((nowTimestamp - startTimestamp) / 1000)

    // 边界检查
    if (progressSeconds < 0 || progressSeconds >= duration) {
      return
    }

    console.debug('[useLiveRoomPage] 页面恢复进度同步:', {
      progressSeconds,
      duration,
      timeSinceStart: `${Math.floor((nowTimestamp - startTimestamp) / 1000)}s`,
    })

    try {
      await playerBridge.seek(progressSeconds)
    } catch (error) {
      console.warn('[useLiveRoomPage] 进度同步失败:', error)
    }
  }

  /**
   * 计算录播课程的续播起始秒数
   *
   * @description
   * - 第一段（isInFirstChunk）：从课程开始时间计算进度
   * - 后续段：
   *   - 循环模式：使用 watchSec % duration
   *   - 普通模式：使用 lastPosition 或 watchSec
   * - 避免跳转到视频末尾（距离结束 1 秒内时回退）
   */
  function resolvePlayerResumeSeconds() {
    if (liveCourseDetailReactive.playType !== 0) {
      return 0
    }

    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))
    const playStartTime = liveCourseDetailReactive.playStartTime

    // ✅ 循环模式第一段：从课程开始时间计算进度（录播/伪直播专属，直播回放 playType=1 不走此分支）
    if (liveRoomConfigReactive.isStreamCycleMode && isInFirstChunk() && playStartTime && duration > 0) {
      const nowTimestamp = getDateAfterCalibration().getTime()
      const startTimestamp = toTimestamp(playStartTime)
      const progressSeconds = Math.floor((nowTimestamp - startTimestamp) / 1000)

      // 边界检查：进度在有效范围内
      if (progressSeconds > 0 && progressSeconds < duration) {
        // 避免跳转到视频末尾
        if (duration - progressSeconds <= 1) {
          return Math.max(duration - 1, 0)
        }
        return Math.min(progressSeconds, duration - 1)
      }
    }

    // ✅ 后续段或非循环模式：从上次观看进度恢复
    const lastPosition = Math.max(0, Math.floor(Number(liveCourseDetailReactive.lastPosition || 0)))
    const watchSec = Math.max(0, Math.floor(Number(liveCourseDetailReactive.watchSec || 0)))

    let resumeSeconds = lastPosition

    if (duration > 0 && watchSec > 0) {
      const progressFromWatchSec = watchSec % duration
      resumeSeconds = liveRoomConfigReactive.isStreamCycleMode
        ? progressFromWatchSec
        : Math.max(lastPosition, progressFromWatchSec)
    }

    if (duration > 0) {
      if (duration - resumeSeconds <= 1) {
        return Math.max(duration - 1, 0)
      }

      return Math.min(resumeSeconds, duration - 1)
    }

    return resumeSeconds
  }

  const playerSourceKey = computed(() => {
    return [
      liveCourseDetailReactive.mediaSrc,
      liveCourseDetailReactive.videoCode,
      liveCourseDetailReactive.playType,
      liveRoomConfigReactive.isStreamCycleMode, // ✅ 新增：包含循环模式状态
    ].join('::')
  })

  /**
   * 播放器类型（使用共享判断函数）
   *
   * @description
   * 统一使用 resolvePlayerType 共享函数判断播放器类型。
   * 所有场景都使用 VIDEO 组件，因为 BasePlayer 会将 FLV 转换为 M3U8。
   *
   * @see resolvePlayerType
   */
  const resolvedPlayerType = computed(() => {
    return resolvePlayerType({
      mediaSrc: liveCourseDetailReactive.mediaSrc,
      playType: liveCourseDetailReactive.playType,
      isStreamCycleMode: liveRoomConfigReactive.isStreamCycleMode,
    })
  })

  /**
   * 是否为真直播模式（使用共享判断函数）
   *
   * @description
   * 真直播模式下：
   * - 进度由 tick() 主定时器驱动
   * - handleTimeUpdate 跳过处理
   * - 播放器强制自动播放
   *
   * @see isTrueLiveMode
   */
  const isLiveMode = computed(() => {
    return isTrueLiveMode(liveCourseDetailReactive.playType, liveRoomConfigReactive.isStreamCycleMode)
  })

  const enableProgressGesture = computed(() => {
    return liveCourseDetailReactive.hasLivePlayback !== 1 && !liveRoomConfigReactive.isStreamCycleMode
  })

  const playerInitialTime = computed(() => pendingResumeSeekSeconds.value)

  // ✅ 循环播放配置（录播/伪直播、直播回放均使用 isStreamCycleMode）
  const playerLoop = computed(() => liveRoomConfigReactive.isStreamCycleMode)

  watch(
    playerSourceKey,
    () => {
      pendingResumeSeekSeconds.value = resolvePlayerResumeSeconds()
      appliedResumeSeekKey.value = ''
    },
    { immediate: true },
  )

  /**
   * 尝试应用续播跳转
   * - 仅在 loadedMetadata/canPlay 时触发
   * - 使用 sourceKey + resumeSeconds 双重校验避免重复跳转
   */
  function tryApplyResumeSeek() {
    const resumeSeconds = pendingResumeSeekSeconds.value
    if (resumeSeconds <= 0) {
      return
    }

    const resumeKey = `${playerSourceKey.value}::${resumeSeconds}`
    if (appliedResumeSeekKey.value === resumeKey) {
      return
    }

    playerBridge.seek(resumeSeconds)
      .then(() => {
        appliedResumeSeekKey.value = resumeKey
      })
      .catch((error) => {
        console.warn('[useLiveRoomPage] 恢复播放进度失败:', error)
      })
  }

  /**
   * 播放结束事件处理
   * - 直播流结束时优先尝试无感切到回放
   * - 回放接管失败时才进入页面结束态
   */
  function handleEnded() {
    // 直播流自然结束时，优先尝试无感切到回放，其次才进入页面结束态。
    if (switchToLivePlayback()) {
      return
    }

    ui.handleEnded()
    features.handleAnswerPlaybackEnded()
  }

  /**
   * 播放器状态变化事件处理
   * - 状态码 2004（直播结束/断流）优先尝试回放接管
   */
  function handleStateChange(event: any) {
    const code = event?.detail?.code

    // 2004（直播结束）和 2006（连接断开）都是直播断流信号，优先尝试无感切到回放。
    if ((code === 2004 || code === 2006) && switchToLivePlayback()) {
      return
    }

    ui.handleStateChange(event)

    if (code === 2004) {
      features.handleAnswerPlaybackEnded()
    }
  }

  function handleTimeUpdate(event: any) {
    // ✅ 真直播模式跳过 timeupdate 事件处理（由 tick() 主定时器驱动）
    // 避免 250ms 高频调用对性能的影响
    if (isLiveMode.value) {
      return
    }
    ui.handleTimeUpdate(event)
    const currentTime = Number(event?.detail?.currentTime || event?.currentTime || 0)
    features.handlePlaybackWarmup(currentTime)
  }

  function handleLoadedMetadata() {
    tryApplyResumeSeek()
  }

  function handleCanPlay() {
    tryApplyResumeSeek()
    // ✅ 进度恢复逻辑已在 resolvePlayerResumeSeconds 中统一处理
  }

  /**
   * 播放器错误处理（统一入口）
   *
   * @description
   * 错误处理流程：
   * 1. 使用 errorDebouncer 去抖（防止重复处理）
   * 2. 使用 errorHandler 分类错误
   * 3. 根据分类结果执行相应处理：
   *    - IGNORE/SHIELD：跳过处理
   *    - FATAL：显示错误 UI，设置停止状态
   *    - RETRY：尝试回放接管
   *
   * @param error - 错误对象
   */
  function handleError(error: any) {
    // ✅ 1. 使用错误去抖动器防止重复处理
    if (!playerRetry.errorDebouncer.shouldShowError(error)) {
      console.debug('[useLiveRoomPage] 错误已去抖，跳过处理')
      return
    }

    // ✅ 2. 使用 errorHandler 分类错误
    const result = errorHandler.handleError(error)

    // ✅ 3. IGNORE/SHIELD 策略：正常错误或屏蔽错误，不处理
    if (result.shouldSuppress) {
      console.debug('[useLiveRoomPage] 错误已屏蔽:', error.errMsg || error.message)
      return
    }

    // ✅ 4. 更新 UI 层错误状态
    ui.handleError(error)

    // ✅ 5. 检查播放器是否已停止（致命错误）
    if (playerRetry.isPlayerStopped.value) {
      console.debug('[useLiveRoomPage] 播放器已停止，错误 UI 已显示')
      return
    }

    // ✅ 6. 致命错误：设置停止状态，尝试回放接管
    if (result.shouldStopPlayer) {
      console.error('[useLiveRoomPage] 播放器致命错误:', error)
      playerRetry.isPlayerStopped.value = true

      // 播放器 error 也先给回放一次接管机会，避免停在最后一帧错误态
      if (switchToLivePlayback()) {
        // 回放接管成功，重置停止状态
        playerRetry.isPlayerStopped.value = false
        ui.hidePlayerError()
        return
      }

      // 无回放可切，错误 UI 已由 errorHandler.onShowError 显示
      return
    }

    // ✅ 7. 可重试错误：尝试回放接管
    // 播放器 error 也先给回放一次接管机会，避免停在最后一帧错误态
    if (switchToLivePlayback()) {
      return
    }

    // ✅ 可重试错误依赖 BasePlayer 的 HLS/FLV 原生恢复
    // 此处不再显示 Toast，避免重复提示
  }

  /**
   * 刷新播放器（错误 UI 刷新按钮回调）
   *
   * @description
   * 用户点击刷新按钮时：
   * 1. 隐藏错误 UI
   * 2. 选择正确的播放地址（回放优先）
   * 3. 转换 FLV 到 M3U8
   * 4. 更新 playerStore 播放地址
   * 5. 重置播放器状态
   * 6. 更新 playerKey 触发 BasePlayer 重新挂载
   */
  function handleRefreshPlayer() {
    console.log('[useLiveRoomPage] 用户点击刷新按钮，重建播放器组件')

    // 1. 隐藏错误 UI（同时重置 playState 为 IDLE）
    ui.hidePlayerError()

    // ✅ 关键：重置 courseStatus 为 success，确保 BasePlayer 能渲染
    // 否则 showStatusView 为 true，BasePlayer 不会显示
    if (courseStatus.value !== CourseStatusEnum.success) {
      console.log('[useLiveRoomPage] courseStatus 当前:', courseStatus.value, '，重置为 success')
      courseStatus.value = CourseStatusEnum.success
    }

    // 2. 选择正确的播放地址
    // 优先级：回放地址 > 直播地址
    // 条件：playType=1（直播）且有回放地址时使用回放地址
    let rawUrl = liveCourseDetailReactive.mediaSrc || ''

    // 如果是直播模式且有回放地址，优先使用回放地址
    if (liveCourseDetailReactive.playType === 1 && liveCourseDetailReactive.livePlaybackUrl) {
      rawUrl = liveCourseDetailReactive.livePlaybackUrl
      console.log('[useLiveRoomPage] 使用回放地址:', rawUrl)
    } else {
      console.log('[useLiveRoomPage] 使用直播地址:', rawUrl)
    }

    // 3. 转换 FLV 到 M3U8
    const normalizedUrl = normalizePlaybackSrc(rawUrl)
    console.log('[useLiveRoomPage] 地址转换:', rawUrl, '→', normalizedUrl)

    // 4. 更新 playerStore 播放地址和状态
    playerStore.updatePlaybackUrl(normalizedUrl)
    playerStore.updatePlayState(PlayerStatus.LOADING)

    // 5. 重置播放器状态（错误追踪器等）
    playerRetry.resetAll()

    // 6. 更新 playerKey，触发 BasePlayer 组件重新挂载
    playerKey.value += 1

    console.log('[useLiveRoomPage] playerKey 已更新:', playerKey.value)
    console.log('[useLiveRoomPage] playerStore.playbackUrl:', playerStore.playbackUrl)
    console.log('[useLiveRoomPage] playerStore.playState:', playerStore.playState)
  }

  const pageSession = useLiveRoomPageSession({
    liveInfo,
    initialize,
    cleanup,
    onPageHide: pauseForPageHide,
    onPageShow: resumeForPageShow,
  })

  return {
    initStatus,
    errorMessage,
    liveInfo,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    watchedSeconds,
    businessMessage,
    onlineCount,
    courseStatus,
    isCourseEnded,
    playerBridge,
    playerId: ui.playerId,
    playerKey, // ✅ 播放器组件重建 key（刷新按钮触发更新）
    playbackUrl: ui.playbackUrl,
    playerInitialTime,
    playerLoop,
    playerType: resolvedPlayerType, // ✅ 动态播放器类型（使用共享函数）
    isLiveMode, // ✅ 真直播模式判断（供外部使用）
    enableProgressGesture,
    // ✅ 循环模式进度同步相关方法（录播/伪直播进度恢复、页面恢复等场景）
    isInFirstChunk,
    syncProgressByDate,
    commentInput: ui.commentInput,
    showStatusView: ui.showStatusView,
    statusTitle: ui.statusTitle,
    showCommentPanel: ui.showCommentPanel,
    showMoreEntry: ui.showMoreEntry,
    showShareEntry: ui.showShareEntry,
    showDescEntry: ui.showDescEntry,
    descLabel: computed(() => liveCourseDetailReactive.shareName || '课程介绍'),
    descContent: computed(() => liveCourseDetailReactive.shareDesc || ''),
    commentMaxLength: ui.commentMaxLength,
    ...features,
    commentPlaceholder: ui.commentPlaceholder,
    commentDisabled: ui.commentDisabled,
    sendDisabled: ui.sendDisabled,
    updateCommentInput: ui.updateCommentInput,
    handleSendComment: ui.handleSendComment,
    handleRetry: pageSession.handleRetry,
    handlePlay: ui.handlePlay,
    handlePause: ui.handlePause,
    handleWaiting: ui.handleWaiting,
    handleEnded,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleCanPlay,
    handleError,
    handleStateChange,
    // ✅ 播放器错误 UI 状态
    showPlayerErrorOverlay: ui.showPlayerErrorOverlay,
    playerErrorMessage: ui.playerErrorMessage,
    handleRefreshPlayer, // ✅ 刷新播放器（由 useLiveRoomPage 处理）
  }
}
