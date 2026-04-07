/**
 * 直播页面级组合 Hook
 *
 * @description
 * 只负责拼装三类页面级能力：
 * 1. 初始化总控
 * 2. 页面会话与分享
 * 3. 页面展示态与房间特性装配
 */

import { computed } from 'vue'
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

  function handleEnded() {
    ui.handleEnded()
    features.handlePlaybackWarmup(3)
    features.handleAnswerPlaybackEnded()
  }

  function handleStateChange(event: any) {
    ui.handleStateChange(event)

    if (event?.detail?.code === 2004) {
      features.handlePlaybackWarmup(3)
      features.handleAnswerPlaybackEnded()
    }
  }

  function handleTimeUpdate(event: any) {
    ui.handleTimeUpdate(event)
    const currentTime = Number(event?.detail?.currentTime || event?.currentTime || 0)
    features.handlePlaybackWarmup(currentTime)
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
    handleError: ui.handleError,
    handleStateChange,
  }
}
