/**
 * @module pages/index/hooks/useLiveRoomUI
 * @description 直播间 UI 状态管理 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 只处理页面展示层状态，不直接承担初始化请求职责。
 * 负责播放器状态同步、评论输入控制、UI 元素显隐逻辑。
 *
 * @features
 * - 播放器状态同步：将播放器事件转换为 PlayerStore 状态
 * - 评论输入控制：根据权限、禁言状态动态设置输入框禁用态
 * - 评论占位提示：多层级提示文案（未登录/无权限/禁言等）
 * - UI 入口显隐：更多/分享/介绍按钮的条件显示
 * - 错误处理：播放器错误时统一 Toast 提示
 *
 * @param options 配置选项
 * @param options.courseStatus - 课程状态
 * @param options.isCourseEnded - 课程是否结束
 * @param options.businessMessage - 业务错误消息
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 * @param options.sendComment - 发送评论函数
 * @param options.handlePlayerPlay - 播放器播放事件回调
 * @param options.handlePlayerPause - 播放器暂停事件回调
 * @param options.handlePlayerEnded - 播放器结束事件回调
 * @param options.handlePlayerTimeUpdate - 播放器时间更新回调
 *
 * @example
 * ```typescript
 * const ui = useLiveRoomUI({
 *   courseStatus,
 *   isCourseEnded,
 *   businessMessage,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 *   sendComment,
 *   handlePlayerPlay,
 *   handlePlayerPause,
 *   handlePlayerEnded,
 *   handlePlayerTimeUpdate,
 * })
 * ```
 */

import type { Ref } from 'vue'
import { computed, ref } from 'vue'
import { usePermission } from '@/subPackages/JTLive/hooks/usePermission'
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment'
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store'
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'
import { usePlayerErrorHandler } from '@/subPackages/JTLive/modules/player/usePlayerErrorHandler'

interface UseLiveRoomUIOptions {
  courseStatus: Ref<CourseStatusEnum>
  isCourseEnded: Ref<boolean>
  businessMessage: Ref<string>
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  sendComment: (content: string) => Promise<void>
  handlePlayerPlay: () => void
  handlePlayerPause: () => void
  handlePlayerEnded: () => void
  handlePlayerTimeUpdate: (currentTime?: number) => void
  /** 错误处理配置（可选） */
  errorHandling?: {
    /** 推流开始重试期 */
    isStreamStartRetryPeriod: Ref<boolean>
    /** 推流结束确认期 */
    isInConfirmPeriod: Ref<boolean>
    /** 推流就绪等待期（可选） */
    isStreamReadyWaitPeriod?: Ref<boolean>
    /** 当前重试次数 */
    retryCount: Ref<number>
    /** 最大重试次数 */
    maxRetryCount: number
    /** 触发重试回调 */
    onShouldRetry?: (error: any) => void
    /** 错误去抖动器（可选，共享实例） */
    errorDebouncer?: any
    /** 致命错误追踪器（可选，共享实例） */
    fatalErrorTracker?: any
  }
}

