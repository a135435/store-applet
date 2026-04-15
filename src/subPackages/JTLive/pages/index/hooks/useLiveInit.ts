/**
 * @module pages/index/hooks/useLiveInit
 * @description 直播间初始化 Hook - 统一管理直播间初始化流程
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 统一管理直播间的初始化流程，包括获取系统变量、解析参数、获取直播详情、
 * 初始化播放器和IM、进入/退出直播间。主链路顺序严格编排，确保初始化顺序正确。
 *
 * @features
 * - 主链路编排：登录校验 → 系统变量 → 参数解析 → 直播详情 → 播放器/IM
 * - 状态管理：initStatus/errorMessage/courseStatus/businessMessage
 * - 进度恢复：setupWatchProgress 恢复观看进度
 * - 课程结束：markCourseEnded/switchToLivePlayback 回放切换
 * - 评论发送：sendComment 统一处理评论发送逻辑
 * - 页面生命周期：pauseForPageHide/resumeForPageShow 处理页面切换
 * - 定时器管理：在线人数轮询/课程结束定时器
 *
 * @returns
 * - initStatus: 初始化状态（idle/loading/success/error）
 * - errorMessage: 错误信息
 * - liveInfo: 直播信息
 * - courseStatus: 课程状态
 * - initialize: 执行初始化
 * - cleanup: 清理资源
 * - sendComment: 发送评论
 * - playerBridge: 播放器桥接
 */

import { onBeforeUnmount, ref } from 'vue'
import { RouteName } from '@/routes/enums/routeNameEnum'
import { redirectTo } from '@/routes/utils/navigateUtils'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { useIMConnect } from './useIMConnect'
import { usePlayerControl } from './usePlayerControl'
import { useLiveBootstrap, getJTLiveStatusMessage } from './useLiveBootstrap'
import { useLiveWatchProgress } from './useLiveWatchProgress'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { LiveEvents, RoomEvents } from '@/subPackages/JTLive/core/event/types'
import {
  globalTimerRegistry,
  type IntervalId,
  type TimerId,
  TimerNamespace,
} from '@/subPackages/JTLive/core/utils'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { usePermission } from '@/subPackages/JTLive/hooks/usePermission'
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment'
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store'
import { TimerManager } from '@/subPackages/JTLive/modules/room/timer'
import {
  enterOrExitLive,
  getOnlineMemberNum,
  type LiveInfo,
} from '@/subPackages/JTLive/services/api/live'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'

export type InitStatus = 'idle' | 'loading' | 'success' | 'error'

const MAX_TIMEOUT_DELAY = 2147483647

function toTimestamp(value: string) {
  const timestamp = new Date(value.replace(' ', 'T')).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}

// redirectTo 成功后当前页面会被替换，这里用一个永不 resolve 的 Promise 中断后续初始化流程。
function waitForRedirect(): Promise<never> {
  return new Promise(() => {})
}

