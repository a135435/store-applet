/**
 * @module pages/index/hooks/useLivePointsNotice
 * @description 直播积分提示 Hook - 管理积分到账提示的显示逻辑
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 管理直播间积分到账提示的显示逻辑，包括首次观看礼、今日完播奖励、连续完播奖励。
 * 支持队列管理、自动防冲突、防重复展示。
 *
 * @features
 * - 队列管理：按顺序展示多条积分提示
 * - 自动防冲突：当其他弹层显示时延迟展示
 * - 防重复：同一奖励只提示一次
 * - 三种奖励类型：首次观看礼、今日完播、连续完播
 * - 定时器管理：使用注册式定时器，自动清理
 *
 * @interface UseLivePointsNoticeOptions
 * - rewardData: 完播奖励数据 Ref
 * - hasLoadedReward: 是否已加载奖励
 * - blocked: 是否被阻塞（其他弹层显示）
 * - liveCourseDetailReactive: 课程详情
 * - showState: 显示状态（可选）
 *
 * @returns
 * - showPointsNotice: 显示状态 Ref
 * - currentPointsNotice: 当前提示项
 * - closePointsNotice: 关闭提示
 * - dismissPointsNotice: 清除提示
 * - hidePointsNotice: 隐藏提示
 * - setPointsNoticeVisible: 设置可见性
 *
 * @example
 * ```ts
 * import { useLivePointsNotice } from '@/subPackages/JTLive/pages/index/hooks/useLivePointsNotice'
 *
 * const { showPointsNotice, currentPointsNotice, closePointsNotice } = useLivePointsNotice({
 *   rewardData,
 *   hasLoadedReward,
 *   blocked,
 *   liveCourseDetailReactive
 * })
 *
 * // 显示积分提示
 * if (showPointsNotice.value && currentPointsNotice.value) {
 *   console.log('积分到账:', currentPointsNotice.value.points)
 * }
 * ```
 */

import type { Ref } from 'vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { InteractionEvents } from '@/subPackages/JTLive/core/event/types'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import type { JTLiveCourseDetail } from '@/subPackages/JTLive/types/room'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'
import { JTLivePointsNoticeType } from '@/subPackages/JTLive/types/marketing'
import type { JTLivePointsNoticeItem } from '@/subPackages/JTLive/types/marketing'
import {
  collectInteractionPayloadSources,
  pickNumberFromSources,
  pickStringFromSources,
} from './interactionPayload'

interface UseLivePointsNoticeOptions {
  allowRewardPresentation: Ref<boolean>
  rewardData: Ref<CompletionRewardData>
  hasLoadedReward: Ref<boolean>
  enableRewardDataAutoNotice?: boolean
  blocked: Ref<boolean>
  liveCourseDetailReactive: JTLiveCourseDetail
  showState?: Ref<boolean>
}

const NOTICE_OPEN_DELAY = 180

function normalizeRewardData(rewardData: CompletionRewardData): CompletionRewardData {
  return {
    firstTimeViewingPoint: Number(rewardData.firstTimeViewingPoint || 0),
    completionPoint: Number(rewardData.completionPoint || 0),
    continuousCompletionPoint: Number(rewardData.continuousCompletionPoint || 0),
    continuousCompletionDay: Number(rewardData.continuousCompletionDay || 0),
  }
}

function createRewardKey(scopeKey: string, rewardData: CompletionRewardData) {
  return [
    scopeKey,
    rewardData.firstTimeViewingPoint,
    rewardData.completionPoint,
    rewardData.continuousCompletionPoint,
    rewardData.continuousCompletionDay,
  ].join('_')
}

function createPointNoticeSuppressKey(
  scopeKey: string,
  type: JTLivePointsNoticeType,
  points: number,
  continuousDay: number,
) {
  return [
    scopeKey,
    type,
    points,
    continuousDay,
  ].join('_')
}

function createNoticeQueue(rewardData: CompletionRewardData) {
  const notices: JTLivePointsNoticeItem[] = []

  if (rewardData.firstTimeViewingPoint > 0) {
    notices.push({
      type: JTLivePointsNoticeType.FirstTimeViewing,
      label: '首次观看礼',
      description: '积分已到账，可在个人中心或商城查看',
      points: rewardData.firstTimeViewingPoint,
    })
  }

  if (rewardData.completionPoint > 0) {
    notices.push({
      type: JTLivePointsNoticeType.Completion,
      label: '今日完播',
      description: '完播积分已到账，可在个人中心或商城查看',
      points: rewardData.completionPoint,
    })
  }

  if (rewardData.continuousCompletionPoint > 0) {
    notices.push({
      type: JTLivePointsNoticeType.ContinuousCompletion,
      label: `连续完播 ${rewardData.continuousCompletionDay || 0} 天`,
      description: '连续完播奖励已到账，可在个人中心或商城查看',
      points: rewardData.continuousCompletionPoint,
    })
  }

  return notices
}

