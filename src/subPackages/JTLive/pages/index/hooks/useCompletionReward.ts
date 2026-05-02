/**
 * @module pages/index/hooks/useCompletionReward
 * @description 完播奖励 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间/录播完播奖励功能，包括积分奖励的计算、展示和领取。
 * 支持直播完播和录播完播两种场景，自动判断奖励条件并展示奖励弹窗。
 *
 * @features
 * - 完播门槛计算：直播按固定时间，录播按百分比
 * - 剩余时间计算：显示距离完播还需观看的时间
 * - 奖励领取：支持首次观看、每日完播、连续完播三种奖励类型
 * - 奖励状态展示：已奖励/待完播/领奖励等不同状态文案
 * - 进度同步：直播完播时自动同步观看进度再请求奖励
 *
 * @param options 配置选项
 * @param options.courseStatus - 课程状态
 * @param options.isMediaCompleted - 是否已完成观看（达到完播条件）
 * @param options.watchedSeconds - 已观看秒数
 * @param options.liveSystemVarReactive - 系统变量配置
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 *
 * @example
 * ```typescript
 * const {
 *   showRewardEntry,
 *   showRewardPopup,
 *   rewardData,
 *   openRewardPopup,
 * } = useCompletionReward({
 *   courseStatus,
 *   isMediaCompleted,
 *   watchedSeconds,
 *   liveSystemVarReactive,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 * })
 * ```
 */

import type { Ref } from 'vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { PointRuleTypeEnum, videoCompletion } from '@/services/api/S/points'
import { firstFinishRecordCourse } from '@/services/api/S/stream'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { formatRemainingDuration } from '@/subPackages/JTLive/core/utils'
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'

interface UseCompletionRewardOptions {
  allowRewardPresentation: Ref<boolean>
  ignoreHistoricalRewardProgress: Ref<boolean>
  courseStatus: Ref<CourseStatusEnum>
  isCourseEnded: Ref<boolean>
  isMediaCompleted: Ref<boolean>
  watchedSeconds: Ref<number>
  /** 引擎是否在有效计时中（非 TRACKING 时暂停倒计时） */
  isTracking: Ref<boolean>
  liveSystemVarReactive: JTLiveSystemVar
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  /** 上报观看进度函数（领取前先确保服务端有最新时长数据） */
  flushWatchProgress?: () => Promise<void>
}

interface LoadCompletionRewardResult {
  isTerminalState: boolean
  hasRewardValue: boolean
  errorMessage: string
}

const initRewardData = (): CompletionRewardData => ({
  firstTimeViewingPoint: 0,
  completionPoint: 0,
  continuousCompletionPoint: 0,
  continuousCompletionDay: 0,
})

function isTerminalRewardMessage(message: string) {
  const normalized = String(message || '').trim()
  if (!normalized) {
    return false
  }

  return [
    '已领取',
    '已经领取',
    '已到账',
    '已发放',
    '已获得',
    '无奖励',
    '没有奖励',
    '无需重复领取',
  ].some(keyword => normalized.includes(keyword))
}

