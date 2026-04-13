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
import { computed, ref, watch } from 'vue'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import type { JTLiveCourseDetail } from '@/subPackages/JTLive/types/room'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'
import { JTLivePointsNoticeType } from '@/subPackages/JTLive/types/marketing'
import type { JTLivePointsNoticeItem } from '@/subPackages/JTLive/types/marketing'

interface UseLivePointsNoticeOptions {
  rewardData: Ref<CompletionRewardData>
  hasLoadedReward: Ref<boolean>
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

export function useLivePointsNotice(options: UseLivePointsNoticeOptions) {
  const {
    rewardData,
    hasLoadedReward,
    blocked,
    liveCourseDetailReactive,
    showState,
  } = options

  const showPointsNotice = showState ?? ref(false)
  const noticeQueue = ref<JTLivePointsNoticeItem[]>([])
  const processedRewardKeys = new Set<string>()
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

    if (blocked.value || showPointsNotice.value || !currentPointsNotice.value) {
      return
    }

    setRegisteredTimeout(
      'open',
      () => {
        if (blocked.value || showPointsNotice.value || !currentPointsNotice.value) {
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
  }

  function dismissPointsNotice() {
    clearOpenTimer()
    showPointsNotice.value = false
    noticeQueue.value = []
  }

  function closePointsNotice() {
    dismissPointsNotice()
  }

  function setPointsNoticeVisible(value: boolean) {
    if (!value) {
      dismissPointsNotice()
      return
    }

    scheduleOpenNotice()
  }

  function hidePointsNotice() {
    clearOpenTimer()
    showPointsNotice.value = false
  }

  watch(
    () => rewardScopeKey.value,
    resetState,
  )

  watch(
    () => ([
      hasLoadedReward.value,
      rewardScopeKey.value,
      rewardData.value.firstTimeViewingPoint,
      rewardData.value.completionPoint,
      rewardData.value.continuousCompletionPoint,
      rewardData.value.continuousCompletionDay,
    ] as const),
    ([loaded, scopeKey]) => {
      if (!loaded || !scopeKey) {
        return
      }

      const normalizedRewardData = normalizeRewardData(rewardData.value)
      const rewardKey = createRewardKey(scopeKey, normalizedRewardData)

      if (processedRewardKeys.has(rewardKey)) {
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
    () => [blocked.value, noticeQueue.value.length] as const,
    ([isBlocked, queueLength]) => {
      if (isBlocked || queueLength === 0) {
        return
      }

      scheduleOpenNotice()
    },
    { immediate: true },
  )

  return {
    showPointsNotice,
    currentPointsNotice,
    closePointsNotice,
    dismissPointsNotice,
    hidePointsNotice,
    setPointsNoticeVisible,
  }
}