function isSameNotice(left: JTLivePointsNoticeItem | null | undefined, right: JTLivePointsNoticeItem) {
  if (!left) return false
  return left.type === right.type && left.points === right.points && left.label === right.label
}

export function useLivePointsNotice(options: UseLivePointsNoticeOptions) {
  const {
    allowRewardPresentation,
    rewardData,
    hasLoadedReward,
    enableRewardDataAutoNotice = true,
    blocked,
    liveCourseDetailReactive,
    showState,
  } = options

  const eventBus = useEventBus()
  const showPointsNotice = showState ?? ref(false)
  const noticeQueue = ref<JTLivePointsNoticeItem[]>([])
  const processedRewardKeys = new Set<string>()
  const processedPointEventKeys = new Set<string>()
  const suppressedPointNoticeKeys = new Set<string>()
  // 标记完播奖励是否由本会话内完播触发（非页面加载恢复触发）
  // 仅本会话内实时完播产生的积分通知才入队弹窗
  let rewardFromSessionCompletion = false
  const {
    setRegisteredTimeout,
    clearRegisteredTimeout,
  } = useRegisteredCountdown({
    namespace: TimerNamespace.UI,
    label: 'LivePointsNotice',
  })

  const rewardScopeKey = computed(() => {
    if (!liveCourseDetailReactive.id) {
      return ''
    }

    const isLiveCompletion = liveCourseDetailReactive.playType === 1
      && liveCourseDetailReactive.hasLivePlayback !== 1

    if (isLiveCompletion) {
      return `live_${liveCourseDetailReactive.id}`
    }

    if (!liveCourseDetailReactive.videoEntityId) {
      return ''
    }

    return `video_${liveCourseDetailReactive.id}_${liveCourseDetailReactive.videoEntityId}`
  })

  const currentPointsNotice = computed(() => {
    return noticeQueue.value[0] || null
  })

  function clearOpenTimer() {
    clearRegisteredTimeout('open')
  }

  function scheduleOpenNotice() {
    clearOpenTimer()

    if (!allowRewardPresentation.value || blocked.value || showPointsNotice.value || !currentPointsNotice.value) {
      return
    }

    setRegisteredTimeout(
      'open',
      () => {
        if (!allowRewardPresentation.value || blocked.value || showPointsNotice.value || !currentPointsNotice.value) {
          return
        }

        showPointsNotice.value = true
      },
      NOTICE_OPEN_DELAY,
    )
  }

  function resetState() {
    clearOpenTimer()
    showPointsNotice.value = false
    noticeQueue.value = []
    processedRewardKeys.clear()
    processedPointEventKeys.clear()
    suppressedPointNoticeKeys.clear()
    rewardFromSessionCompletion = false
  }

  /**
   * 标记本次完播奖励来源于本会话内实时完播（非页面加载恢复）
   * 应在 effectiveMediaCompleted 从 false 变 true 时调用
   */
  function markRewardFromSessionCompletion() {
    rewardFromSessionCompletion = true
  }

  function dismissPointsNotice() {
    clearOpenTimer()
    showPointsNotice.value = false
    noticeQueue.value = []
  }

  function closePointsNotice() {
    clearOpenTimer()
    showPointsNotice.value = false

    // 关闭仅消费当前提示，保留后续队列继续展示，避免多奖励被一次性清空。
    if (noticeQueue.value.length > 0) {
      noticeQueue.value = noticeQueue.value.slice(1)
    }

    // 当前提示关闭后，如果还有待展示项，按原有延时策略继续弹出下一条。
    if (noticeQueue.value.length > 0) {
      scheduleOpenNotice()
    }
  }

  function setPointsNoticeVisible(value: boolean) {
    if (!value) {
      closePointsNotice()
      return
    }

    scheduleOpenNotice()
  }

  function hidePointsNotice() {
    clearOpenTimer()
    showPointsNotice.value = false
  }

  function clearQueuedRewardNotices(targetNotices: JTLivePointsNoticeItem[]) {
    if (!targetNotices.length || noticeQueue.value.length === 0) {
      return
    }

    const currentNotice = currentPointsNotice.value
    const shouldDismissCurrent = targetNotices.some(notice => isSameNotice(currentNotice, notice))

    clearOpenTimer()
    noticeQueue.value = noticeQueue.value.filter(
      notice => !targetNotices.some(target => isSameNotice(notice, target)),
    )

    if (shouldDismissCurrent) {
      showPointsNotice.value = false
    }

    if (!shouldDismissCurrent && noticeQueue.value.length > 0) {
      scheduleOpenNotice()
    }
  }

  function resolveNoticeTypeFromRuleType(ruleType: string, continuousDay: number): JTLivePointsNoticeType {
    const normalized = String(ruleType || '').toUpperCase()
    if (normalized.includes('NEW_REGISTER') || normalized.includes('FIRST_WATCH')) {
      return JTLivePointsNoticeType.FirstTimeViewing
    }

    if (normalized === 'DAY' || normalized.includes('CONTINUOUS') || continuousDay > 0) {
      return JTLivePointsNoticeType.ContinuousCompletion
    }

    return JTLivePointsNoticeType.Completion
  }

  function buildNoticeByType(type: JTLivePointsNoticeType, points: number, continuousDay: number): JTLivePointsNoticeItem {
    if (type === JTLivePointsNoticeType.FirstTimeViewing) {
      return {
        type,
        label: '首次观看礼',
        description: '积分已到账，可在个人中心或商城查看',
        points,
      }
    }

    if (type === JTLivePointsNoticeType.ContinuousCompletion) {
      return {
        type,
        label: `连续完播 ${continuousDay || 0} 天`,
        description: '连续完播奖励已到账，可在个人中心或商城查看',
        points,
      }
    }

    return {
      type,
      label: '今日完播',
      description: '完播积分已到账，可在个人中心或商城查看',
      points,
    }
  }

  function handlePointsChangeEvent(event: unknown) {
    if (!allowRewardPresentation.value) {
      console.log('[useLivePointsNotice] 奖励展示未开放，忽略积分到账通知')
      return
    }

    const payload = (event as { data?: unknown } | undefined)?.data
    const sources = collectInteractionPayloadSources(payload)
    if (!sources.length) {
      return
    }

    const points = Number(pickNumberFromSources(sources, ['points', 'point', 'integral']) || 0)
    if (points <= 0) {
      return
    }

    const continuousDay = Number(pickNumberFromSources(sources, ['continuousCompletionDay', 'dayNumber', 'completeDay']) || 0)
    const ruleType = pickStringFromSources(sources, ['ruleType', 'pointRuleType']) || ''
    const noticeType = resolveNoticeTypeFromRuleType(ruleType, continuousDay)
    const suppressKey = createPointNoticeSuppressKey(
      rewardScopeKey.value,
      noticeType,
      points,
      continuousDay,
    )

    // 仅精确抑制“已由完播奖励弹窗展示过”的同一笔积分通知，避免按 points 相等误杀后续通知。
    if (suppressedPointNoticeKeys.has(suppressKey)) {
      suppressedPointNoticeKeys.delete(suppressKey)
      console.log('[useLivePointsNotice] 精确抑制重复积分通知', {
        suppressKey,
        rewardScopeKey: rewardScopeKey.value,
        noticeType,
        points,
        continuousDay,
      })
      return
    }

    const eventKey = [
      rewardScopeKey.value,
      ruleType,
      points,
      continuousDay,
      pickStringFromSources(sources, ['messageID', 'id', 'imCommentId']) || '',
    ].join('_')

    if (processedPointEventKeys.has(eventKey)) {
      return
    }
    processedPointEventKeys.add(eventKey)

    noticeQueue.value = [...noticeQueue.value, buildNoticeByType(noticeType, points, continuousDay)]
    scheduleOpenNotice()
  }

  eventBus.on(InteractionEvents.POINTS_CHANGE, handlePointsChangeEvent)

  onBeforeUnmount(() => {
    eventBus.off(InteractionEvents.POINTS_CHANGE, handlePointsChangeEvent)
  })

  watch(
    () => rewardScopeKey.value,
    resetState,
  )

  watch(
    () => allowRewardPresentation.value,
    (allowed) => {
      if (!allowed) {
        dismissPointsNotice()
      }
    },
  )

  watch(
    () => ([
      allowRewardPresentation.value,
      hasLoadedReward.value,
      rewardScopeKey.value,
      rewardData.value.firstTimeViewingPoint,
      rewardData.value.completionPoint,
      rewardData.value.continuousCompletionPoint,
      rewardData.value.continuousCompletionDay,
    ] as const),
    ([allowPresentation, loaded, scopeKey]) => {
      if (!enableRewardDataAutoNotice) {
        return
      }

      if (!allowPresentation || !loaded || !scopeKey) {
        return
      }

      const normalizedRewardData = normalizeRewardData(rewardData.value)
      const rewardKey = createRewardKey(scopeKey, normalizedRewardData)

      if (processedRewardKeys.has(rewardKey)) {
        return
      }

      // 被标记为抑制（如 hbType=1 完播红包已通过红包弹窗展示）
      if (_suppressNextReward) {
        _suppressNextReward = false
        processedRewardKeys.add(rewardKey)
        return
      }

      // 仅本会话内产生的完播奖励才入队弹出
      // 非会话触发（页面加载恢复历史进度）仅静默填充数据，不弹窗
      if (!rewardFromSessionCompletion) {
        processedRewardKeys.add(rewardKey)
        return
      }

      processedRewardKeys.add(rewardKey)

      const pendingNotices = createNoticeQueue(normalizedRewardData)
      if (!pendingNotices.length) {
        return
      }

      noticeQueue.value = [...noticeQueue.value, ...pendingNotices]
      scheduleOpenNotice()
    },
    { immediate: true },
  )

  watch(
    () => [allowRewardPresentation.value, blocked.value, noticeQueue.value.length] as const,
    ([allowPresentation, isBlocked, queueLength]) => {
      if (!allowPresentation || isBlocked || queueLength === 0) {
        return
      }

      scheduleOpenNotice()
    },
    { immediate: true },
  )

  /**
   * 标记当前奖励数据为已展示，跳过积分通知弹窗。
   *
   * @description
   * 用于 hbType=1 完播红包场景：红包弹窗已展示奖励信息，
   * 无需再弹积分通知弹窗。必须在 ensureCompletionReward 之前调用，
   * 利用 Vue watch 异步刷新机制，标记会先于 watch 触发生效。
   */
  function markRewardAsPresented(): void {
    const scopeKey = rewardScopeKey.value
    if (!scopeKey || !hasLoadedReward.value) {
      // 奖励尚未加载，标记后续加载的数据
      console.log('[useLivePointsNotice] 奖励数据尚未加载，挂起下一次积分通知抑制', {
        scopeKey,
        hasLoadedReward: hasLoadedReward.value,
      })
      _suppressNextReward = true
      return
    }

    const normalizedRewardData = normalizeRewardData(rewardData.value)
    const rewardKey = createRewardKey(scopeKey, normalizedRewardData)

    // 幂等检查：同一 rewardKey 已处理过则跳过，避免多处调用方重复执行
    if (processedRewardKeys.has(rewardKey)) {
      return
    }
    processedRewardKeys.add(rewardKey)
    console.log('[useLivePointsNotice] 标记完播奖励已由主弹窗展示，抑制后续重复积分通知', {
      scopeKey,
      rewardKey,
      rewardData: normalizedRewardData,
    })

    const rewardNotices = createNoticeQueue(normalizedRewardData)

    rewardNotices.forEach((notice) => {
      suppressedPointNoticeKeys.add(
        createPointNoticeSuppressKey(
          scopeKey,
          notice.type,
          notice.points,
          notice.type === JTLivePointsNoticeType.ContinuousCompletion
            ? normalizedRewardData.continuousCompletionDay
          : 0,
        ),
      )
    })

    // 主奖励弹窗已接管展示时，需要同步清理已经入队/正在显示的旧积分通知，
    // 避免弹窗关闭后再被历史队列覆盖。
    clearQueuedRewardNotices(rewardNotices)
  }

  /** 标记：抑制下一次奖励数据加载触发的积分通知 */
  let _suppressNextReward = false

  return {
    showPointsNotice,
    currentPointsNotice,
    closePointsNotice,
    dismissPointsNotice,
    hidePointsNotice,
    setPointsNoticeVisible,
    markRewardAsPresented,
    markRewardFromSessionCompletion,
  }
}
