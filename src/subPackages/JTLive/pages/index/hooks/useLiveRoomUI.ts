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
import { computed, onScopeDispose, ref, watch } from 'vue'
import { usePermission } from '@/subPackages/JTLive/hooks/usePermission'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment'
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store'
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'

interface UseLiveRoomUIOptions {
  courseStatus: Ref<CourseStatusEnum>
  isCourseEnded: Ref<boolean>
  businessMessage: Ref<string>
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  sendComment: (content: string) => Promise<void>
  handlePlayerPlay: () => Promise<void> | void
  handlePlayerPause: () => void
  handlePlayerEnded: () => void
  handlePlayerTimeUpdate: (currentTime?: number) => void
  /** 是否需要将普通 pause 事件下传到观看计时/奖励链路 */
  shouldPauseBusinessOnPlayerPause?: () => boolean
  /**
   * 是否允许将本次 timeupdate 继续下传到业务层。
   *
   * @description
   * 页面层会基于统一的”稳定正常播放”判断决定：
   * - 仅更新 UI / playerStore 状态
   * - 还是把 timeupdate 作为”业务恢复信号”继续传递给观看计时与奖励链路。
   */
  shouldHandlePlayerTimeUpdate?: (currentTime?: number) => boolean
  /**
   * 是否允许通过 timeupdate 纠正播放状态（非 PLAYING → PLAYING）。
   *
   * @description
   * 与 shouldHandlePlayerTimeUpdate 分离，避免过度耦合：
   * - 首播阶段：允许纠正状态（帮助 init 会话确认成功）
   * - 错误恢复窗口：需要严格门禁（防止残留 timeupdate 绕过 HealthMonitor）
   *
   * @returns true = 允许纠正状态；false = 阻止纠正
   */
  shouldCorrectStateByTimeUpdate?: (currentTime?: number) => boolean
  /** 倒计时归零回调（由 useLiveInit 提供） */
  onCountdownFinished?: () => Promise<void>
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
    shouldPauseBusinessOnPlayerPause,
    shouldHandlePlayerTimeUpdate,
    shouldCorrectStateByTimeUpdate,
  } = options

  const playerStore = usePlayerStore()
  const commentStore = useCommentStore()
  const { isLoggedIn, canSpeak, canInteract } = usePermission()
  const { getDateAfterCalibration } = useLocalTimeCalibration()
  const playerId = ref('live-player-main')
  /** 评论输入内容（双向绑定） */
  const commentInput = ref('')

  // ==================== 开播倒计时 ====================

  /** 倒计时文本（HH:MM:SS 或 X天 HH:MM:SS） */
  const countdownText = ref('')
  const countdownReachedStartBoundary = ref(false)
  /** 倒计时定时器 ID */
  let countdownTimerId: ReturnType<typeof globalTimerRegistry.setInterval> | null = null
  /** 未开始自动轮询定时器 ID */
  let notStartedPollingTimerId: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null

  /** 是否为"未开始"状态 */
  const isNotStarted = computed(() => {
    return courseStatus.value === CourseStatusEnum.FECountDown
      || courseStatus.value === CourseStatusEnum.courseNotStreaming
  })

  /** 是否显示倒计时（有有效的开播时间且在未来） */
  const showCountdown = computed(() => {
    if (!isNotStarted.value) return false
    if (countdownReachedStartBoundary.value) return false
    const startMs = toStartTimestamp()
    if (startMs <= 0) return false
    return startMs > getDateAfterCalibration().getTime()
  })

  function toStartTimestamp(): number {
    const raw = liveCourseDetailReactive.playStartTime
    if (!raw) return 0
    const ts = new Date(raw.replace(' ', 'T')).getTime()
    return Number.isNaN(ts) ? 0 : ts
  }

  /** 格式化剩余毫秒为可读文本 */
  function formatCountdown(remainingMs: number): string {
    if (remainingMs <= 0) return '00:00:00'
    const totalSec = Math.floor(remainingMs / 1000)
    const h = Math.floor(totalSec / 3600)
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    if (h >= 24) {
      const d = Math.floor(h / 24)
      return `${d}天 ${pad(h % 24)}:${pad(m)}:${pad(s)}`
    }
    return `${pad(h)}:${pad(m)}:${pad(s)}`
  }

  function startCountdownTimer() {
    stopCountdownTimer()
    const targetMs = toStartTimestamp()
    if (targetMs <= 0) return

    // 立即计算一次
    const diff = targetMs - getDateAfterCalibration().getTime()
    if (diff <= 0) {
      countdownReachedStartBoundary.value = true
      countdownText.value = ''
      void handleCountdownTrigger()
      return
    }
    countdownReachedStartBoundary.value = false
    countdownText.value = formatCountdown(diff)

    countdownTimerId = globalTimerRegistry.setInterval(
      TimerNamespace.ROOM,
      () => {
        const remaining = targetMs - getDateAfterCalibration().getTime()
        if (remaining <= 0) {
          countdownReachedStartBoundary.value = true
          countdownText.value = ''
          stopCountdownTimer()
          void handleCountdownTrigger()
          return
        }
        countdownText.value = formatCountdown(remaining)
      },
      1000,
      'LiveRoomUI.countdownTimer'
    )
  }

  function stopCountdownTimer() {
    if (countdownTimerId) {
      globalTimerRegistry.clearInterval(countdownTimerId)
      countdownTimerId = null
    }
  }

  /** 无倒计时目标时，每 30 秒轮询课程状态 */
  function startNotStartedPolling() {
    stopNotStartedPolling()
    notStartedPollingTimerId = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        notStartedPollingTimerId = null
        if (isNotStarted.value) {
          void handleCountdownTrigger()
        }
      },
      30_000,
      'LiveRoomUI.notStartedPolling'
    )
  }

  function stopNotStartedPolling() {
    if (notStartedPollingTimerId) {
      globalTimerRegistry.clearTimeout(notStartedPollingTimerId)
      notStartedPollingTimerId = null
    }
  }

  /**
   * 统一的倒计时/轮询触发入口。
   *
   * @description
   * 倒计时归零或轮询到期时调用 onCountdownFinished。
   * 若回调后状态仍为未开始（courseStatus 未变化），watcher 不会重新触发，
   * 此时需手动重启对应的定时器。
   */
  async function handleCountdownTrigger() {
    const prevStatus = courseStatus.value
    await options.onCountdownFinished?.()
    // 回调后状态未变 → 手动重启定时器
    if (courseStatus.value === prevStatus && isNotStarted.value) {
      if (showCountdown.value) {
        startCountdownTimer()
      } else {
        startNotStartedPolling()
      }
    }
  }

  // 监听 courseStatus 变化，自动启停倒计时
  watch(
    () => courseStatus.value,
    (status) => {
      const notStarted = status === CourseStatusEnum.FECountDown
        || status === CourseStatusEnum.courseNotStreaming

      if (notStarted) {
        if (showCountdown.value) {
          startCountdownTimer()
        } else {
          startNotStartedPolling()
        }
      } else {
        stopCountdownTimer()
        stopNotStartedPolling()
      }
    },
    { immediate: true }
  )

  watch(
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.playStartTime] as const,
    () => {
      countdownReachedStartBoundary.value = false
      restartTimers()
    },
  )

  onScopeDispose(() => {
    stopCountdownTimer()
    stopNotStartedPolling()
  })

  /**
   * 手动重启倒计时/轮询定时器。
   *
   * @description
   * 用于音频中断恢复、onShow 恢复等场景，
   * 当定时器可能被 OS 挂起或 GC 后需要强制重启时调用。
   * 内部会先 stop 再根据当前 courseStatus 决定启动哪个定时器。
   */
  function restartTimers() {
    stopCountdownTimer()
    stopNotStartedPolling()
    if (isNotStarted.value) {
      if (showCountdown.value) {
        startCountdownTimer()
      } else {
        startNotStartedPolling()
      }
    }
  }

  // ==================== 播放器错误 UI 状态 ====================
  /** 是否显示播放器错误覆盖层 */
  const showPlayerErrorOverlay = ref(false)
  /** 播放器错误提示文案 */
  const playerErrorMessage = ref('')

  /**
   * 根据课程状态生成播放器错误提示文案
   *
   * @description
   * - 直播未开始状态显示"直播未开始"
   * - 其他错误显示"直播正在调整中，请稍后"
   */
  function getPlayerErrorDisplayMessage(status: CourseStatusEnum): string {
    const isLive = liveCourseDetailReactive.playType === 1
    // 课程未开始（后端返回或前端判断）
    if (status === CourseStatusEnum.courseNotStreaming || status === CourseStatusEnum.FECountDown) {
      return isLive ? '直播未开始' : '课程未开始'
    }
    // 其他错误状态
    return isLive ? '直播正在调整中，请稍后' : '视频加载中，请稍后'
  }

  /**
   * 显示播放器错误 UI（由外部调用）
   *
   * @description
   * useLiveRoomPage 在检测到致命错误后调用此函数
   */
  function showPlayerError(message?: string) {
    showPlayerErrorOverlay.value = true
    playerErrorMessage.value = message || getPlayerErrorDisplayMessage(courseStatus.value)
  }

  /**
   * 隐藏播放器错误 UI（刷新按钮点击时调用）
   *
   * @description
   * 刷新按钮点击时，需要：
   * 1. 隐藏错误覆盖层
   * 2. 清空错误消息
   * 3. 清除播放器错误对象
   * 4. 重置播放状态为 IDLE（关键！否则播放器仍处于 ERROR 状态无法重新播放）
   *
   * @param skipPlayStateReset 快速路径场景：播放器仍活跃，不重置 playState
   */
  function hidePlayerError(skipPlayStateReset?: boolean) {
    showPlayerErrorOverlay.value = false
    playerErrorMessage.value = ''
    playerStore.setError(null)
    // ✅ 关键修复：重置播放状态为 IDLE，让播放器可以重新初始化
    // 但快速路径场景（播放器仍活跃）不应重置，避免打断正在进行的播放
    if (!skipPlayStateReset) {
      playerStore.updatePlayState(PlayerStatus.IDLE)
    }
  }

  /** 回放地址（用于录播课程） */
  const playbackUrl = computed(() => playerStore.playbackUrl)

  /** 是否显示状态视图（结束/未开始/无权限等） */
  const showStatusView = computed(() => {
    return isCourseEnded.value || courseStatus.value !== CourseStatusEnum.success
  })

  /** 状态视图标题（根据课程状态生成） */
  const statusTitle = computed(() => {
    const isLive = liveCourseDetailReactive.playType === 1

    if (isCourseEnded.value) {
      return isLive ? '直播已结束' : '课程已结束'
    }

    switch (courseStatus.value) {
      case CourseStatusEnum.FECountDown:
      case CourseStatusEnum.courseNotStreaming:
        return isLive ? '直播暂未开始' : '课程暂未开始'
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
    const isLive = liveCourseDetailReactive.playType === 1

    if (isCourseEnded.value) {
      return isLive ? '直播已结束' : '课程已结束'
    }

    if (isNotStarted.value) {
      return '课程尚未开始...'
    }

    if (courseStatus.value !== CourseStatusEnum.success) {
      return '当前不可评论'
    }

    if (!isLoggedIn.value) {
      return '请先登录后评论'
    }

    if (commentStore.isGlobalMuted || liveCourseDetailReactive.isAllMute) {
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

    return commentStore.isGlobalMuted || liveCourseDetailReactive.isAllMute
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
    playerStore.transitionTo(PlayerStatus.PLAYING, 'ui:play')
    // 注意：错误弹窗关闭已统一由 useLiveRoomPage.hideErrorOverlay() 管理，
    // 不在此处自行清除 showPlayerErrorOverlay，避免两个 ref 不同步。
    // init 上报不阻塞播放，显式忽略 Promise
    void handlePlayerPlay()
  }

  function handlePause() {
    // pause 代表当前没有新画面推进，观看计时与奖励倒计时需要暂停。
    // 恢复仍由 play/timeupdate 的稳定播放门控统一拉起。

    if (showPlayerErrorOverlay.value) {
      playerStore.transitionTo(PlayerStatus.PAUSED, 'ui:pause:error-overlay')
      handlePlayerPause()
      return
    }

    playerStore.transitionTo(PlayerStatus.PAUSED, 'ui:pause')
    if (shouldPauseBusinessOnPlayerPause?.() !== false) {
      handlePlayerPause()
    }
  }

  /**
   * 播放器缓冲事件处理。
   *
   * @description
   * 更新 UI 状态为 BUFFERING，但不暂停计时器——
   * 缓冲是正常行为，恢复后播放器会继续播放。
   * 计时器暂停只受播放器错误 UI 控制。
   * 播放恢复时由 handlePlay 触发。
   */
  function handleWaiting() {
    playerStore.transitionTo(PlayerStatus.BUFFERING, 'ui:waiting')
    // ✅ 计时器暂停只受播放器错误 UI 控制，缓冲是正常行为不应暂停计时
  }

  function handleEnded() {
    playerStore.transitionTo(PlayerStatus.ENDED, 'ui:ended')
    handlePlayerEnded()
  }

  function handleTimeUpdate(event: any) {
    const currentTime = Number(event?.detail?.currentTime || event?.currentTime || 0)
    const previousPlayState = playerStore.playState

    // timeupdate 是最强的”真实在播”信号之一：
    // - 尤其是 mp-weixin video + m3u8 直播恢复场景，组件可能已经开始持续派发 timeupdate，
    //   但 play/statechange(2007/2008) 事件仍然滞后，导致播放器状态长期卡在 LOADING。
    // - 这会进一步让上层恢复确认逻辑误判”尚未恢复”，最终把已经播起来的流继续重试到耗尽。
    //
    // ⚠️ 状态纠正分两层门禁：
    // 1. shouldCorrectStateByTimeUpdate：页面层区分场景
    //    - 首播阶段：放行（帮助 init 会话确认成功）
    //    - 错误恢复窗口：严格（防止残留 timeupdate 绕过 HealthMonitor）
    // 2. 业务层传递：shouldHandlePlayerTimeUpdate（稳定播放判定）

    const canCorrectState = shouldCorrectStateByTimeUpdate?.(currentTime) !== false
    // ENDED 状态纠正：移除硬排除，由页面层 shouldCorrectStateByTimeUpdate 统一决策。
    // 修复 iOS IM 回放切换后旧播放器误发 "ended" 导致 playState 卡死在 ENDED 的问题。
    // 页面层回调已正确区分：m3u8 ENDED = 断流（不允许纠正），mp4 ENDED = 误报（允许纠正）。
    if (
      canCorrectState
      && previousPlayState !== PlayerStatus.PLAYING
    ) {
      console.log('[useLiveRoomUI] timeupdate 纠正播放状态为 PLAYING', {
        previousPlayState,
        currentTime,
      })
      playerStore.transitionTo(PlayerStatus.PLAYING, 'ui:timeupdate-corrected')
    }

    // 业务层传递：由页面层决定是否继续驱动观看时长/奖励恢复
    if (shouldHandlePlayerTimeUpdate?.(currentTime) === false) {
      return
    }

    handlePlayerTimeUpdate(currentTime)
  }

  /**
   * 处理播放器错误（简化版）
   *
   * @description
   * 只负责更新 playerStore 错误状态，错误分类逻辑已移至 useLiveRoomPage。
   * useLiveRoomPage 调用此函数后，根据返回值决定后续处理。
   *
   * @param error - 错误对象
   * @returns 始终返回 false（错误未屏蔽，需要后续处理）
   *
   * @note
   * 错误分类由 useLiveRoomPage.handleError 执行：
   * - 使用 errorDebouncer 去抖
   * - 使用 fatalErrorTracker 追踪致命错误
   * - 使用 usePlayerErrorHandler 分类错误
   * - 根据分类结果调用 ui.showPlayerError() 或其他处理
   */
  function handleError(error: any): boolean {
    // 更新 playerStore 错误状态
    playerStore.setError({
      code: error?.code || 'UNKNOWN',
      errMsg: error?.errMsg || error?.message || '播放失败',
      details: error,
    })
    // 返回 false 表示错误未屏蔽，需要 useLiveRoomPage 后续处理
    return false
  }

  /**
   * 播放器状态变化事件处理（live-player statechange）
   *
   * 状态码定义（来源：微信 live-player 组件文档）：
   * - 2003: 拉流：视频首帧渲染事件
   * - 2004: 拉流：视频播放开始
   * - 2007: 拉流：视频播放Loading
   * - 2008: 拉流：视频解码器启动
   * - 2103: 拉流：网络连不上，自动重连事件
   * - 2104: 拉流：网络来包不稳
   * - 2105: 拉流：当前视频播放出现卡顿
   * - 2006: 暂停（文档未列出，保留兼容处理）
   */
  function handleStateChange(event: any) {
    const code = event?.detail?.code

    switch (code) {
      // 播放开始信号组：首帧渲染 / 播放开始 / 解码器启动
      case 2003:
      case 2004:
        playerStore.transitionTo(PlayerStatus.PLAYING, `ui:statechange:${code}`)
        // init 上报不阻塞播放，显式忽略 Promise
        void handlePlayerPlay()
        break
      case 2008:
        playerStore.transitionTo(PlayerStatus.PLAYING, 'ui:statechange:2008')
        // init 上报不阻塞播放，显式忽略 Promise
        void handlePlayerPlay()
        break
      // Loading / 卡顿 / 重连信号组
      case 2007:
      case 2103:
      case 2104:
      case 2105:
        playerStore.transitionTo(
          playerStore.playState === PlayerStatus.PLAYING || playerStore.playState === PlayerStatus.BUFFERING
            ? PlayerStatus.BUFFERING
            : PlayerStatus.LOADING,
          `ui:statechange:${code}`,
        )
        break
      // 暂停（文档未列出，保留兼容处理）
      case 2006:
        if (showPlayerErrorOverlay.value) {
          playerStore.transitionTo(PlayerStatus.PAUSED, 'ui:statechange:2006:error-overlay')
          handlePlayerPause()
          return
        }
        playerStore.transitionTo(PlayerStatus.PAUSED, 'ui:statechange:2006')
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
    // 播放器错误 UI 状态
    showPlayerErrorOverlay,
    playerErrorMessage,
    showPlayerError,
    hidePlayerError,
    // 开播倒计时
    countdownText,
    showCountdown,
    isNotStarted,
    // 定时器重启（音频中断恢复用）
    restartTimers,
  }
}
