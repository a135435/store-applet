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
import type { PlayerError } from '@/subPackages/JTLive/modules/player/types'
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry'
import { isForceReloadError } from '@/subPackages/JTLive/modules/player/fatal-error'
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
