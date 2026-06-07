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
import { reportRedPacketEntry } from '@/subPackages/JTLive/modules/player/liveMonitor'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'
import { HbType, RewardPopupType } from './rewardTypes'
import type { RewardItem, RewardTrackItem, RewardClaimResult } from './rewardTypes'
import type { UseRewardDataReturn } from './useRewardData'

// ═══════════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════════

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

const MAX_REWARD_ACTIVATION_RETRY_COUNT = 3

function logRewardDebug(event: string, payload: Record<string, unknown>) {
  console.warn('[JTLiveRewardDebug]', event, payload)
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
  flushWatchProgress: (extraSeconds?: number) => Promise<boolean | void>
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
  // Keep the popup bound to the entry the user tapped; the queue head can advance while the popup is open.
  const popupItem = ref<RewardTrackItem | null>(null)

  // ─── 暂停冻结 ───
  let frozenCurrentWatchSeconds = 0
  // ─── 会话守卫 ───
  let hasActivatedFlow = false
  let retryTimerId: TimerId | null = null
  let activationRetryCount = 0

  // ─── 锚点补偿标记 ───
  let triggeredCompletionAnchorKey = ''
  let completionAnchorInFlightKey = ''

  // ─── 弹窗已领取追踪 ───
  let claimedItemKey: string | null = null
  let isClaimInProgress = false
  const rewardResumeVersion = ref(0)
  const isPaused = ref(false)

  // ═══════════════════════════════════════════════════════════
  // 观看时间计算
  // ═══════════════════════════════════════════════════════════

  const currentWatchSeconds = computed(() => {
    if (isPaused.value) return frozenCurrentWatchSeconds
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
  // A reward item that contains money and points is one aggregate reward.
  // It should expose both side entries, but either entry opens the same combined popup.
  const currentMoneyItem = computed<RewardTrackItem | null>(() => dataLayer.pendingList.value.find(t => hasMoney(t.raw)) || null)
  const currentPointItem = computed<RewardTrackItem | null>(() => dataLayer.pendingList.value.find(t => hasPoint(t.raw)) || null)

  function getItemRemainingSeconds(item: RewardTrackItem | null): number {
    const target = getEffectiveTarget(item, threshold.value)
    return Math.max(0, Math.ceil(target - currentWatchSeconds.value))
  }

  /** 当前项剩余秒数 */
  const remainingSeconds = computed(() => getItemRemainingSeconds(currentItem.value))
  const redPacketRemainingSeconds = computed(() => getItemRemainingSeconds(currentMoneyItem.value))
  const pointsRemainingSeconds = computed(() => getItemRemainingSeconds(currentPointItem.value))
  const popupRemainingSeconds = computed(() => getItemRemainingSeconds(popupItem.value || currentItem.value))

  // ═══════════════════════════════════════════════════════════
  // 入口显示
  // ═══════════════════════════════════════════════════════════

  const showRewardEntry = computed(() => {
    if (!allowRewardPresentation.value) return false
    // 未开播到点后，Android m3u8 可能先恢复 isTracking，
    // watchedSeconds 下一拍才从 0 开始递增。
    // 入口展示应以“观看统计已恢复”为事实源，而不是强依赖当前秒数已经大于 0；
    // 否则会出现日志已提示“观看统计与活动倒计时恢复成功”，但红包/积分图标仍被 0 秒门禁挡住。
    if (!isTracking.value && currentWatchSeconds.value <= 0) return false
    if (!dataLayer.isRewardEnabled.value) return false
    return !!currentItem.value
  })

  const showRedPacketEntry = computed(() => {
    if (!showRewardEntry.value) return false
    return !!currentMoneyItem.value
  })

  const showPointsEntry = computed(() => {
    if (!showRewardEntry.value) return false
    return !!currentPointItem.value
  })

  const redPacketEntryLabel = computed(() => {
    if (currentMoneyItem.value) return '拆红包'
    return '红包'
  })

  const pointsEntryLabel = computed(() => {
    if (currentPointItem.value) return '领取'
    return '积分'
  })

  // ═══════════════════════════════════════════════════════════
  // Aegis：红包入口可见性监控
  // ═══════════════════════════════════════════════════════════

  let redPacketEntryReported = false
  let redPacketEntryTimeoutTimer: TimerId | null = null

  function clearRedPacketEntryTimeout() {
    if (redPacketEntryTimeoutTimer) {
      globalTimerRegistry.clearTimeout(redPacketEntryTimeoutTimer)
      redPacketEntryTimeoutTimer = null
    }
  }

  function armRedPacketEntryTimeout() {
    clearRedPacketEntryTimeout()
    redPacketEntryTimeoutTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        redPacketEntryTimeoutTimer = null
        if (!redPacketEntryReported && !showRedPacketEntry.value) {
          reportRedPacketEntryStatus()
        }
      },
      30000,
      'RewardTracks.redPacketEntryTimeout'
    )
  }

  function getRedPacketHiddenReason(): string {
    if (!allowRewardPresentation.value) return 'reward_blocked'
    if (!isTracking.value && currentWatchSeconds.value <= 0) return 'not_tracking'
    if (!dataLayer.isRewardEnabled.value) return 'reward_disabled'
    if (!currentItem.value) return 'no_reward_item'
    if (!currentMoneyItem.value) return 'no_money_item'
    return 'unknown'
  }

  function reportRedPacketEntryStatus() {
    const visible = showRedPacketEntry.value
    const moneyItem = currentMoneyItem.value
    reportRedPacketEntry({
      visible,
      reason: visible ? undefined : getRedPacketHiddenReason(),
      courseTplId: String(liveCourseDetailReactive.courseTplId || ''),
      itemKey: moneyItem?.key,
      hbType: moneyItem?.raw.hbType,
      remainingSeconds: redPacketRemainingSeconds.value,
      watchSeconds: currentWatchSeconds.value,
      isTracking: isTracking.value,
      rewardEnabled: dataLayer.isRewardEnabled.value,
      timestamp: new Date().toISOString(),
    })
    redPacketEntryReported = true
  }

  watch(showRedPacketEntry, (visible) => {
    if (visible) {
      clearRedPacketEntryTimeout()
      if (!redPacketEntryReported) {
        reportRedPacketEntryStatus()
      }
    }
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

      dataLayer.rollbackIssued(key)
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

  function scheduleActivationRetry(reason: string) {
    if (retryTimerId || activationRetryCount >= MAX_REWARD_ACTIVATION_RETRY_COUNT) return
    if (!isTracking.value || !allowRewardPresentation.value) return

    activationRetryCount++
    retryTimerId = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        retryTimerId = null
        console.warn('[useRewardTracks] 奖励激活失败后重试', {
          reason,
          activationRetryCount,
          isTracking: isTracking.value,
          allowRewardPresentation: allowRewardPresentation.value,
          isRewardEnabled: dataLayer.isRewardEnabled.value,
          hasLoaded: dataLayer.hasLoaded.value,
          rewardListLength: dataLayer.rewardList.value.length,
          pendingListLength: dataLayer.pendingList.value.length,
          currentWatchSeconds: currentWatchSeconds.value,
          threshold: threshold.value,
          courseId: liveCourseDetailReactive.id,
          playType: liveCourseDetailReactive.playType,
          roleType: liveRoomConfigReactive.roleType,
        })
        void activateRewardFlow(false)
      },
      2000,
      'reward-activation-retry',
    )
  }

  /** 领取并展示结果；倒计时弹窗内领取时允许弹窗已处于打开状态。 */
  async function tryClaimAndShow(
    targetItem?: RewardTrackItem | null,
    options?: { allowVisiblePopup?: boolean },
  ) {
    if (!allowRewardPresentation.value || isClaimInProgress) return
    if (showRewardPopup.value && !options?.allowVisiblePopup) return
    const item = targetItem || currentItem.value
    if (!item || getItemRemainingSeconds(item) > 0) return
    if (dataLayer.isPresented(item.key)) return

    isClaimInProgress = true
    try {
      // 冻结弹窗快照
      popupData.value = item.raw
      popupItem.value = item

      const result = await claimItem(item)
      if (!result.success) {
        popupData.value = null
        popupItem.value = null
        return
      }

      claimedItemKey = item.key
      dataLayer.markPresented(item.key)
      activePopupType.value = RewardPopupType.REWARD

      if (result.completionRewardData) {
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
    popupItem.value = null
  }

  /** 手动打开弹窗 */
  async function openPopup(preferredType: 'current' | 'money' | 'point' = 'current') {
    if (!allowRewardPresentation.value || !dataLayer.isRewardEnabled.value) return
    if (showRewardPopup.value) return
    clearRetryTimer()
    claimedItemKey = null
    popupItem.value = null
    await dataLayer.activateRewardFlow()
    await dataLayer.loadRewardData()

    const targetItem = preferredType === 'money'
      ? currentMoneyItem.value
      : preferredType === 'point'
        ? currentPointItem.value
        : currentItem.value

    if (!targetItem) {
      // 没有待领项，回退到完播奖励
      if (hasLoadedCompletionReward.value) {
        activePopupType.value = RewardPopupType.COMPLETION_DETAIL
        showRewardPopup.value = true
      }
      return
    }

    if (getItemRemainingSeconds(targetItem) <= 0) {
      await tryClaimAndShow(targetItem)
      return
    }

    popupData.value = targetItem.raw
    popupItem.value = targetItem
    activePopupType.value = RewardPopupType.COUNTDOWN
    showRewardPopup.value = true
  }

  function hideRewardPopup() {
    clearRetryTimer()
    showRewardPopup.value = false
    if (claimedItemKey) {
      dataLayer.markConsumed(claimedItemKey)
      claimedItemKey = null
    }
    popupItem.value = null
  }

  function setRewardPopupVisible(value: boolean) {
    if (!value) { closeRewardPopup(); return }
    void openPopup()
  }

  // ═══════════════════════════════════════════════════════════
  // 激活流程
  // ═══════════════════════════════════════════════════════════

  async function activateRewardFlow(force = false): Promise<boolean> {
    logRewardDebug('tracks.activateRewardFlow:start', {
      force,
      hasActivatedFlow,
      isTracking: isTracking.value,
      allowRewardPresentation: allowRewardPresentation.value,
      isRewardEnabled: dataLayer.isRewardEnabled.value,
      currentItemKey: currentItem.value?.key,
      pendingListLength: dataLayer.pendingList.value.length,
      watchedSeconds: watchedSeconds.value,
      currentWatchSeconds: currentWatchSeconds.value,
      courseStatus: liveCourseDetailReactive.status,
      playType: liveCourseDetailReactive.playType,
    })
    if (!force && liveCourseDetailReactive.playType === 1 && !isTracking.value) {
      logRewardDebug('tracks.activateRewardFlow:skip-tracking', {
        force,
        isTracking: isTracking.value,
        playType: liveCourseDetailReactive.playType,
      })
      return false
    }
    if (!force && hasActivatedFlow) {
      logRewardDebug('tracks.activateRewardFlow:skip-activated', {
        force,
        hasActivatedFlow,
        currentItemKey: currentItem.value?.key,
        pendingListLength: dataLayer.pendingList.value.length,
      })
      return true
    }
    const activated = await dataLayer.activateRewardFlow(force)
    // 只有数据层真正激活成功后才标记 hasActivatedFlow。
    // 场景：未开播到点/Android 自动重试恢复时，courseStatus、IM、奖励接口可能存在短暂竞态；
    // 如果第一次激活失败却提前置 true，后续 isTracking 已恢复也不会再拉取红包/积分数据，入口自然不显示。
    if (activated) {
      hasActivatedFlow = true
      activationRetryCount = 0
    } else if (!force) {
      scheduleActivationRetry('activate-failed')
    }
    logRewardDebug('tracks.activateRewardFlow:done', {
      force,
      activated,
      hasActivatedFlow,
      isRewardEnabled: dataLayer.isRewardEnabled.value,
      currentItemKey: currentItem.value?.key,
      pendingListLength: dataLayer.pendingList.value.length,
      currentWatchSeconds: currentWatchSeconds.value,
    })
    return activated
  }

  // ═══════════════════════════════════════════════════════════
  // Watchers
  // ═══════════════════════════════════════════════════════════

  // 课程切换时重置
  watch(
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.playType, liveRoomConfigReactive.roleType],
    () => {
      clearRetryTimer()
      dataLayer.resetState()
      showRewardPopup.value = false
      hasActivatedFlow = false
      redPacketEntryReported = false
      armRedPacketEntryTimeout()
      activationRetryCount = 0
      completionRewardData.value = { firstTimeViewingPoint: 0, completionPoint: 0, continuousCompletionPoint: 0, continuousCompletionDay: 0 }
      hasLoadedCompletionReward.value = false
      claimedItemKey = null
      popupData.value = null
      popupItem.value = null
      triggeredCompletionAnchorKey = ''
      completionAnchorInFlightKey = ''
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

  // 倒计时弹窗内自动领取：当弹窗处于 COUNTDOWN 状态且倒计时归零时，
  // 直接在已打开的弹窗内领取并切换为结果展示，避免关闭后再弹一次
  watch(
    () => [showRewardPopup.value, activePopupType.value, popupRemainingSeconds.value, popupItem.value?.key] as const,
    ([showing, popupType, remaining]) => {
      if (!showing || remaining > 0) return
      if (popupType !== RewardPopupType.COUNTDOWN) return
      const item = popupItem.value || currentItem.value
      if (!item) return
      void tryClaimAndShow(item, { allowVisiblePopup: true })
    },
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
  // 不使用 currentWatchSeconds（含 API 同步数据，可能虚高导致首次观看提前触发）。
  // 300 秒埋点是完播进度锚点，基于课程详情 completionTime 触发，
  // 不依赖 hbCountdown 接口是否返回 hbType=1 完播奖励项。
  // 通过 hbCountdown 返回的 watchTime（syncedWatchSeconds）判断是否已上报过，
  // 防止重新进入直播间时因 watchSec 恢复导致重复触发。
  function tryTriggerCompletionAnchor() {
    if (!isTracking.value) return
    if (!dataLayer.hasLoaded.value) return
    const target = threshold.value
    if (target <= 0) return

    // 服务端已确认的观看时长已达阈值，锚点已在之前的会话中上报过
    if (dataLayer.syncedWatchSeconds.value >= target) return

    const anchorKey = `completion-threshold:${Math.floor(target)}`
    if (triggeredCompletionAnchorKey === anchorKey) return
    if (completionAnchorInFlightKey === anchorKey) return

    const engineRemaining = Math.max(0, Math.ceil(target - watchedSeconds.value))
    if (engineRemaining <= 5) {
      completionAnchorInFlightKey = anchorKey
      console.log('[useRewardTracks] completion-anchor-triggered', {
        reason: 'engine-remaining-le-5',
        isTracking: isTracking.value,
        engineRemaining,
        watchedSeconds: watchedSeconds.value,
        syncedWatchSeconds: dataLayer.syncedWatchSeconds.value,
        threshold: threshold.value,
        anchorKey,
        anchorExtraSeconds: 300,
      })
      void flushWatchProgress(300).then((flushed) => {
        if (flushed) {
          triggeredCompletionAnchorKey = anchorKey
        }
      }).finally(() => {
        if (completionAnchorInFlightKey === anchorKey) {
          completionAnchorInFlightKey = ''
        }
      })
    }
  }

  watch(() => isTracking.value, (tracking) => {
    if (!tracking) return
    tryTriggerCompletionAnchor()
    if (allowRewardPresentation.value && hasActivatedFlow) {
      // 仅在首次激活完成后才走 resume 刷新链路。
      // 初始化阶段数据由 courseStatus watcher / handlePlaybackWarmup 统一加载，
      // 此处跳过避免冗余 force reload；真正的暂停恢复（重连、页面切回）才需要兜底同步。
      void resumeActivity('tracking-resumed')
    }
  })
  watch(
    () => [currentItem.value?.key, remainingSeconds.value] as const,
    () => { tryTriggerCompletionAnchor() },
  )
  watch(
    () => [watchedSeconds.value, threshold.value, isTracking.value] as const,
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
    // 回放切换代表播放器即将进入新的可观看链路。
    // 先清理断流/页面隐藏遗留的冻结态，避免红包/积分入口显示了但倒计时仍停在旧快照。
    isPaused.value = false
    dataLayer.resumeDataSync()
    // 强制刷新奖励数据：断流期间后端 watchTime / 已领取状态可能已变化；
    // 同时覆盖”首播异常未加载奖励列表，收到 IM 回放后仍无入口”的场景。
    // 仅此处调一次 activateRewardFlow(true)，不再通过 resumeActivity 二次 loadRewardData。
    void (async () => {
      await activateRewardFlow(true)
      if (isTracking.value && rewardResumeVersion.value === versionSnapshot) {
        // 观看会话已恢复时，仅做轻量显示恢复（不触发 loadRewardData），
        // 数据已由上方 activateRewardFlow(true) 刷新完成。
        isPaused.value = false
        dataLayer.resumeDataSync()
        rewardResumeVersion.value++
        tryTriggerCompletionAnchor()
      }
    })()

    playbackRefreshUnfreezeTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        playbackRefreshUnfreezeTimer = null
        if (isTracking.value) isPaused.value = false
        dataLayer.resumeDataSync()
        tryTriggerCompletionAnchor()
      },
      1000,
      'playback-refresh-unfreeze',
    )

    // 4 秒兜底：仅做轻量显示恢复，不再调 resumeActivity 触发二次 API 请求。
    playbackRefreshResumeTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        playbackRefreshResumeTimer = null
        if (!isTracking.value) return
        if (rewardResumeVersion.value === versionSnapshot) {
          isPaused.value = false
          dataLayer.resumeDataSync()
          rewardResumeVersion.value++
          tryTriggerCompletionAnchor()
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
            if (isTracking.value) isPaused.value = false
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
    clearRedPacketEntryTimeout()
  })

  // ═══════════════════════════════════════════════════════════
  // 暂停/恢复
  // ═══════════════════════════════════════════════════════════

  function pauseActivity() {
    frozenCurrentWatchSeconds = currentWatchSeconds.value
    isPaused.value = true
    dataLayer.pauseDataSync()
    clearRetryTimer()
  }

  function unfreezeCountdownDisplay() {
    isPaused.value = false
  }

  async function resumeActivity(reason?: string) {
    clearPlaybackRefreshTimers()
    const normalizedReason = String(reason || '').toLowerCase()

    const hadPreResumeCompletionItem = isCompletionItem(currentItem.value)
    // 恢复链路已确认观看倒计时运行，但奖励列表可能因到点开播瞬间的接口/状态竞态加载为空。
    // 只在 rewardList 为空时补拉，避免“奖励已领完但 pendingList 为空”的正常状态被强制重置。
    const hadEmptyLoadedRewardList = dataLayer.hasLoaded.value && dataLayer.rewardList.value.length === 0

    isPaused.value = false
    dataLayer.resumeDataSync()
    rewardResumeVersion.value++

    if (!dataLayer.hasLoaded.value) {
      if (
        normalizedReason.includes('init-confirmed') ||
        normalizedReason.includes('tracking-resumed') ||
        normalizedReason.includes('playback-confirmed')
      ) {
        // 首播确认/观看恢复是未开播到开播链路的确定里程碑。
        // Android 真机场景下，前 3 次激活重试可能都发生在 courseStatus 仍是未开播时；
        // 此处只在这些收敛入口重置重试窗口，避免播放已确认后奖励入口仍没有后续激活机会。
        activationRetryCount = 0
        clearRetryTimer()
      }
      await activateRewardFlow()
      if (hadPreResumeCompletionItem) tryTriggerCompletionAnchor()
      return
    }

    const shouldSync = normalizedReason.includes('page-show')
      || normalizedReason.includes('audio-end')
      || normalizedReason.includes('network-up')
      || normalizedReason.includes('init-confirmed')
      || normalizedReason.includes('tracking-resumed')
      || normalizedReason.includes('playback-confirmed')
      || normalizedReason.includes('playback-refreshed-fallback')

    if (shouldSync || hadEmptyLoadedRewardList) {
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
    redPacketRemainingSeconds,
    pointsRemainingSeconds,
    popupRemainingSeconds,

    // 入口
    showRewardEntry,
    showRedPacketEntry,
    showPointsEntry,
    redPacketEntryLabel,
    pointsEntryLabel,
    hasPendingMoneyReward: computed(() => !!currentMoneyItem.value),
    hasPendingPointReward: computed(() => !!currentPointItem.value),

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
    isPaused,
  }
}

export type UseRewardTracksReturn = ReturnType<typeof useRewardTracks>
