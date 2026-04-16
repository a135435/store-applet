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
 * 4. 播放器重试机制（usePlayerRetry）：错误去抖、致命错误追踪、健康检查
 *
 * @features
 * - 播放进度恢复：录播课程自动跳转到上次观看位置
 * - 无感回放切换：直播流结束/断流时自动切换到回放源
 * - 错误兜底：播放器错误时尝试回放接管，避免停留在错误态
 * - 循环模式处理：直播循环模式下特殊处理进度计算
 * - 页面会话管理：页面隐藏/显示时的播放器暂停/恢复
 * - 错误去抖动：防止重复处理相同错误
 * - 致命错误追踪：连续致命错误自动停止播放器
 * - 健康检查：自动恢复播放器僵死状态
 * - App Show 恢复：从后台切换回前台时自动恢复播放
 *
 * @example
 * ```typescript
 * const page = useLiveRoomPage()
 * provideLiveRoomPageContext(page)
 * ```
 */

import { computed, ref, watch } from 'vue'
import { PlayerType, type PlayerError } from '@/subPackages/JTLive/modules/player/types'
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry'
import { isForceReloadError } from '@/subPackages/JTLive/modules/player/fatal-error'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { useLiveInit } from './useLiveInit'
import { useLiveRoomFeatures } from './useLiveRoomFeatures'
import { useLiveRoomPageSession } from './useLiveRoomPageSession'
import { useLiveRoomUI } from './useLiveRoomUI'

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
  // 播放器重试机制
  // ============================================

  /**
   * 播放器重试 Hook
   *
   * @description
   * 提供高级错误处理功能：
   * - ErrorDebouncer：3 秒去抖，防止重复处理相同错误
   * - FatalErrorTracker：连续致命错误追踪，达到阈值自动停止
   * - HealthChecker：5 秒健康检查，自动恢复僵死状态
   * - App Show 监听：从后台返回时自动恢复播放
   */
  const playerRetry = usePlayerRetry(playerBridge, {
    // 强制刷新回调：检测到顽固错误时重建播放器
    onReload: async () => {
      console.debug('[useLiveRoomPage] 检测到顽固错误，重建播放器')
      // 通过 reset + play 触发播放器重建
      playerBridge.reset()
      // 等待一帧后重新播放
      await new Promise(resolve => setTimeout(resolve, 100))
      await playerBridge.play()
    },
    // 重试失败回调
    onRetryError: (error: PlayerError, isMax: boolean) => {
      if (isMax) {
        console.error('[useLiveRoomPage] 达到最大重试次数:', error)
      }
      else {
        console.warn('[useLiveRoomPage] 重试失败:', error)
      }
    },
    // 重试成功回调
    onRetrySuccess: () => {
      console.debug('[useLiveRoomPage] 重试成功，播放恢复正常')
    },
    // 停止播放器回调（致命错误达到阈值）
    onStopPlayer: (message?: string) => {
      console.error('[useLiveRoomPage] 致命错误达到阈值，停止播放器')
      uni.showToast({
        title: message || '播放异常，请刷新页面重试',
        icon: 'none',
      })
    },
    // 健康检查恢复完全失败回调：尝试切换回放或标记课程结束
    onRecoveryFailed: () => {
      console.warn('[useLiveRoomPage] 健康检查恢复失败，尝试切换回放')
      if (!switchToLivePlayback()) {
        console.warn('[useLiveRoomPage] 无回放地址，标记课程结束')
        markCourseEnded()
      }
    },
    // 检查是否正在播放（健康检查用）
    isPlayingCheck: () => {
      // 通过 playerBridge 的 isPlaying 状态判断
      return playerBridge.isPlaying?.value === true
    },
    // 是否正在推流（健康检查跳过条件）
    isLiving: computed(() => liveCourseDetailReactive.playType !== 0),
    // 是否有播放地址（健康检查跳过条件）
    hasPlaybackUrl: computed(() => Boolean(liveCourseDetailReactive.mediaSrc)),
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
    // ✅ 传递重试机制配置
    errorHandling: {
      isStreamStartRetryPeriod: playerRetry.isStreamStartRetryPeriod,
      isInConfirmPeriod: computed(() => false), // 当前项目未使用推流结束确认期
      isStreamReadyWaitPeriod: computed(() => false), // 当前项目未使用推流就绪等待期
      retryCount: playerRetry.retryCount,
      maxRetryCount: playerRetry.MAX_RETRY_COUNT,
      // 触发重试回调
      onShouldRetry: (error: PlayerError) => {
        // 检查是否需要强制刷新组件
        if (error && isForceReloadError(error)) {
          console.debug('[useLiveRoomPage] 检测到顽固错误，安排快速重试')
          playerRetry.scheduleQuickRetry()
        }
        else {
          console.debug('[useLiveRoomPage] 检测到可重试错误，安排常规重试')
          playerRetry.scheduleRetry(error)
        }
      },
      // 错误去抖动器（共享实例）
      errorDebouncer: playerRetry.errorDebouncer,
      // 致命错误追踪器（共享实例）
      fatalErrorTracker: playerRetry.fatalErrorTracker,
    },
  })

  const pendingResumeSeekSeconds = ref(0)
  const appliedResumeSeekKey = ref('')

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
   * 根据播放源 URL 和播放模式判断播放器类型
   *
   * @description
   * - MP4 格式 → VIDEO（录播/回放）
   * - M3U8 格式 → VIDEO（兼容性更好）
   * - FLV 格式 + 非循环模式 → LIVE_PLAYER（直播）
   * - 循环模式（录播/伪直播、直播回放） → VIDEO
   *
   * @note
   * ⚠️ 当前项目中直播 FLV 地址会被服务端强制转换为 M3U8 格式返回，
   * 因此实际直播流 URL 可能是 M3U8 而非 FLV，导致下方 FLV 判断条件不生效。
   * 如后续需要恢复 FLV 直播支持，请检查 mediaSrc 的实际 URL 格式。
   * 若确认为原生 FLV 流，可将 M3U8 判断条件移除或调整优先级。
   */
  const resolvedPlayerType = computed(() => {
    const src = liveCourseDetailReactive.mediaSrc || ''

    // MP4 格式必须使用 video 组件
    if (/\.mp4(?=([?#]|$))/i.test(src)) {
      return PlayerType.VIDEO 
    }

    // M3U8 格式使用 video 组件（兼容性更好）
    // ⚠️ 注意：当前 FLV 直播流会被转换为 M3U8，所以这里会命中 M3U8 判断而非 FLV 判断
    if (/\.m3u8(?=([?#]|$))/i.test(src)) {
      return PlayerType.VIDEO
    }

    // 循环模式（录播/伪直播、直播回放）使用 video 组件
    if (liveRoomConfigReactive.isStreamCycleMode) {
      return PlayerType.VIDEO
    }

    // FLV/RTMP 直播使用 live-player
    // ⚠️ 注意：当前项目 FLV 地址会被转换为 M3U8，此条件可能不生效
    // 若后续恢复 FLV 支持，请调整上方 M3U8 判断逻辑
    if (/\.flv(?=([?#]|$))/i.test(src) || src.startsWith('rtmp://')) {
      return PlayerType.LIVE_PLAYER
    }

    // 默认使用 VIDEO
    return PlayerType.VIDEO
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

  function handleError(error: any) {
    // ✅ 使用错误去抖动器防止重复处理
    if (!playerRetry.errorDebouncer.shouldShowError(error)) {
      console.debug('[useLiveRoomPage] 错误已去抖，跳过处理')
      return
    }

    // ✅ 调用 UI 层错误处理，返回是否屏蔽
    const suppressed = ui.handleError(error, { silent: true })

    // ✅ 如果错误已屏蔽（bufferStalledError 等），不执行后续处理
    if (suppressed) {
      return
    }

    // ✅ 检查播放器是否已停止（致命错误达到阈值）
    if (playerRetry.isPlayerStopped.value) {
      console.debug('[useLiveRoomPage] 播放器已停止，跳过错误处理')
      return
    }

    // 播放器 error 也先给回放一次接管机会，避免停在最后一帧错误态。
    if (switchToLivePlayback()) {
      return
    }

    uni.showToast({
      title: '播放失败，请稍后重试',
      icon: 'none',
    })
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
    liveCourseDetailReactive,
    watchedSeconds,
    businessMessage,
    onlineCount,
    courseStatus,
    isCourseEnded,
    playerBridge,
    playerId: ui.playerId,
    playbackUrl: ui.playbackUrl,
    playerInitialTime,
    playerLoop,
    playerType: resolvedPlayerType, // ✅ 新增：动态播放器类型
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
  }
}
