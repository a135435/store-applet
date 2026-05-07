/**
 * @module pages/index/hooks/useRewardTracks
 * @description 奖励单队列弹窗管理
 *
 * 设计：
 * - 所有奖励来自同一个 pendingList（hbCountdown API）
 * - 单指针推进，到时间弹一个弹窗
 * - 弹窗根据当前项数据自动展示：有积分显示积分，有红包显示红包，都有显示聚合
 * - 仅展示当前时间节点的数据，不展示历史
 *
 * 完播奖励（hbType=1）领取成功后，弹窗升级为 COMPLETION_DETAIL 展示明细。
 */

import type { Ref } from 'vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { receiveTimeHbRequestPost } from '@/services/api/S/stream'
import { PointRuleTypeEnum, videoCompletion } from '@/services/api/S/points'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { InteractionEvents, LiveEvents } from '@/subPackages/JTLive/core/event/types'
import { formatRemainingDuration } from '@/subPackages/JTLive/core/utils'
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils'
import type { JTLiveCourseDetail, JTLiveRoomConfig, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'
import { HbType, RewardPopupType } from './rewardTypes'
import type { RewardItem, RewardTrackItem, RewardClaimResult } from './rewardTypes'
import type { UseRewardDataReturn } from './useRewardData'

// ═══════════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════════

function formatCountdownLabel(seconds: number): string {
  const normalized = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(normalized / 60)
  const remainSeconds = normalized % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`
}

/** 获取当前项的有效目标时间（秒） */
function getEffectiveTarget(item: RewardTrackItem | null, completionThreshold: number): number {
  if (!item) return 0
  return item.raw.hbType === HbType.COMPLETION ? completionThreshold : item.raw.hbReceiveTime
}

function isCompletionItem(item: RewardTrackItem | null): boolean {
  return item?.raw.hbType === HbType.COMPLETION
}

function hasMoney(item: RewardItem): boolean {
  return item.money > 0
}

function hasPoint(item: RewardItem): boolean {
  return item.point > 0 || item.completePoint > 0
}

// ═══════════════════════════════════════════════════════════
// Options
// ═══════════════════════════════════════════════════════════

export interface UseRewardTracksOptions {
  allowRewardPresentation: Ref<boolean>
  watchedSeconds: Ref<number>
  isTracking: Ref<boolean>
  liveSystemVarReactive: JTLiveSystemVar
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  flushWatchProgress: (extraSeconds?: number) => Promise<void>
  rewardPopupBlocked: Ref<boolean>
  /** 数据层实例 */
  dataLayer: UseRewardDataReturn
  /** 完播奖励领取成功回调（用于抑制积分通知重复弹窗） */
  onCompletionRewardClaimed?: () => void
}

// ═══════════════════════════════════════════════════════════
// Hook
// ═══════════════════════════════════════════════════════════

export function useRewardTracks(options: UseRewardTracksOptions) {
  const {
    allowRewardPresentation,
    watchedSeconds,
    isTracking,
    liveCourseDetailReactive,
    liveRoomConfigReactive,
    flushWatchProgress,
    rewardPopupBlocked,
    dataLayer,
    onCompletionRewardClaimed,
  } = options

  const eventBus = useEventBus()

  // ─── 弹窗状态 ───
  const showRewardPopup = ref(false)
  const activePopupType = ref<RewardPopupType>(RewardPopupType.REWARD)
  const completionRewardData = ref<CompletionRewardData>({
    firstTimeViewingPoint: 0,
    completionPoint: 0,
    continuousCompletionPoint: 0,
    continuousCompletionDay: 0,
  })
  const hasLoadedCompletionReward = ref(false)
  const popupData = ref<RewardItem | null>(null)

  // ─── 暂停冻结 ───
  let isPausedForPageHide = false
  let frozenCurrentWatchSeconds = 0
  // ─── 会话守卫 ───
  let hasActivatedFlow = false
  let retryTimerId: TimerId | null = null

  // ─── 锚点补偿标记 ───
  let hasTriggeredCompletionAnchor = false

  // ─── 弹窗已领取追踪 ───
  let claimedItemKey: string | null = null
  let isClaimInProgress = false
  const rewardResumeVersion = ref(0)

  // ═══════════════════════════════════════════════════════════
  // 观看时间计算
  // ═══════════════════════════════════════════════════════════

  const currentWatchSeconds = computed(() => {
    if (isPausedForPageHide) return frozenCurrentWatchSeconds
    return Math.max(
      Number(dataLayer.syncedWatchSeconds.value || 0),
      Number(liveCourseDetailReactive.watchSec || 0),
      Number(watchedSeconds.value || 0),
    )
  })

  // ═══════════════════════════════════════════════════════════
  // 当前项 & 倒计时
  // ═══════════════════════════════════════════════════════════

  const threshold = computed(() => dataLayer.completionThreshold.value)

  const currentItem = computed<RewardTrackItem | null>(() => dataLayer.currentItem.value)

  /** 当前项剩余秒数 */
  const remainingSeconds = computed(() => {
    const target = getEffectiveTarget(currentItem.value, threshold.value)
    return Math.max(0, Math.ceil(target - currentWatchSeconds.value))
  })

  // ═══════════════════════════════════════════════════════════
  // 入口显示
  // ═══════════════════════════════════════════════════════════

  const showRewardEntry = computed(() => {
    if (!allowRewardPresentation.value) return false
    if (currentWatchSeconds.value <= 0) return false
    if (!dataLayer.isRewardEnabled.value) return false
    return !!currentItem.value
  })

  const showRedPacketEntry = computed(() => {
    if (!showRewardEntry.value) return false
    return dataLayer.pendingList.value.some(t => hasMoney(t.raw))
  })

  const showPointsEntry = computed(() => {
    if (!showRewardEntry.value) return false
    return dataLayer.pendingList.value.some(t => hasPoint(t.raw))
  })

  const redPacketEntryLabel = computed(() => {
    if (remainingSeconds.value > 0) return formatCountdownLabel(remainingSeconds.value)
    if (currentItem.value && hasMoney(currentItem.value.raw)) return '拆红包'
    return '红包'
  })

  const pointsEntryLabel = computed(() => {
    if (remainingSeconds.value > 0) return formatCountdownLabel(remainingSeconds.value)
    if (currentItem.value && hasPoint(currentItem.value.raw)) return '领取'
    return '积分'
  })

  // ═══════════════════════════════════════════════════════════
  // 状态文案（入口旁提示）
  // ═══════════════════════════════════════════════════════════

  const redPacketStatusTitle = computed(() => {
    if (!currentItem.value) return '观看奖励'
    if (remainingSeconds.value > 0) {
      const item = currentItem.value.raw
      return hasMoney(item) ? '红包解锁中' : '积分解锁中'
    }
    const item = currentItem.value.raw
    return hasMoney(item) ? '红包已到账' : '积分已到账'
  })

  const redPacketStatusText = computed(() => {
    if (!currentItem.value) return '当前暂无可领取的观看奖励'
    if (remainingSeconds.value > 0) {
      const item = currentItem.value.raw
      return hasMoney(item)
        ? `继续观看 ${formatRemainingDuration(remainingSeconds.value)}后，红包将自动发放`
        : `继续观看 ${formatRemainingDuration(remainingSeconds.value)}后，积分奖励将自动发放`
    }
    const item = currentItem.value.raw
    return hasMoney(item)
      ? '红包会稍后发放到微信零钱，请留意查收'
      : '积分奖励已到账，可在个人中心或商城查看'
  })

  // ═══════════════════════════════════════════════════════════
  // 领取逻辑
  // ═══════════════════════════════════════════════════════════

  async function flushAndWait(): Promise<void> {
    try {
      await flushWatchProgress()
    } catch (error) {
      console.warn('[useRewardTracks] 观看进度上报失败，降级继续:', error)
      return
    }
    await new Promise(resolve => setTimeout(resolve, 2000))
  }

  /** 领取单个奖励项 */
  async function claimItem(item: RewardTrackItem): Promise<RewardClaimResult> {
    const key = item.key
    const raw = item.raw

    if (dataLayer.isIssued(key)) {
      return { success: true }
    }
    dataLayer.markIssued(key)

    try {
      // hbType=1: 完播奖励 → videoCompletion(EVERYDAY_COMPLETION)
      if (raw.hbType === HbType.COMPLETION) {
        await flushAndWait()
        const resp = await videoCompletion({
          courseId: liveCourseDetailReactive.id,
          videoId: liveCourseDetailReactive.videoEntityId,
          type: PointRuleTypeEnum.EVERYDAY_COMPLETION,
        })

        if (resp != null && typeof resp !== 'string') {
          const data: CompletionRewardData = {
            firstTimeViewingPoint: Number(resp.firstTimeViewingPoint || 0),
            completionPoint: Number(resp.completionPoint || 0),
            continuousCompletionPoint: Number(resp.continuousCompletionPoint || 0),
            continuousCompletionDay: Number(resp.continuousCompletionDay || 0),
          }
          completionRewardData.value = data
          hasLoadedCompletionReward.value = true
          onCompletionRewardClaimed?.()
          dataLayer.markServerReceivedBatch(i => i.hbType === HbType.COMPLETION)
          dataLayer.markIssuedBatch(i => i.hbType === HbType.COMPLETION)
          globalTimerRegistry.setTimeout(
            TimerNamespace.ROOM,
            () => { void dataLayer.loadRewardData(true) },
            300_000,
            'completion-fallback-refresh',
          )
          return { success: true, completionRewardData: data }
        }

        if (typeof resp === 'string') {
          dataLayer.markServerReceivedBatch(i => i.hbType === HbType.COMPLETION)
          dataLayer.markIssuedBatch(i => i.hbType === HbType.COMPLETION)
          return { success: true }
        }

        return { success: true }
      }

      // hbType=3: 首次观看 → videoCompletion(NEW_REGISTER)
      if (raw.hbType === HbType.FIRST_WATCH) {
        if (!liveCourseDetailReactive.videoEntityId) {
          dataLayer.rollbackIssued(key)
          dataLayer.markConsumed(key)
          return { success: false, errorMessage: 'videoEntityId 为空' }
        }

        await flushAndWait()
        const resp = await videoCompletion({
          courseId: liveCourseDetailReactive.id,
          videoId: liveCourseDetailReactive.videoEntityId,
          type: PointRuleTypeEnum.NEW_REGISTER,
        })

        if (resp != null && typeof resp !== 'string') {
          dataLayer.markServerReceived(key)
          dataLayer.markIssuedBatch(i => i.hbType === HbType.FIRST_WATCH && (i.point > 0 || i.completePoint > 0))
        }

        return { success: true }
      }

      // hbType=2: 普通红包 → receiveTimeHbRequestPost
      if (raw.hbType === HbType.NORMAL || Number(raw.tplLevelId || 0) > 0) {
        await flushAndWait()
        await receiveTimeHbRequestPost({
          data: {
            courseId: liveCourseDetailReactive.id,
            tplLevelId: raw.tplLevelId || undefined,
          },
        })
        return { success: true }
      }

      return { success: false, errorMessage: '未知红包类型' }
    } catch (error) {
      dataLayer.rollbackIssued(key)
      console.error('[useRewardTracks] 领取失败:', error)
      return { success: false, errorMessage: error instanceof Error ? error.message : '领取失败' }
    }
  }

  // ═══════════════════════════════════════════════════════════
  // 弹窗控制
  // ═══════════════════════════════════════════════════════════

  function clearRetryTimer() {
    if (retryTimerId) {
      globalTimerRegistry.clearTimeout(retryTimerId)
      retryTimerId = null
    }
  }

  /** 自动领取并弹窗 */
  async function tryClaimAndShow() {
    if (!allowRewardPresentation.value || isClaimInProgress || showRewardPopup.value) return
    const item = currentItem.value
    if (!item || remainingSeconds.value > 0) return
    if (dataLayer.isPresented(item.key)) return

    isClaimInProgress = true
    try {
      // 冻结弹窗快照
      popupData.value = item.raw
      dataLayer.markPresented(item.key)

      const result = await claimItem(item)
      if (!result.success) {
        popupData.value = null
        return
      }

      claimedItemKey = item.key
      activePopupType.value = RewardPopupType.REWARD

      if (hasLoadedCompletionReward.value) {
        activePopupType.value = RewardPopupType.COMPLETION_DETAIL
        // 完播领取后再次触发抑制（防双重触发场景）
        onCompletionRewardClaimed?.()
      }

      showRewardPopup.value = true
    } finally {
      isClaimInProgress = false
    }
  }

  /** 关闭弹窗，推进队列指针 */
  function closeRewardPopup() {
    clearRetryTimer()
    showRewardPopup.value = false

    if (claimedItemKey) {
      dataLayer.markConsumed(claimedItemKey)
      claimedItemKey = null
    }
  }

  /** 手动打开弹窗 */
  async function openPopup() {
    if (!allowRewardPresentation.value || !dataLayer.isRewardEnabled.value) return
    clearRetryTimer()
    claimedItemKey = null
    await dataLayer.activateRewardFlow()
    await dataLayer.loadRewardData()

    if (!currentItem.value) {
      // 没有待领项，回退到完播奖励
      if (hasLoadedCompletionReward.value) {
        activePopupType.value = RewardPopupType.COMPLETION_DETAIL
        showRewardPopup.value = true
      }
      return
    }

    popupData.value = currentItem.value.raw

    if (remainingSeconds.value <= 0) {
      await tryClaimAndShow()
      return
    }

    activePopupType.value = RewardPopupType.COUNTDOWN
    showRewardPopup.value = true
  }

  function hideRewardPopup() {
    clearRetryTimer()
    showRewardPopup.value = false
  }

  function setRewardPopupVisible(value: boolean) {
    if (!value) { closeRewardPopup(); return }
    void openPopup()
  }

  // ═══════════════════════════════════════════════════════════
  // 激活流程
  // ═══════════════════════════════════════════════════════════

  async function activateRewardFlow(force = false) {
    if (!force && liveCourseDetailReactive.playType === 1 && !isTracking.value) {
      return
    }
    if (!force && hasActivatedFlow) return
    hasActivatedFlow = true
    await dataLayer.activateRewardFlow(force)
  }

  // ═══════════════════════════════════════════════════════════
  // Watchers
  // ═══════════════════════════════════════════════════════════

  // 课程切换时重置
  watch(
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.playType, liveRoomConfigReactive.roleType],
    () => {
      dataLayer.resetState()
      showRewardPopup.value = false
      hasActivatedFlow = false
      completionRewardData.value = { firstTimeViewingPoint: 0, completionPoint: 0, continuousCompletionPoint: 0, continuousCompletionDay: 0 }
      hasLoadedCompletionReward.value = false
      claimedItemKey = null
      popupData.value = null
      hasTriggeredCompletionAnchor = false
    },
    { immediate: true },
  )

  // 统一自动发放 watcher
  watch(
    () => [
      currentItem.value?.key,
      remainingSeconds.value,
      rewardPopupBlocked.value,
      allowRewardPresentation.value,
    ] as const,
    ([itemKey, remaining, blocked, allowed]) => {
      if (!allowed || blocked || showRewardPopup.value) return
      if (currentWatchSeconds.value <= 0) return
      if (!itemKey || remaining > 0) return
      if (isClaimInProgress) return

      if (dataLayer.isPresented(itemKey)) return

      void tryClaimAndShow()
    },
    { immediate: true },
  )

  // 完播后兜底刷新
  watch(
    () => [currentWatchSeconds.value, threshold.value, dataLayer.isRewardEnabled.value] as const,
    ([ws, th, enabled]) => {
      if (enabled) dataLayer.checkCompletionFallbackRefresh(ws, th)
    },
    { immediate: true },
  )

  // IM 红包推送
  function handleRedPacketPush() {
    void activateRewardFlow(true)
  }

  // ─── 锚点补偿 ───
  // 使用 watchedSeconds（引擎本地计时）计算剩余时间，
  // 不使用 currentWatchSeconds（含 API 同步数据，可能虚高导致首次观看提前触发）
  function tryTriggerCompletionAnchor() {
    if (hasTriggeredCompletionAnchor || !isTracking.value) return
    const item = currentItem.value
    if (!item || !isCompletionItem(item)) return
    const target = getEffectiveTarget(item, threshold.value)
    const engineRemaining = Math.max(0, Math.ceil(target - watchedSeconds.value))
    if (engineRemaining <= 5) {
      hasTriggeredCompletionAnchor = true
      console.log('[useRewardTracks] completion-anchor-triggered', {
        reason: 'engine-remaining-le-5',
        isTracking: isTracking.value,
        engineRemaining,
        watchedSeconds: watchedSeconds.value,
        currentWatchSeconds: currentWatchSeconds.value,
        threshold: threshold.value,
        itemKey: item.key,
        anchorExtraSeconds: 300,
      })
      void flushWatchProgress(300)
    }
  }

  watch(() => isTracking.value, (tracking) => { if (tracking) tryTriggerCompletionAnchor() })
  watch(
    () => [currentItem.value?.key, remainingSeconds.value] as const,
    () => { tryTriggerCompletionAnchor() },
  )
  watch(() => dataLayer.hasLoaded.value, (loaded) => { if (loaded) tryTriggerCompletionAnchor() })

  // ─── 回放切换 ───
  let playbackRefreshResumeTimer: TimerId | null = null
  let playbackRefreshUnfreezeTimer: TimerId | null = null
  let hasLivePlaybackUnfreezeTimer: TimerId | null = null

  function clearPlaybackRefreshTimers() {
    if (playbackRefreshResumeTimer) {
      globalTimerRegistry.clearTimeout(playbackRefreshResumeTimer)
      playbackRefreshResumeTimer = null
    }
    if (playbackRefreshUnfreezeTimer) {
      globalTimerRegistry.clearTimeout(playbackRefreshUnfreezeTimer)
      playbackRefreshUnfreezeTimer = null
    }
    if (hasLivePlaybackUnfreezeTimer) {
      globalTimerRegistry.clearTimeout(hasLivePlaybackUnfreezeTimer)
      hasLivePlaybackUnfreezeTimer = null
    }
  }

  function handlePlaybackRefreshed() {
    clearPlaybackRefreshTimers()
    const versionSnapshot = rewardResumeVersion.value

    playbackRefreshUnfreezeTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        playbackRefreshUnfreezeTimer = null
        if (isTracking.value) isPausedForPageHide = false
        dataLayer.resumeDataSync()
        tryTriggerCompletionAnchor()
      },
      1000,
      'playback-refresh-unfreeze',
    )

    playbackRefreshResumeTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        playbackRefreshResumeTimer = null
        if (!isTracking.value) return
        if (rewardResumeVersion.value === versionSnapshot) {
          void resumeActivity('playback-refreshed-fallback')
        }
      },
      4000,
      'playback-refresh-resume-fallback',
    )
  }

  eventBus.on(InteractionEvents.RED_PACKET, handleRedPacketPush)
  eventBus.on(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed)

  // hasLivePlayback 变为 1 时解冻
  watch(
    () => liveCourseDetailReactive.hasLivePlayback,
    (newVal, oldVal) => {
      tryTriggerCompletionAnchor()
      if (newVal !== oldVal && oldVal !== undefined && newVal === 1) {
        hasLivePlaybackUnfreezeTimer = globalTimerRegistry.setTimeout(
          TimerNamespace.ROOM,
          () => {
            hasLivePlaybackUnfreezeTimer = null
            if (isTracking.value) isPausedForPageHide = false
            dataLayer.resumeDataSync()
            tryTriggerCompletionAnchor()
          },
          1000,
          'has-live-playback-unfreeze',
        )
      }
    },
  )

  watch(
    () => allowRewardPresentation.value,
    (allowed) => { if (!allowed) hideRewardPopup() },
  )

  onBeforeUnmount(() => {
    eventBus.off(InteractionEvents.RED_PACKET, handleRedPacketPush)
    eventBus.off(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed)
    clearRetryTimer()
    clearPlaybackRefreshTimers()
  })

  // ═══════════════════════════════════════════════════════════
  // 暂停/恢复
  // ═══════════════════════════════════════════════════════════

  function pauseActivity() {
    frozenCurrentWatchSeconds = currentWatchSeconds.value
    isPausedForPageHide = true
    dataLayer.pauseDataSync()
    clearRetryTimer()
  }

  function unfreezeCountdownDisplay() {
    isPausedForPageHide = false
  }

  async function resumeActivity(reason?: string) {
    clearPlaybackRefreshTimers()

    const hadPreResumeCompletionItem = isCompletionItem(currentItem.value)

    isPausedForPageHide = false
    dataLayer.resumeDataSync()
    rewardResumeVersion.value++

    if (!dataLayer.hasLoaded.value) {
      await activateRewardFlow()
      if (hadPreResumeCompletionItem) tryTriggerCompletionAnchor()
      return
    }

    const normalizedReason = String(reason || '').toLowerCase()
    const shouldSync = normalizedReason.includes('page-show')
      || normalizedReason.includes('audio-end')
      || normalizedReason.includes('network-up')
      || normalizedReason.includes('init-confirmed')
      || normalizedReason.includes('playback-refreshed-fallback')

    if (shouldSync) {
      const wasPopupVisible = showRewardPopup.value
      claimedItemKey = null
      await dataLayer.loadRewardData(true)
      if (wasPopupVisible) showRewardPopup.value = true
    }

    if (hadPreResumeCompletionItem) tryTriggerCompletionAnchor()
  }

  // ═══════════════════════════════════════════════════════════
  // 导出
  // ═══════════════════════════════════════════════════════════

  return {
    // 当前项
    currentItem,

    // 倒计时
    remainingSeconds,

    // 入口
    showRewardEntry,
    showRedPacketEntry,
    showPointsEntry,
    redPacketEntryLabel,
    pointsEntryLabel,
    hasPendingMoneyReward: computed(() => dataLayer.pendingList.value.some(t => hasMoney(t.raw))),
    hasPendingPointReward: computed(() => dataLayer.pendingList.value.some(t => hasPoint(t.raw))),

    // 状态文案
    redPacketStatusTitle,
    redPacketStatusText,

    // 弹窗
    showRewardPopup,
    activePopupType,
    completionRewardData,
    hasLoadedCompletionReward,
    isRedPacketLoading: computed(() => dataLayer.isRewardLoading.value),

    // 弹窗数据
    popupData: computed(() => popupData.value),

    // 操作
    openPopup,
    closeRewardPopup,
    hideRewardPopup,
    setRewardPopupVisible,
    consumeCurrentRedPacket: closeRewardPopup,
    activateRewardFlow,
    pauseActivity,
    resumeActivity,
    unfreezeCountdownDisplay,
    rewardResumeVersion,
  }
}

export type UseRewardTracksReturn = ReturnType<typeof useRewardTracks>