export function useCompletionReward(options: UseCompletionRewardOptions) {
  const {
    allowRewardPresentation,
    ignoreHistoricalRewardProgress,
    courseStatus,
    isCourseEnded,
    isMediaCompleted,
    watchedSeconds,
    isTracking,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
  } = options
  const userStore = useUserStoreWithoutSetup()

  const showRewardPopup = ref(false)
  const isRewardLoading = ref(false)
  const rewardErrorMessage = ref('')
  const rewardData = ref<CompletionRewardData>(initRewardData())
  const hasLoadedReward = ref(false)
  // 红包弹窗已代为展示当前完播奖励时，不再重复亮起完播积分入口。
  const hasRewardPresentationHandled = ref(false)
  // 红包链路触发完播奖励同步时，加载阶段也要抑制入口闪现。
  const suppressRewardEntryDuringHandledLoad = ref(false)
  // 红包链路要求"代为处理完播奖励"时，若恰好撞上普通查询进行中，
  // 需要把这次 handled 意图暂存下来，等当前查询成功后再落到正式标记上。
  const pendingRewardPresentationHandled = ref(false)
  // 历史已完播页面初始化时，后台静默同步失败不应该额外亮起积分入口，
  // 否则会出现"当前没有任何奖励，但刷新后凭空冒出一个积分入口"的误导。
  const hasSilentHistoricalSyncFailed = ref(false)
  /**
   * 是否已经同步过一次真实奖励状态。
   *
   * @description
   * 静默查询不会把 hasLoadedReward 置为 true，
   * 但它依然能够告诉我们"当前有没有新的积分奖励"。
   * 单独维护该标记，可避免入口在"已确认无奖励"后继续显示。
   */
  const hasResolvedRewardStatus = ref(false)
  // silent 查询进行中标记：防止 silent 查询完成前 showRewardEntry 短暂闪现
  const isSilentQuerying = ref(false)
  let hasReportedFirstFinish = false
  // 请求版本号：用于丢弃课程/视频切换后的旧响应，避免旧奖励状态回写到新页面
  let rewardLoadVersion = 0
  // 会话完播守卫：仅当本会话内 effectiveMediaCompleted 从 false 变为 true 时标记
  // 页面加载时已完播的情况仅静默查询领取状态，不弹窗
  let hasCompletedInCurrentSession = false

  // ✅ 独立倒计时定时器（不依赖 watchedSeconds 的事件驱动更新）
  const {
    countdownRemainingSeconds: completionCountdownSeconds,
    startCountdownToTarget: startCompletionCountdown,
    stopCountdown: stopCompletionCountdown,
  } = useRegisteredCountdown({
    namespace: TimerNamespace.ROOM,
    label: 'CompletionReward',
  })

  const isRewardEnabled = computed(() => {
    if (!liveSystemVarReactive.isOpenMall) return false
    if (liveRoomConfigReactive.roleType !== RoleTypeEnum.Member) return false
    if (!liveCourseDetailReactive.id) return false
    if (isCourseEnded.value) return false
    // 对齐 useLiveRedPacket：groupMgrId 必须匹配
    const userInfo = userStore.userInfo as Record<string, any> | null
    if (
      userInfo?.groupMgrId
      && liveCourseDetailReactive.groupMgrId
      && String(userInfo.groupMgrId) !== String(liveCourseDetailReactive.groupMgrId)
    ) {
      return false
    }
    return true
  })

  const completionThreshold = computed(() => {
    if (!liveCourseDetailReactive.id) {
      return 0
    }

    if (liveCourseDetailReactive.playType === 1) {
      return Math.max(0, Number(liveCourseDetailReactive.completionTime || 0))
    }

    return Math.max(0, Math.ceil(liveCourseDetailReactive.duration * (liveRoomConfigReactive.periodPercent / 100)))
  })

  const currentWatchSeconds = computed(() => {
    if (ignoreHistoricalRewardProgress.value) {
      // 真直播场景：watchedSeconds（rewardWatchSeconds）是本会话增量（从 0 起），
      // 需要加上课程详情中的历史观看时长（watchSec）得到总观看时长。
      // 刷新后 watchSec 已有历史值，rewardWatchSeconds 从 0 重计，
      // 两者相加才能正确反映用户实际观看进度，避免倒计时归零后重置为完整阈值。
      return Math.max(0, Number(liveCourseDetailReactive.watchSec || 0) + Number(watchedSeconds.value || 0))
    }

    return Math.max(
      0,
      Number(watchedSeconds.value || 0),
      Number(liveCourseDetailReactive.watchSec || 0),
    )
  })

  const effectiveMediaCompleted = computed(() => {
    if (ignoreHistoricalRewardProgress.value) {
      return completionThreshold.value > 0
        && currentWatchSeconds.value >= completionThreshold.value
    }

    return isMediaCompleted.value
  })

  // 逻辑计算值：用于判断完播条件和定时器启动
  const remainingCompletionSeconds = computed(() => {
    return Math.max(0, completionThreshold.value - currentWatchSeconds.value)
  })

  // 暂停时保存的剩余秒数，恢复时优先使用，避免倒计时从更早时间重启
  let resumeRemainingSeconds = 0

  // 奖励数据是否有值（已领取）：需在 refreshCompletionCountdown 之前声明
  const hasRewardValue = computed(() => {
    const current = rewardData.value
    return Number(current.firstTimeViewingPoint || 0) > 0
      || Number(current.completionPoint || 0) > 0
      || Number(current.continuousCompletionPoint || 0) > 0
  })

  // 独立倒计时策略：只在阈值/状态变化时启动一次倒计时
  // 使用目标时间戳模式，让倒计时独立运行，不依赖 watchedSeconds 实时更新
  function refreshCompletionCountdown() {
    // 先停止上一个倒计时，避免并发
    stopCompletionCountdown()

    // 未进入有效计时状态时，不启动倒计时
    // 等播放成功后 isTracking 变 true 时，isTracking watcher 会自动触发重启
    if (!isTracking.value) {
      console.warn('[CompletionReward] refreshCompletionCountdown: isTracking=false，跳过启动', {
        resumeRemainingSeconds,
        completionThreshold: completionThreshold.value,
        remainingCompletionSeconds: remainingCompletionSeconds.value
      });
      completionCountdownSeconds.value = 0
      resumeRemainingSeconds = 0
      return
    }

    if (effectiveMediaCompleted.value || completionThreshold.value <= 0 || hasRewardValue.value) {
      console.warn('[CompletionReward] refreshCompletionCountdown: 条件不满足，跳过启动', {
        effectiveMediaCompleted: effectiveMediaCompleted.value,
        completionThreshold: completionThreshold.value,
        hasRewardValue: hasRewardValue.value
      });
      completionCountdownSeconds.value = 0
      resumeRemainingSeconds = 0
      return
    }

    // 优先使用暂停时保存的值（页面恢复场景），否则从逻辑值重算
    const remaining = resumeRemainingSeconds > 0
      ? resumeRemainingSeconds
      : remainingCompletionSeconds.value
    resumeRemainingSeconds = 0

    if (remaining <= 0) {
      console.warn('[CompletionReward] refreshCompletionCountdown: remaining<=0，跳过启动', {
        resumeRemainingSeconds,
        remainingCompletionSeconds: remainingCompletionSeconds.value,
        currentWatchSeconds: currentWatchSeconds.value,
        completionThreshold: completionThreshold.value
      });
      completionCountdownSeconds.value = 0
      return
    }

    console.log('[CompletionReward] refreshCompletionCountdown: 启动倒计时', {
      remaining,
      targetTimestamp: new Date(Date.now() + remaining * 1000).toISOString()
    });

    // 计算目标解锁时间点
    const targetTimestamp = Date.now() + remaining * 1000
    startCompletionCountdown({
      targetTimestamp,
      onTick: (seconds) => {
        completionCountdownSeconds.value = seconds
      },
      onFinished: () => {
        completionCountdownSeconds.value = 0
        // 倒计时归零时直接触发奖励加载（跳过 isMediaCompleted 检查）
        // 原因：墙钟倒计时比 watchedSeconds 先到，此时 isMediaCompleted 可能为 false
        if (isRewardEnabled.value) {
          void loadCompletionReward({ fromCountdownFinish: true })
        }
      },
    })
  }

  // ✅ 监听引擎计时状态：非 TRACKING 时暂停倒计时，恢复时重启
  // 确保播放器暂停/错误等场景下完播倒计时与观看时间同步
  watch(
    () => isTracking.value,
    (tracking) => {
      if (!tracking) {
        // 引擎暂停 → 暂停完播倒计时（保留显示值）
        pauseCountdown()
      } else {
        // 引擎恢复 → 基于保存的剩余秒数重启倒计时
        refreshCompletionCountdown()
      }
    },
  )

  // 监听阈值/完播状态/奖励数据变化，重启倒计时
  // ✅ 加 isTracking 前置守卫：暂停态下阻止 refreshCompletionCountdown 重启倒计时，
  // 消除 tick 仍在运行时 effectiveMediaCompleted 翻转导致倒计时被意外重启的竞态。
  watch(
    () => [completionThreshold.value, effectiveMediaCompleted.value, hasRewardValue.value] as const,
    () => {
      if (!isTracking.value) return
      refreshCompletionCountdown()
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    stopCompletionCountdown()
  })

  const rewardEntryLabel = computed(() => {
    if (hasRewardValue.value) {
      return '已奖励'
    }

    if (effectiveMediaCompleted.value) {
      return '领奖励'
    }

    return '待完播'
  })

  const showRewardEntry = computed(() => {
    if (!allowRewardPresentation.value) {
      return false
    }

    // 完播红包链路已代为展示当前完播奖励时，完播积分入口需整体抑制，
    // 不能再依赖 effectiveMediaCompleted 的时序结果，否则会在状态尚未追平时误亮入口。
    if (hasRewardPresentationHandled.value || suppressRewardEntryDuringHandledLoad.value) {
      return false
    }
    // silent 查询进行中时抑制入口展示，防止刷新后已领取奖励的入口短暂闪现
    if (isSilentQuerying.value) {
      return false
    }
    // 有观看进度才显示入口。
    // 这里统一消费"本地 watchedSeconds + 课程详情恢复的 watchSec"，避免
    // 首次进入回放时本地进度尚未回灌、但服务端已恢复历史进度时入口短暂不显示。
    if (currentWatchSeconds.value <= 0) {
      return false
    }

    if (!isBusinessDataAllowed(courseStatus)) {
      return false
    }

    if (!isRewardEnabled.value) {
      return false
    }

    // 已领取积分奖励后隐藏入口（奖励值 > 0 表示已领取）
    if (hasRewardValue.value && !effectiveMediaCompleted.value) {
      return false
    }

    // 已完播后，只有"奖励加载中"或"加载失败可重试"才保留入口；
    // 已领取（奖励值 > 0）或接口返回 0 积分时隐藏入口。
    if (effectiveMediaCompleted.value) {
      if (hasRewardValue.value) {
        return false
      }

      if (isRewardLoading.value) {
        return true
      }

      // 静默/正式查询已经确认"当前没有新的积分奖励"时，
      // 直接隐藏入口，避免用户点开后才看到空态提示。
      if (hasResolvedRewardStatus.value && !rewardErrorMessage.value) {
        return false
      }

      // 历史已完播刷新场景下，如果只是后台静默同步失败，先隐藏入口。
      // 否则用户会在"当前并无奖励"的情况下看到一个伪积分入口。
      if (hasSilentHistoricalSyncFailed.value && !hasCompletedInCurrentSession) {
        return false
      }

      if (!hasLoadedReward.value) {
        return true
      }

      return !!rewardErrorMessage.value
    }

    // 未完播时保留"待解锁"入口，用于展示完播进度和奖励预期。
    return completionThreshold.value > 0
  })

  const rewardStatusTitle = computed(() => {
    if (rewardErrorMessage.value) {
      return '奖励同步失败'
    }

    if (!effectiveMediaCompleted.value) {
      return '尚未达到完播条件'
    }

    if (hasRewardValue.value) {
      return '完播奖励已到账'
    }

    return '已完成观看'
  })

  const rewardStatusText = computed(() => {
    if (rewardErrorMessage.value) {
      return rewardErrorMessage.value
    }

    if (!effectiveMediaCompleted.value) {
      // ✅ 使用独立定时器更新的显示值，实现流畅的每秒倒计时
      const displaySeconds = completionCountdownSeconds.value > 0
        ? completionCountdownSeconds.value
        : remainingCompletionSeconds.value
      return displaySeconds > 0
        ? `再观看 ${formatRemainingDuration(displaySeconds)}即可解锁完播奖励`
        : '继续观看即可解锁完播奖励'
    }

    if (hasRewardValue.value) {
      const messages: string[] = []
      if (Number(rewardData.value.completionPoint || 0) > 0) {
        messages.push(`今日完播 +${rewardData.value.completionPoint} 积分`)
      }
      if (Number(rewardData.value.continuousCompletionPoint || 0) > 0) {
        messages.push(`连续完播 +${rewardData.value.continuousCompletionPoint} 积分`)
      }
      if (Number(rewardData.value.firstTimeViewingPoint || 0) > 0) {
        messages.push(`首次观看 +${rewardData.value.firstTimeViewingPoint} 积分`)
      }
      return messages.join('，')
    }

    return '当前已达到完播条件，暂未获取到新的积分奖励'
  })

  /**
   * 暂停完播奖励倒计时（页面暂离时调用）
   *
   * @description
   * 停止倒计时定时器，保留当前显示值，避免 UI 闪烁。
   * 恢复时通过 refreshCompletionCountdown() 重建目标时间戳。
   */
  function pauseCountdown() {
    // 保存当前剩余秒数，恢复时从此值继续，避免倒计时从逻辑值重启
    resumeRemainingSeconds = completionCountdownSeconds.value
    stopCompletionCountdown(false)
  }

  function logRewardEntryDebugState(tag: string, extra: Record<string, unknown> = {}) {
    console.log('[useCompletionReward][debug]', tag, {
      courseId: liveCourseDetailReactive.id,
      videoEntityId: liveCourseDetailReactive.videoEntityId,
      showRewardEntry: showRewardEntry.value,
      allowRewardPresentation: allowRewardPresentation.value,
      effectiveMediaCompleted: effectiveMediaCompleted.value,
      currentWatchSeconds: currentWatchSeconds.value,
      completionThreshold: completionThreshold.value,
      hasRewardPresentationHandled: hasRewardPresentationHandled.value,
      suppressRewardEntryDuringHandledLoad: suppressRewardEntryDuringHandledLoad.value,
      pendingRewardPresentationHandled: pendingRewardPresentationHandled.value,
      hasRewardValue: hasRewardValue.value,
      hasLoadedReward: hasLoadedReward.value,
      hasResolvedRewardStatus: hasResolvedRewardStatus.value,
      isRewardLoading: isRewardLoading.value,
      rewardErrorMessage: rewardErrorMessage.value,
      rewardData: {
        firstTimeViewingPoint: Number(rewardData.value.firstTimeViewingPoint || 0),
        completionPoint: Number(rewardData.value.completionPoint || 0),
        continuousCompletionPoint: Number(rewardData.value.continuousCompletionPoint || 0),
        continuousCompletionDay: Number(rewardData.value.continuousCompletionDay || 0),
      },
      ...extra,
    })
  }

  function resetState(reason = 'unknown') {
    logRewardEntryDebugState('resetState:before', { reason })
    showRewardPopup.value = false
    isRewardLoading.value = false
    rewardErrorMessage.value = ''
    rewardData.value = initRewardData()
    hasRewardPresentationHandled.value = false
    suppressRewardEntryDuringHandledLoad.value = false
    pendingRewardPresentationHandled.value = false
    hasSilentHistoricalSyncFailed.value = false
    // 重置时清掉恢复秒数，避免入口关闭后再次开启仍沿用旧倒计时进度
    resumeRemainingSeconds = 0
    hasLoadedReward.value = false
    hasResolvedRewardStatus.value = false
    isSilentQuerying.value = false
    hasReportedFirstFinish = false
    stopCompletionCountdown()
    completionCountdownSeconds.value = 0
    hasCompletedInCurrentSession = false
    logRewardEntryDebugState('resetState:after', { reason })
  }

  /**
   * 判断本次恢复是否属于页面级恢复场景。
   *
   * @description
   * 仅在页面显隐/音频中断/网络恢复这类场景补状态同步，
   * 避免把普通倒计时刷新放大成额外的奖励查询。
   */
  function shouldSyncRewardStatusOnResume(reason?: string): boolean {
    const normalizedReason = String(reason || '').toLowerCase()
    return normalizedReason.includes('page-show')
      || normalizedReason.includes('audio-end')
      || normalizedReason.includes('network-up')
  }

  async function reportFirstFinishIfNeeded() {
    if (hasReportedFirstFinish) {
      return
    }

    if (!isMediaCompleted.value || liveCourseDetailReactive.playType !== 0) {
      return
    }

    const firstFinishStatus = liveCourseDetailReactive.courseFirstFinishStatus
    if (firstFinishStatus === true || firstFinishStatus === 'true') {
      hasReportedFirstFinish = true
      return
    }

    if (!liveCourseDetailReactive.id) {
      return
    }

    try {
      // 录播首次完播标记：用于后续时间线与业务开关判定，避免重复触发。
      await firstFinishRecordCourse(liveCourseDetailReactive.id)
      hasReportedFirstFinish = true
      liveCourseDetailReactive.courseFirstFinishStatus = true
    }
    catch (error) {
      console.warn('[useCompletionReward] 首次完播标记上报失败:', error)
    }
  }

  /**
   * 加载完播积分奖励。
   *
   * @param options.presentationHandled
   * 当本次查询是由"完播红包链路代为兜底触发"时传入 true。
   * 此时需要在加载中和加载完成后都抑制独立积分入口，
   * 避免出现"红包已经处理完，但积分入口又单独亮起"的重复展示。
   */
  async function loadCompletionReward(options: { force?: boolean, fromCountdownFinish?: boolean, silent?: boolean, presentationHandled?: boolean } = {}): Promise<LoadCompletionRewardResult> {
    // ✅ presentationHandled 标记必须尽早设置，即使后续条件检查（如 videoEntityId 为空）
    // 导致提前返回，也要确保积分入口被正确抑制。否则红包链路代为领取完播积分后，
    // 积分入口仍可能因 hasRewardPresentationHandled 未设置而误显。
    if (options.presentationHandled) {
      pendingRewardPresentationHandled.value = true
      suppressRewardEntryDuringHandledLoad.value = true
    }

    if (!options.silent) {
      hasSilentHistoricalSyncFailed.value = false
    } else {
      // silent 查询进行中，抑制 showRewardEntry 闪现
      isSilentQuerying.value = true
    }

    if (!allowRewardPresentation.value) {
      console.log('[useCompletionReward] 奖励展示未开放，跳过完播奖励加载')
      // ✅ presentationHandled 已注册但无法执行加载，直接标记为已处理，
      // 避免积分入口在红包链路代为处理后误显
      if (pendingRewardPresentationHandled.value) {
        hasRewardPresentationHandled.value = true
        pendingRewardPresentationHandled.value = false
        suppressRewardEntryDuringHandledLoad.value = false
      }
      isSilentQuerying.value = false
      return {
        isTerminalState: false,
        hasRewardValue: false,
        errorMessage: '',
      }
    }

    if (!isRewardEnabled.value || !liveCourseDetailReactive.videoEntityId) {
      if (pendingRewardPresentationHandled.value) {
        hasRewardPresentationHandled.value = true
        pendingRewardPresentationHandled.value = false
        suppressRewardEntryDuringHandledLoad.value = false
      }
      isSilentQuerying.value = false
      return {
        isTerminalState: false,
        hasRewardValue: false,
        errorMessage: '',
      }
    }

    // silent 模式允许绕过 effectiveMediaCompleted 检查，
    // 用于页面重入时查询历史领取状态（真直播基线扣减后 effectiveMediaCompleted 可能为 false）
    if (!options.silent && !options.fromCountdownFinish && !effectiveMediaCompleted.value) {
      if (pendingRewardPresentationHandled.value) {
        hasRewardPresentationHandled.value = true
        pendingRewardPresentationHandled.value = false
        suppressRewardEntryDuringHandledLoad.value = false
      }
      return {
        isTerminalState: false,
        hasRewardValue: false,
        errorMessage: '',
      }
    }

    if (!isBusinessDataAllowed(courseStatus)) {
      if (pendingRewardPresentationHandled.value) {
        hasRewardPresentationHandled.value = true
        pendingRewardPresentationHandled.value = false
        suppressRewardEntryDuringHandledLoad.value = false
      }
      isSilentQuerying.value = false
      return {
        isTerminalState: false,
        hasRewardValue: false,
        errorMessage: '',
      }
    }

    // 防止重复请求：已在加载中或已加载完成（非强制刷新时）
    if (isRewardLoading.value) {
      logRewardEntryDebugState('loadCompletionReward:return:isRewardLoading', { options })
      isSilentQuerying.value = false
      return {
        isTerminalState: false,
        hasRewardValue: hasRewardValue.value,
        errorMessage: rewardErrorMessage.value,
      }
    }

    if (hasLoadedReward.value && !options.force) {
      if (pendingRewardPresentationHandled.value && !rewardErrorMessage.value) {
        hasRewardPresentationHandled.value = true
        pendingRewardPresentationHandled.value = false
      }
      suppressRewardEntryDuringHandledLoad.value = pendingRewardPresentationHandled.value
      isSilentQuerying.value = false
      logRewardEntryDebugState('loadCompletionReward:return:hasLoadedReward', { options })
      return {
        isTerminalState: hasResolvedRewardStatus.value && !rewardErrorMessage.value,
        hasRewardValue: hasRewardValue.value,
        errorMessage: rewardErrorMessage.value,
      }
    }

    isRewardLoading.value = true
    rewardErrorMessage.value = ''
    logRewardEntryDebugState('loadCompletionReward:markSuppressDuringHandledLoad', { options })
    // 固化本次请求上下文，异步返回时再校验，避免旧请求污染新课/新视频状态
    const requestVersion = ++rewardLoadVersion
    const requestCourseId = String(liveCourseDetailReactive.id || '')
    const requestVideoId = String(liveCourseDetailReactive.videoEntityId || '')

    try {
      // 领取前先上报观看进度，等待服务端处理后领取
      // silent 模式仅查询历史领取状态，无需上报进度
      if (flushWatchProgress && !options.silent) {
        try {
          await flushWatchProgress()
          // 等待服务端处理上报数据
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
        catch (error) {
          console.warn('[useCompletionReward] 观看进度上报失败，降级继续:', error)
        }
      }

      const resp = await videoCompletion({
        courseId: liveCourseDetailReactive.id,
        videoId: liveCourseDetailReactive.videoEntityId,
        type: PointRuleTypeEnum.EVERYDAY_COMPLETION,
      })

      // 课程切换、视频切换、总开关关闭后，旧请求结果直接丢弃
      if (
        !isRewardEnabled.value
        || requestCourseId !== String(liveCourseDetailReactive.id || '')
        || requestVideoId !== String(liveCourseDetailReactive.videoEntityId || '')
      ) {
        return {
          isTerminalState: false,
          hasRewardValue: false,
          errorMessage: '',
        }
      }

      if (typeof resp === 'string') {
        const isTerminalMessage = isTerminalRewardMessage(resp)

        // 静默模式 + 非本会话完播 + 非终态消息：属于历史页面刷新后服务端返回异常文案，
        // 不应亮起积分入口，静默标记失败即可
        if (options.silent && !hasCompletedInCurrentSession && !isTerminalMessage) {
          hasSilentHistoricalSyncFailed.value = true
          rewardErrorMessage.value = ''
          hasResolvedRewardStatus.value = false
          return {
            isTerminalState: false,
            hasRewardValue: false,
            errorMessage: '',
          }
        }

        // 终态消息（已领取/无奖励等）：确认奖励状态已终结，隐藏入口
        rewardErrorMessage.value = isTerminalMessage ? '' : resp
        hasResolvedRewardStatus.value = isTerminalMessage
        if (!options.silent && isTerminalMessage) {
          hasLoadedReward.value = true
        }
        logRewardEntryDebugState('loadCompletionReward:stringResp', {
          options,
          resp,
          isTerminalMessage,
        })
        return {
          isTerminalState: isTerminalMessage,
          hasRewardValue: false,
          errorMessage: rewardErrorMessage.value,
        }
      }

      rewardData.value = {
        firstTimeViewingPoint: Number(resp.firstTimeViewingPoint || 0),
        completionPoint: Number(resp.completionPoint || 0),
        continuousCompletionPoint: Number(resp.continuousCompletionPoint || 0),
        continuousCompletionDay: Number(resp.continuousCompletionDay || 0),
      }
      if (options.presentationHandled || pendingRewardPresentationHandled.value) {
        hasRewardPresentationHandled.value = true
        pendingRewardPresentationHandled.value = false
        logRewardEntryDebugState('loadCompletionReward:markHandled', { options })
      }
      hasSilentHistoricalSyncFailed.value = false
      // 只要接口成功返回，不论是静默同步还是正式领取，
      // 都说明"当前有没有新的积分奖励"已经被确认过。
      hasResolvedRewardStatus.value = true
      // silent 模式仅查询历史状态填充数据，不标记为已加载
      // 避免阻断后续倒计时归零或用户主动触发时的正常领取流程
      if (!options.silent) {
        hasLoadedReward.value = true
      }

      // silent 模式：页面加载时已完播的场景，仅静默查询领取状态填充数据，不弹窗
      // 弹窗应仅由本会话内的实时完播触发
      if (options.silent && !hasCompletedInCurrentSession) {
        return {
          isTerminalState: true,
          hasRewardValue: hasRewardValue.value,
          errorMessage: '',
        }
      }

      logRewardEntryDebugState('loadCompletionReward:success', {
        options,
        responseReward: {
          firstTimeViewingPoint: Number(resp.firstTimeViewingPoint || 0),
          completionPoint: Number(resp.completionPoint || 0),
          continuousCompletionPoint: Number(resp.continuousCompletionPoint || 0),
          continuousCompletionDay: Number(resp.continuousCompletionDay || 0),
        },
      })

      return {
        isTerminalState: true,
        hasRewardValue: hasRewardValue.value,
        errorMessage: '',
      }
    }
    catch (error) {
      // 错误态同样只处理当前上下文，避免旧请求把新状态误置为失败
      if (
        !isRewardEnabled.value
        || requestCourseId !== String(liveCourseDetailReactive.id || '')
        || requestVideoId !== String(liveCourseDetailReactive.videoEntityId || '')
      ) {
        return {
          isTerminalState: false,
          hasRewardValue: false,
          errorMessage: '',
        }
      }

      // 静默模式 + 非本会话完播：同步失败不应亮起积分入口
      if (options.silent && !hasCompletedInCurrentSession) {
        hasSilentHistoricalSyncFailed.value = true
        rewardErrorMessage.value = ''
        hasResolvedRewardStatus.value = false
        pendingRewardPresentationHandled.value = false
        return {
          isTerminalState: false,
          hasRewardValue: false,
          errorMessage: '',
        }
      }

      rewardErrorMessage.value = error instanceof Error ? error.message : '奖励同步失败，请稍后重试'
      pendingRewardPresentationHandled.value = false
      // 正式请求异常仍保留当前会话内的重试入口，因此不把状态标记为"已确认"
      hasResolvedRewardStatus.value = false
      logRewardEntryDebugState('loadCompletionReward:error', {
        options,
        error: rewardErrorMessage.value,
      })
      return {
        isTerminalState: false,
        hasRewardValue: false,
        errorMessage: rewardErrorMessage.value,
      }
    }
    finally {
      // 仅允许最后一次请求关闭 loading，避免旧请求提前结束导致界面状态闪动
      if (requestVersion === rewardLoadVersion) {
        isRewardLoading.value = false
        isSilentQuerying.value = false
        suppressRewardEntryDuringHandledLoad.value = pendingRewardPresentationHandled.value
        logRewardEntryDebugState('loadCompletionReward:finally', { options })
      }
    }
  }

  function openRewardPopup() {
    if (!allowRewardPresentation.value) {
      console.log('[useCompletionReward] 奖励展示未开放，忽略完播奖励弹窗')
      return
    }

    if (!showRewardEntry.value) {
      return
    }

    showRewardPopup.value = true
    if (effectiveMediaCompleted.value) {
      void loadCompletionReward()
    }
  }

  function closeRewardPopup() {
    showRewardPopup.value = false
  }

  function setRewardPopupVisible(value: boolean) {
    if (!value) {
      closeRewardPopup()
      return
    }

    openRewardPopup()
  }

  watch(
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.videoEntityId],
    () => {
      resetState('course-or-video-changed')
      // ✅ 重置后重新启动倒计时（修复倒计时卡在初始值的问题）
      // resetState() 会 stopCompletionCountdown()，但课程切换后 completionThreshold 可能不变（值相同），
      // 导致倒计时 watcher 不再触发。这里显式重启确保倒计时正确运行。
      refreshCompletionCountdown()
      // 初始化时，始终请求接口判断历史领取状态
      // 真直播重入场景：基线扣减后 currentWatchSeconds=0，effectiveMediaCompleted=false，
      // 但奖励可能已被领取。silent 模式会在 loadCompletionReward 内部绕过 effectiveMediaCompleted 检查
      if (
        allowRewardPresentation.value
        && isRewardEnabled.value
        && liveCourseDetailReactive.videoEntityId
        && courseStatus.value === CourseStatusEnum.success
      ) {
        void loadCompletionReward({ silent: true })
      }
    },
  )

  watch(
    () => effectiveMediaCompleted.value,
    (completed) => {
      // 当前会话内从未完播进入完播时触发积分领取
      if (completed && allowRewardPresentation.value) {
        hasCompletedInCurrentSession = true
        void reportFirstFinishIfNeeded()
        void loadCompletionReward()
      }
    },
  )

  watch(
    () => allowRewardPresentation.value,
    (allowed) => {
      if (!allowed) {
        closeRewardPopup()
        return
      }

      // 真直播重入：allowRewardPresentation 延迟开放，课程 ID watcher 触发时它尚为 false，
      // 此处补充静默查询历史领取状态，防止已领取奖励的倒计时重新启动
      if (!hasLoadedReward.value && isRewardEnabled.value && liveCourseDetailReactive.videoEntityId) {
        void loadCompletionReward({ silent: true })
      }

      if (!effectiveMediaCompleted.value || !isRewardEnabled.value) {
        return
      }

      void reportFirstFinishIfNeeded()
      void loadCompletionReward()
    },
  )

  watch(
    () => isRewardEnabled.value,
    (enabled) => {
      if (!enabled) {
        // 开关关闭后立即回收奖励入口/弹窗/倒计时，避免展示上一轮已解析出的奖励状态
        resetState('reward-disabled')
      }
    },
    { immediate: true },
  )

  watch(
    () => showRewardEntry.value,
    (value, previousValue) => {
      logRewardEntryDebugState('showRewardEntry:changed', {
        previousValue,
        value,
      })
    },
    { immediate: true },
  )

  watch(
    () => [
      hasRewardPresentationHandled.value,
      suppressRewardEntryDuringHandledLoad.value,
      effectiveMediaCompleted.value,
      hasLoadedReward.value,
      hasResolvedRewardStatus.value,
      isRewardLoading.value,
    ] as const,
    (current, previous) => {
      logRewardEntryDebugState('rewardEntryDependencies:changed', {
        previous,
        current,
      })
    },
  )

  // ============================================
  // 统一领域动作接口（与 useLiveRedPacket 保持一致）
  // ============================================

  /**
   * 统一暂停奖励活动（领域动作别名）
   *
   * @description
   * 与 useLiveRedPacket 保持接口一致性，
   * 让 features 层只需调用 pauseActivity 而无需感知内部实现细节。
   */
  function pauseActivity(): void {
    pauseCountdown()
  }

  /**
   * 统一恢复奖励活动（领域动作别名）
   *
   * @description
   * 完播奖励恢复策略统一：刷新倒计时显示与完播状态。
   *
   * @param _reason 恢复原因（完播奖励不区分场景，统一处理）
   */
  function resumeActivity(_reason?: string): void {
    refreshCompletionCountdown()

    // iOS 隐藏页恢复后，完播积分入口可能仍停留在恢复前的未知状态。
    // 若当前已达到完播条件、但正式奖励结果尚未确认，则补一次静默同步，
    // 及时回收"实际上没有新积分奖励"的入口。
    if (
      shouldSyncRewardStatusOnResume(_reason)
      && effectiveMediaCompleted.value
      && !hasLoadedReward.value
      && !isRewardLoading.value
    ) {
      void loadCompletionReward({ force: true, silent: true })
    }
  }

  return {
    showRewardEntry,
    showRewardPopup,
    isRewardLoading,
    rewardErrorMessage,
    rewardData,
    hasLoadedReward,
    completionThreshold,
    remainingCompletionSeconds,
    rewardEntryLabel,
    rewardStatusTitle,
    rewardStatusText,
    openRewardPopup,
    closeRewardPopup,
    setRewardPopupVisible,
    loadCompletionReward,
    // ✅ 新增导出：倒计时刷新方法（用于页面恢复时重启倒计时）
    refreshCompletionCountdown,
    // ✅ 新增导出：倒计时暂停方法（用于页面暂离时暂停倒计时）
    pauseCountdown,
    // ✅ 统一领域动作接口
    pauseActivity,
    resumeActivity,
  }
}
