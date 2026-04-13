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
 *
 * @features
 * - 播放进度恢复：录播课程自动跳转到上次观看位置
 * - 无感回放切换：直播流结束/断流时自动切换到回放源
 * - 错误兜底：播放器错误时尝试回放接管，避免停留在错误态
 * - 循环模式处理：直播循环模式下特殊处理进度计算
 * - 页面会话管理：页面隐藏/显示时的播放器暂停/恢复
 *
 * @example
 * ```typescript
 * const page = useLiveRoomPage()
 * provideLiveRoomPageContext(page)
 * ```
 */

import { computed, ref, watch } from 'vue'
import { useLiveInit } from './useLiveInit'
import { useLiveRoomFeatures } from './useLiveRoomFeatures'
import { useLiveRoomPageSession } from './useLiveRoomPageSession'
import { useLiveRoomUI } from './useLiveRoomUI'

export function useLiveRoomPage() {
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

  /**
   * 计算录播课程的续播起始秒数
   * - 优先使用 lastPosition（后端记录的上次位置）
   * - 若存在 watchSec，则按循环模式或普通模式计算实际进度
   * - 避免跳转到视频末尾（距离结束 1 秒内时回退）
   */
  function resolvePlayerResumeSeconds() {
    if (liveCourseDetailReactive.playType !== 0) {
      return 0
    }

    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))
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
    ].join('::')
  })

  const enableProgressGesture = computed(() => {
    return liveCourseDetailReactive.hasLivePlayback !== 1 && !liveRoomConfigReactive.isStreamCycleMode
  })

  const playerInitialTime = computed(() => pendingResumeSeekSeconds.value)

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
    // 2004 是直播结束/断流常见状态码，这里和 ended 走同一套回放兜底。
    if (event?.detail?.code === 2004 && switchToLivePlayback()) {
      return
    }

    ui.handleStateChange(event)

    if (event?.detail?.code === 2004) {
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
  }

  function handleError(error: any) {
    ui.handleError(error, { silent: true })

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
    enableProgressGesture,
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