export function useLiveInit() {
  const socialUserStore = useUserStoreWithoutSetup()
  const {
    initIM,
    disconnectIM,
    restoreIMForPageShow,
    sendComment: sendIMComment,
  } = useIMConnect()
  const { initPlayer, reset: resetPlayer, playerBridge } = usePlayerControl()
  const { isLoggedIn, canInteract } = usePermission()
  const eventBus = useEventBus()
  const commentStore = useCommentStore()
  const playerStore = usePlayerStore()
  const timerManager = TimerManager.getInstance()
  const {
    watchedSeconds,
    isMediaCompleted,
    setup: setupWatchProgress,
    handlePlay: handleProgressPlay,
    handlePause: handleProgressPause,
    handleEnded: handleProgressEnded,
    handleTimeUpdate: handleProgressTimeUpdate,
    flush: flushWatchProgress,
    cleanup: cleanupWatchProgress,
    reset: resetWatchProgress,
    isCourseAlreadyEnded,
    pauseForPageHide: pauseWatchProgressForPageHide,
    resumeForPageShow: resumeWatchProgressForPageShow,
  } = useLiveWatchProgress()
  const { getDateAfterCalibration } = useLocalTimeCalibration()
  const {
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    initSystemVar,
    resolveInitParams,
    loadLiveDetail,
    resetBootstrapState,
  } = useLiveBootstrap()

  const initStatus = ref<InitStatus>('idle')
  const errorMessage = ref<string | null>(null)
  const liveInfo = ref<LiveInfo | null>(null)
  const onlineCount = ref(0)
  const lastCommentTimestamp = ref(0)
  const courseStatus = ref<CourseStatusEnum>(CourseStatusEnum.idle)
  const businessMessage = ref('')
  const isCourseEnded = ref(false)
  let cleanupPromise: Promise<void> | null = null
  let hasEnteredRoom = false
  // 直播断流、播放结束、播放器 error 都可能命中回放兜底，只允许切一次避免重复重建播放器。
  let hasSwitchedToLivePlayback = false

  // 直达 JTLive index 且登录态失效时，优先复用当前入口携带的 state，其次再回退到与当前 liveId 对得上的缓存 state。
  function resolveLoginEntryState(
    liveId: string,
    extraParams?: {
      courseTplId?: string
      imGroupId?: string
      endTime?: string
      state?: string
    },
  ) {
    const explicitState = String(extraParams?.state || '').trim()
    if (explicitState) {
      return explicitState
    }

    const cachedCourseId = String(socialUserStore.officialState?.courseDto?.id || '').trim()
    const currentLiveId = String(liveId || '').trim()
    const canUseCachedState = !currentLiveId || !cachedCourseId || cachedCourseId === currentLiveId
    if (!canUseCachedState) {
      return ''
    }

    return String(
      socialUserStore.officialState?.state
        || socialUserStore.miniProgramState
        || '',
    ).trim()
  }

  // 未登录但还能确定入口 state 时，统一回到 JTLiveCheck 补登录，避免 index 页直接初始化失败。
  async function redirectToLoginCheck(entryState: string) {
    if (!entryState) {
      return false
    }

    initStatus.value = 'idle'
    errorMessage.value = null
    hideInitLoading()

    await redirectTo({
      url: RouteName.JTLiveCheck,
      props: { state: entryState },
    })

    return true
  }

  function handleUserKickedOut(event?: { content?: string }) {
    businessMessage.value = event?.content || '您已被移出当前直播间'
    courseStatus.value = CourseStatusEnum.kickoff
    void disconnectIM()
  }

  function handlePlaybackReady(event?: { playbackUrl?: string }) {
    const playbackUrl = String(event?.playbackUrl || '').trim()
    if (!playbackUrl) {
      return
    }

    liveCourseDetailReactive.hasLivePlayback = 1
    liveCourseDetailReactive.livePlaybackUrl = playbackUrl

    // ✅ 修复：收到回放生成通知后立即切换，不再等待直播结束
    // 因为回放生成意味着直播录制已完成，可以无缝切换到回放源
    switchToLivePlayback()
  }

  eventBus.on(RoomEvents.USER_KICKED_OUT, handleUserKickedOut)
  eventBus.on(LiveEvents.PLAYBACK_READY, handlePlaybackReady)

  function showInitLoading() {
    uni.showLoading({
      title: '加载中',
      mask: true,
    })
  }

  function hideInitLoading() {
    uni.hideLoading()
  }

  function resetPageState() {
    liveInfo.value = null
    onlineCount.value = 0
    lastCommentTimestamp.value = 0
    courseStatus.value = CourseStatusEnum.idle
    businessMessage.value = ''
    isCourseEnded.value = false
    hasEnteredRoom = false
    hasSwitchedToLivePlayback = false
    resetBootstrapState()
  }

  function switchToLivePlayback() {
    const playbackUrl = String(liveCourseDetailReactive.livePlaybackUrl || '').trim()
    if (
      hasSwitchedToLivePlayback
      || liveCourseDetailReactive.playType !== 1
      || liveCourseDetailReactive.hasLivePlayback !== 1
      || !playbackUrl
    ) {
      return false
    }

    // 切回放时继续复用当前直播页，不再走”直播结束”状态页，避免用户停留在最后一帧。
    hasSwitchedToLivePlayback = true
    isCourseEnded.value = false
    businessMessage.value = ''
    liveCourseDetailReactive.playType = 0
    liveCourseDetailReactive.status = CourseStatusEnum.success
    liveCourseDetailReactive.mediaSrc = playbackUrl
    // ✅ 切换到回放时启用循环模式配置
    liveRoomConfigReactive.isStreamCycleMode = true
    stopCourseEndTimer()
    playerStore.setError(null)
    initPlayer(playbackUrl)
    return true
  }

  function stopRoomTimers() {
    stopOnlineCountPolling()
    stopCourseEndTimer()
    timerManager.stopAll()
  }

  async function resetRuntimeStateAfterInitFailure() {
    stopRoomTimers()
    await disconnectIM()
    resetPlayer()
    resetWatchProgress()
    resetPageState()
  }

  async function handlePageShow(): Promise<void> {
    resumeWatchProgressForPageShow()
    startCourseEndTimer()
    // 页面恢复只补观看态和被抢占后的 IM，不复用 cleanup 的离房语义。
    await restoreIMForPageShow()
  }

  function handlePageHide(): void {
    // 暂离页面只暂停观看计时，真正离房仍由 cleanup 统一处理。
    stopCourseEndTimer()
    pauseWatchProgressForPageHide()
  }

  /**
   * 执行直播页初始化。
   *
   * @description
   * 主链路顺序：
   * 1. 登录校验
   * 2. 拉系统变量
   * 3. 解析入口参数
   * 4. 获取并填充直播详情
   * 5. 根据课程状态决定是否继续初始化播放器/IM
   */
  async function initialize(
    liveId: string,
    extraParams?: {
      courseTplId?: string
      imGroupId?: string
      endTime?: string
      state?: string
    },
  ): Promise<LiveInfo> {
    try {
      // 重置全局 Store 状态，防止切换直播间时状态残留
      commentStore.reset()
      playerStore.reset()

      initStatus.value = 'loading'
      errorMessage.value = null
      showInitLoading()

      console.log('[useLiveInit] 开始初始化直播间:', liveId, '额外参数:', extraParams)

      if (!isLoggedIn.value) {
        const entryState = resolveLoginEntryState(liveId, extraParams)
        // 分享回流或缓存恢复时可能直接落到 index 页，这里先回跳承接页补登录，再继续进入直播间。
        if (await redirectToLoginCheck(entryState)) {
          return await waitForRedirect()
        }

        throw new Error('登录状态已失效，请从直播链接重新进入')
      }

      console.log('[useLiveInit] 获取系统变量...')
      await initSystemVar()

      console.log('[useLiveInit] 解析初始化参数...')
      const resolvedParams = await resolveInitParams({
        liveId,
        courseTplId: extraParams?.courseTplId,
        imGroupId: extraParams?.imGroupId,
        endTime: extraParams?.endTime,
        state: extraParams?.state,
      })

      console.log('[useLiveInit] 获取直播详情...')
      // bootstrap 阶段会把课程详情、房间配置、观看进度恢复字段一次性填充完成，
      // 后续页面层只消费这些响应式对象，不再重复请求详情接口。
      const detail = await loadLiveDetail(resolvedParams.liveId, resolvedParams.state)
      courseStatus.value = detail.status
      businessMessage.value = getJTLiveStatusMessage(detail.status, detail)
      isCourseEnded.value = false

      const info: LiveInfo = {
        liveId: detail.id || resolvedParams.liveId,
        courseTplId: detail.courseTplId,
        imGroupId: detail.imGroupId,
        title: detail.title,
        cover: detail.img,
        status: 1,
        startTime: detail.playStartTime,
        endTime: detail.playEndTime,
        streamerId: detail.groupMgrId,
        streamerName: detail.gmName,
        streamerImg: '',
      }
      liveInfo.value = info
      setupWatchProgress(detail, liveRoomConfigReactive)

      if (resolvedParams.courseTplId && info.courseTplId && info.courseTplId !== resolvedParams.courseTplId) {
        console.warn('[useLiveInit] courseTplId 不匹配', {
          expected: resolvedParams.courseTplId,
          actual: info.courseTplId,
        })
      }

      if (resolvedParams.imGroupId && info.imGroupId && info.imGroupId !== resolvedParams.imGroupId) {
        console.warn('[useLiveInit] imGroupId 不匹配', {
          expected: resolvedParams.imGroupId,
          actual: info.imGroupId,
        })
      }

      if (detail.status !== CourseStatusEnum.success) {
        // 非 success 的业务态只展示状态弹窗，不再继续初始化播放器和 IM。
        initStatus.value = 'success'
        console.log('[useLiveInit] 初始化完成，当前处于业务状态:', detail.status)
        return info
      }

      if (!detail.mediaSrc) {
        throw new Error('未获取到直播播放地址')
      }

      // ✅ 如果已切换到回放模式（playType === 0），跳过课程结束判断
      // 回放模式下时间已过不影响播放
      if (liveCourseDetailReactive.playType !== 0
        && !liveSystemVarReactive.allowAnswerAfterPlayEndTime
        && isCourseAlreadyEnded()) {
        markCourseEnded()
        initStatus.value = 'success'
        return info
      }

      console.log('[useLiveInit] 初始化播放器...')
      initPlayer(detail.mediaSrc)

      console.log('[useLiveInit] 初始化 IM...')
      await initIM({
        courseTplId: detail.courseTplId,
        imGroupId: detail.imGroupId,
        playEndTime: detail.playEndTime,
        liveType: detail.playType,
      })

      console.log('[useLiveInit] 进入直播间...')
      // 只有媒体地址和 IM 都准备完成后，才上报“进入直播间”，
      // 避免把初始化失败的会话误记成有效观看。
      await enterOrExitLive({
        courseTplId: detail.courseTplId,
        entryOrExit: 1,
        isCloudStream: detail.isCloudStream,
      })
      hasEnteredRoom = true

      // 当前页面暂未展示强依赖在线人数的实时数据，先保留轮询实现，默认不启用。
      // startOnlineCountPolling(detail.imGroupId)
      startCourseEndTimer()

      initStatus.value = 'success'
      console.log('[useLiveInit] 直播间初始化成功')

      return info
    }
    catch (error) {
      await resetRuntimeStateAfterInitFailure()
      initStatus.value = 'error'
      errorMessage.value = error instanceof Error ? error.message : '初始化失败'
      console.error('[useLiveInit] 初始化失败:', error)
      throw error
    }
    finally {
      hideInitLoading()
    }
  }

  async function cleanup(): Promise<void> {
    if (cleanupPromise) {
      return cleanupPromise
    }

    cleanupPromise = (async () => {
      console.log('[useLiveInit] 开始清理资源...')
      hideInitLoading()

      const exitPayload = hasEnteredRoom && liveInfo.value
        ? {
            courseTplId: liveInfo.value.courseTplId,
            isCloudStream: liveCourseDetailReactive.isCloudStream,
          }
        : null

      stopRoomTimers()
      await disconnectIM()
      resetPlayer()

      try {
        await cleanupWatchProgress()
      }
      catch (error) {
        console.error('[useLiveInit] 清理观看进度失败:', error)
        resetWatchProgress()
      }

      if (exitPayload) {
        enterOrExitLive({
          courseTplId: exitPayload.courseTplId,
          entryOrExit: 0,
          isCloudStream: exitPayload.isCloudStream,
        }).catch((error) => {
          console.error('[useLiveInit] 退出直播间失败:', error)
        })
      }

      initStatus.value = 'idle'
      errorMessage.value = null
      resetPageState()

      console.log('[useLiveInit] 资源清理完成')
    })().finally(() => {
      cleanupPromise = null
    })

    return cleanupPromise
  }

  let onlineCountTimer: IntervalId | null = null
  let courseEndTimer: TimerId | null = null

  function startOnlineCountPolling(groupId: string) {
    stopOnlineCountPolling()
    void fetchOnlineCount(groupId)
    onlineCountTimer = globalTimerRegistry.setInterval(
      TimerNamespace.ROOM,
      () => {
        void fetchOnlineCount(groupId)
      },
      30000,
      'LiveInit.onlineCountPolling',
    )
    console.log('[useLiveInit] 在线人数轮询已启动')
  }

  async function fetchOnlineCount(groupId: string) {
    try {
      const res = await getOnlineMemberNum(groupId)
      const count = typeof res === 'number'
        ? res
        : Number(res?.onlineNumber ?? res?.count ?? 0)

      onlineCount.value = Number.isFinite(count) ? count : 0
    }
    catch (error) {
      console.error('[useLiveInit] 获取在线人数失败:', error)
    }
  }

  function stopOnlineCountPolling() {
    if (onlineCountTimer) {
      globalTimerRegistry.clearInterval(onlineCountTimer)
      onlineCountTimer = null
      console.log('[useLiveInit] 在线人数轮询已停止')
    }
  }

  /**
   * 定时检查课程是否到达结束时间。
   */
  function resolveCourseEndDelay() {
    if (hasSwitchedToLivePlayback || liveCourseDetailReactive.playType === 0) {
      return null
    }

    if (liveSystemVarReactive.allowAnswerAfterPlayEndTime || !liveCourseDetailReactive.playEndTime) {
      return null
    }

    const endTimestamp = toTimestamp(liveCourseDetailReactive.playEndTime)
    if (endTimestamp <= 0) {
      return null
    }

    return endTimestamp - getDateAfterCalibration().getTime()
  }

  function scheduleCourseEnd(delay: number) {
    const timeoutDelay = Math.min(delay, MAX_TIMEOUT_DELAY)

    courseEndTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        courseEndTimer = null

        if (isCourseAlreadyEnded()) {
          markCourseEnded()
          return
        }

        startCourseEndTimer()
      },
      timeoutDelay,
      'LiveInit.courseEndTimer',
    )
  }

  function startCourseEndTimer() {
    stopCourseEndTimer()

    const delay = resolveCourseEndDelay()
    if (delay == null) {
      return
    }

    if (delay <= 0) {
      markCourseEnded()
      return
    }

    scheduleCourseEnd(delay)
  }

  function stopCourseEndTimer() {
    if (courseEndTimer) {
      globalTimerRegistry.clearTimeout(courseEndTimer)
      courseEndTimer = null
    }
  }

  /**
   * 把当前直播标记为“已结束”。
   *
   * @description
   * 此处只负责页面内状态切换和进度暂停，不直接做页面跳转。
   */
  function markCourseEnded() {
    if (isCourseEnded.value) {
      return
    }

    if (hasSwitchedToLivePlayback) {
      stopCourseEndTimer()
      return
    }

    if (switchToLivePlayback()) {
      stopCourseEndTimer()
      return
    }

    // 结束态只切换当前页的展示状态，由页面层决定是否提示、是否允许其它互动入口继续展示。
    isCourseEnded.value = true
    businessMessage.value = '直播已结束'
    stopCourseEndTimer()
    // stopOnlineCountPolling()
    handleProgressPause()
  }

  /**
   * 发送直播评论。
   *
   * @description
   * 这里统一做课程结束、评论开关、禁言状态和发送频率校验。
   */
  async function sendComment(content: string): Promise<void> {
    if (!liveInfo.value) {
      throw new Error('直播间尚未初始化完成')
    }

    if (isCourseEnded.value) {
      throw new Error('直播已结束')
    }

    if (liveRoomConfigReactive.enableComment !== 1) {
      throw new Error('当前直播间未开启评论')
    }

    if (commentStore.isGlobalMuted) {
      throw new Error('当前全员禁言中')
    }

    if (!canInteract(liveCourseDetailReactive.isMute || commentStore.isSelfMuted)) {
      throw new Error(liveCourseDetailReactive.isMute || commentStore.isSelfMuted ? '当前已被禁言' : '当前无发言权限')
    }

    const intervalSeconds = Math.max(1, Number(liveSystemVarReactive.liveCommentSendIntervalTime || 10))
    const now = Date.now()
    const elapsed = now - lastCommentTimestamp.value
    if (lastCommentTimestamp.value && elapsed < intervalSeconds * 1000) {
      const waitSeconds = Math.ceil((intervalSeconds * 1000 - elapsed) / 1000)
      throw new Error(`发送过于频繁，请${waitSeconds}秒后再试`)
    }

    await sendIMComment(content)
    lastCommentTimestamp.value = now
  }

  function handlePlayerPlay() {
    handleProgressPlay()
  }

  function handlePlayerPause() {
    handleProgressPause()
  }

  function handlePlayerEnded() {
    handleProgressEnded()
  }

  function handlePlayerTimeUpdate(currentTime?: number) {
    handleProgressTimeUpdate(currentTime)
  }

  onBeforeUnmount(() => {
    eventBus.off(RoomEvents.USER_KICKED_OUT, handleUserKickedOut)
    eventBus.off(LiveEvents.PLAYBACK_READY, handlePlaybackReady)
    void cleanup()
  })

  return {
    initStatus,
    errorMessage,
    liveInfo,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    onlineCount,
    watchedSeconds,
    isMediaCompleted,
    courseStatus,
    businessMessage,
    isCourseEnded,
    switchToLivePlayback,
    initialize,
    cleanup,
    sendComment,
    flushWatchProgress,
    playerBridge,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    markCourseEnded,
    handlePlayerTimeUpdate,
    pauseForPageHide: handlePageHide,
    resumeForPageShow: handlePageShow,
  }
}