export function useLiveRoomUI(options: UseLiveRoomUIOptions) {
  const {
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
    errorHandling,
  } = options

  const playerStore = usePlayerStore()
  const commentStore = useCommentStore()
  const { isLoggedIn, canSpeak, canInteract } = usePermission()
  const playerId = ref('live-player-main')
  /** 评论输入内容（双向绑定） */
  const commentInput = ref('')

  // ==================== 错误处理器初始化 ====================
  // 默认值：无重试期、无确认期、无重试次数
  const defaultIsStreamStartRetryPeriod = ref(false)
  const defaultIsInConfirmPeriod = ref(false)
  const defaultIsStreamReadyWaitPeriod = ref(false)
  const defaultRetryCount = ref(0)

  // 初始化错误处理器
  const errorHandler = usePlayerErrorHandler({
    isStreamStartRetryPeriod: errorHandling?.isStreamStartRetryPeriod ?? defaultIsStreamStartRetryPeriod,
    isInConfirmPeriod: errorHandling?.isInConfirmPeriod ?? defaultIsInConfirmPeriod,
    isStreamReadyWaitPeriod: errorHandling?.isStreamReadyWaitPeriod ?? defaultIsStreamReadyWaitPeriod,
    retryCount: errorHandling?.retryCount ?? defaultRetryCount,
    MAX_RETRY_COUNT: errorHandling?.maxRetryCount ?? 3,
    onShowError: (error, message, isMaxRetries) => {
      // 致命错误或达到最大重试次数：显示 Toast
      uni.showToast({
        title: message,
        icon: 'none',
      })
    },
    onShouldRetry: errorHandling?.onShouldRetry,
  })

  /** 回放地址（用于录播课程） */
  const playbackUrl = computed(() => playerStore.playbackUrl)

  /** 是否显示状态视图（结束/未开始/无权限等） */
  const showStatusView = computed(() => {
    return isCourseEnded.value || courseStatus.value !== CourseStatusEnum.success
  })

  /** 状态视图标题（根据课程状态生成） */
  const statusTitle = computed(() => {
    if (isCourseEnded.value) {
      return '直播已结束'
    }

    switch (courseStatus.value) {
      case CourseStatusEnum.FECountDown:
      case CourseStatusEnum.courseNotStreaming:
        return '直播暂未开始'
      case CourseStatusEnum.noAuth:
      case CourseStatusEnum.notMember:
      case CourseStatusEnum.notAvaiable:
      case CourseStatusEnum.notConfirm:
        return '当前无观看权限'
      case CourseStatusEnum.FEExpriration:
      case CourseStatusEnum.expriration:
      case CourseStatusEnum.linkFail:
        return '链接已失效'
      case CourseStatusEnum.block:
        return '访问受限'
      case CourseStatusEnum.kickoff:
        return '已被移出直播间'
      default:
        return businessMessage.value || '当前无法观看'
    }
  })

  /** 是否显示评论面板 */
  const showCommentPanel = computed(() => {
    return liveRoomConfigReactive.enableComment === 1
  })

  /** 是否显示更多入口（课程详情+分享） */
  const showMoreEntry = computed(() => {
    return liveRoomConfigReactive.displayCourseDetail === 1 || liveRoomConfigReactive.frontSupportShareTop === 1
  })

  const showShareEntry = computed(() => {
    return liveRoomConfigReactive.frontSupportShareTop === 1
  })

  const showDescEntry = computed(() => {
    return liveRoomConfigReactive.displayCourseDetail === 1
  })

  /** 评论输入最大长度（从房间配置读取） */
  const commentMaxLength = computed(() => {
    return Math.max(1, Number(liveRoomConfigReactive.commentMaxLength || 50))
  })

  /** 评论输入框占位提示（多层级判断） */
  const commentPlaceholder = computed(() => {
    if (isCourseEnded.value) {
      return '直播已结束'
    }

    if (courseStatus.value !== CourseStatusEnum.success) {
      return '当前不可评论'
    }

    if (!isLoggedIn.value) {
      return '请先登录后评论'
    }

    if (commentStore.isGlobalMuted) {
      return '当前全员禁言中'
    }

    if (liveCourseDetailReactive.isMute || commentStore.isSelfMuted) {
      return '当前已被禁言'
    }

    if (!canSpeak.value) {
      return '当前无发言权限'
    }

    return '说点什么...'
  })

  /** 评论输入框是否禁用 */
  const commentInputDisabled = computed(() => {
    if (!showCommentPanel.value) {
      return true
    }

    if (showStatusView.value) {
      return true
    }

    return commentStore.isGlobalMuted
      || !canInteract(liveCourseDetailReactive.isMute || commentStore.isSelfMuted)
  })

  /** 发送按钮是否禁用（禁用态或输入为空） */
  const sendDisabled = computed(() => {
    return commentInputDisabled.value || !commentInput.value.trim()
  })

  /** 更新评论输入内容（自动截断超长内容） */
  function updateCommentInput(value: string) {
    commentInput.value = value.slice(0, commentMaxLength.value)
  }

  /** 发送评论（校验长度和权限后调用 sendComment） */
  async function handleSendComment() {
    const content = commentInput.value.trim()
    if (!content || commentInputDisabled.value) {
      return
    }

    if (content.length > commentMaxLength.value) {
      uni.showToast({
        title: `评论不能超过${commentMaxLength.value}字`,
        icon: 'none',
      })
      return
    }

    try {
      await sendComment(content)
      commentInput.value = ''
    }
    catch (error) {
      console.error('[useLiveRoomUI] 发送评论失败:', error)
      uni.showToast({
        title: error instanceof Error ? error.message : '发送失败，请重试',
        icon: 'none',
      })
      throw error
    }
  }

  function handlePlay() {
    playerStore.updatePlayState(PlayerStatus.PLAYING)
    clearBufferTimeout()
    handlePlayerPlay()
  }

  function handlePause() {
    playerStore.updatePlayState(PlayerStatus.PAUSED)
    handlePlayerPause()
  }

  /** 缓冲超时定时器 ID（弱网环境下超过阈值后暂停计时，避免观看时长虚高） */
  let bufferTimeoutId: ReturnType<typeof setTimeout> | null = null

  /**
   * 播放器缓冲事件处理。
   *
   * @description
   * 更新 UI 状态为 LOADING，但不立即暂停计时器——
   * 短暂缓冲是正常行为，恢复后播放器会继续播放。
   * 若缓冲超过阈值（3秒），则暂停计时器防止观看时长虚高。
   * 播放恢复时由 handlePlay 清除超时定时器。
   */
  function handleWaiting() {
    playerStore.updatePlayState(PlayerStatus.LOADING)
    // 缓冲超过 3 秒后暂停计时，避免弱网环境下观看时长虚高
    if (!bufferTimeoutId) {
      bufferTimeoutId = setTimeout(() => {
        bufferTimeoutId = null
        handlePlayerPause()
      }, 3000)
    }
  }

  /** 清除缓冲超时定时器（播放恢复时调用） */
  function clearBufferTimeout() {
    if (bufferTimeoutId) {
      clearTimeout(bufferTimeoutId)
      bufferTimeoutId = null
    }
  }

  function handleEnded() {
    playerStore.updatePlayState(PlayerStatus.ENDED)
    handlePlayerEnded()
  }

  function handleTimeUpdate(event: any) {
    const currentTime = Number(event?.detail?.currentTime || event?.currentTime || 0)
    handlePlayerTimeUpdate(currentTime)
  }

  /**
   * 处理播放器错误
   * @param error 错误对象
   * @param options 可选配置
   * @returns 是否屏蔽了错误（true = IGNORE/SHIELD，不需要后续处理）
   */
  function handleError(error: any, options?: { silent?: boolean }): boolean {
    // ✅ 使用错误处理器分类错误
    const result = errorHandler.handleError(error)

    // IGNORE/SHIELD 策略：正常错误或屏蔽错误，不处理
    if (result.shouldSuppress) {
      console.debug('[useLiveRoomUI] 错误已屏蔽:', error.errMsg || error.message)
      return true // 返回 true 表示错误已屏蔽
    }

    // FATAL 策略或其他需要上报的错误
    console.error('[useLiveRoomUI] 播放器错误:', error)
    playerStore.setError({
      code: error?.code || 'UNKNOWN',
      errMsg: result.userMessage || error?.errMsg || error?.message || '播放失败',
      details: error,
    })

    // 如果有用户提示且未静默，显示 Toast
    if (result.userMessage && !options?.silent) {
      uni.showToast({
        title: result.userMessage,
        icon: 'none',
      })
    }

    return false // 返回 false 表示错误未屏蔽，需要后续处理
  }

  /**
   * 播放器状态变化事件处理
   * - 2007/2008: 开始播放
   * - 2006: 暂停
   * - 2003: 加载中
   * - 2004: 结束
   */
  function handleStateChange(event: any) {
    const code = event?.detail?.code

    switch (code) {
      case 2007:
        playerStore.updatePlayState(PlayerStatus.PLAYING)
        clearBufferTimeout()
        handlePlayerPlay()
        break
      case 2006:
        playerStore.updatePlayState(PlayerStatus.PAUSED)
        handlePlayerPause()
        break
      case 2003:
        playerStore.updatePlayState(PlayerStatus.LOADING)
        // 断流重连进入加载态时恢复计时器，避免倒计时冻结
        handlePlayerPlay()
        break
      case 2004:
        playerStore.updatePlayState(PlayerStatus.ENDED)
        handlePlayerEnded()
        break
      case 2008:
        playerStore.updatePlayState(PlayerStatus.PLAYING)
        clearBufferTimeout()
        handlePlayerPlay()
        break
    }
  }

  return {
    playerId,
    playbackUrl,
    commentInput,
    showStatusView,
    statusTitle,
    showCommentPanel,
    showMoreEntry,
    showShareEntry,
    showDescEntry,
    commentMaxLength,
    commentPlaceholder,
    commentDisabled: commentInputDisabled,
    sendDisabled,
    updateCommentInput,
    handleSendComment,
    handlePlay,
    handlePause,
    handleWaiting,
    handleEnded,
    handleTimeUpdate,
    handleError,
    handleStateChange,
  }
}
