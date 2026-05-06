/**
 * @module pages/index/hooks/useRewardTracks
 * @description 红包/积分双轨道 + 弹窗协调器
 *
 * 设计：
 * - 积分轨道：管理 point>0 的奖励项，独立倒计时、独立入口
 * - 红包轨道：管理 money>0 的奖励项，独立倒计时、独立入口
 * - 协调器：当两条轨道在同一时间节点都有待领奖励时，弹出合并弹窗
 *
 * 数据来源统一为 hbCountdown API（通过 useRewardData）。
 * 完播奖励（hbType=1）合并到此流程中，不再独立调用 videoCompletion。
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
import { HbType, RewardPopupType, TrackType } from './rewardTypes'
import type { RewardTrackItem, RewardClaimResult } from './rewardTypes'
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

/** 获取轨道项的有效目标时间（秒） */
function getEffectiveTarget(item: RewardTrackItem | null, completionThreshold: number): number {
  if (!item) return 0
  return item.raw.hbType === HbType.COMPLETION ? completionThreshold : item.raw.hbReceiveTime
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
  flushWatchProgress: () => Promise<void>
  rewardPopupBlocked: Ref<boolean>
  /** 数据层实例 */
  dataLayer: UseRewardDataReturn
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
  } = options

  const eventBus = useEventBus()

  // ─── 弹窗状态 ───
  const showRewardPopup = ref(false)
  const activePopupType = ref<RewardPopupType>(RewardPopupType.RED_PACKET)
  const completionRewardData = ref<CompletionRewardData>({
    firstTimeViewingPoint: 0,
    completionPoint: 0,
    continuousCompletionPoint: 0,
    continuousCompletionDay: 0,
  })
  const hasLoadedCompletionReward = ref(false)

  // ─── 暂停冻结 ───
  let isPausedForPageHide = false
  let frozenCurrentWatchSeconds = 0
  let frozenRpRemaining = 0
  let frozenPtRemaining = 0

  // ─── 会话守卫 ───
  const hasRedPacketCountdownExpiredInSession = ref(false)
  const hasPointsCountdownExpiredInSession = ref(false)
  let nextTimerId: TimerId | null = null
  let hasActivatedFlow = false
  let claimDebounceTimer: TimerId | null = null

  // ─── 弹窗已领取追踪（区分"已领取"和"仅倒计时预览"） ───
  let claimedRedPacketKey: string | null = null
  let claimedPointsKey: string | null = null
  let isClaimInProgress = false
  const rewardResumeVersion = ref(0)

  // ═══════════════════════════════════════════════════════════
  // 观看时间计算
  // ═══════════════════════════════════════════════════════════

  const currentWatchSeconds = computed(() => {
    if (isPausedForPageHide) return frozenCurrentWatchSeconds

    // watchedSeconds 已通过 engine.restoreProgress(watchSec) 包含基线，
    // 使用 max() 取最大值即可，加法会导致基线被重复计算（退出重进时时间 x2）
    return Math.max(
      Number(dataLayer.syncedWatchSeconds.value || 0),
      Number(liveCourseDetailReactive.watchSec || 0),
      Number(watchedSeconds.value || 0),
    )
  })

  // ═══════════════════════════════════════════════════════════
  // 轨道当前项
  // ═══════════════════════════════════════════════════════════

  /** 积分轨道当前项（最早未领取的积分奖励） */
  const currentPointsItem = computed<RewardTrackItem | null>(() => {
    return dataLayer.pointsList.value[0] || null
  })

  /** 红包轨道当前项（最早未领取的红包奖励） */
  const currentRedPacketItem = computed<RewardTrackItem | null>(() => {
    return dataLayer.redPacketList.value[0] || null
  })

  // ═══════════════════════════════════════════════════════════
  // 倒计时
  // ═══════════════════════════════════════════════════════════

  const threshold = computed(() => dataLayer.completionThreshold.value)

  /** 红包轨道剩余秒数 */
  const redPacketRemainingSeconds = computed(() => {
    const target = getEffectiveTarget(currentRedPacketItem.value, threshold.value)
    return Math.max(0, Math.ceil(target - currentWatchSeconds.value))
  })

  /** 积分轨道剩余秒数 */
  const pointsRemainingSeconds = computed(() => {
    const target = getEffectiveTarget(currentPointsItem.value, threshold.value)
    return Math.max(0, Math.ceil(target - currentWatchSeconds.value))
  })

  // ═══════════════════════════════════════════════════════════
  // 入口显示
  // ═══════════════════════════════════════════════════════════

  const hasAnyRemainingReward = computed(() => {
    return dataLayer.pointsList.value.length > 0 || dataLayer.redPacketList.value.length > 0
  })

  const showWatchingRewardEntry = computed(() => {
    if (!allowRewardPresentation.value) return false
    if (currentWatchSeconds.value <= 0) return false
    if (!dataLayer.isRewardEnabled.value) return false
    return hasAnyRemainingReward.value
  })

  const showRedPacketEntry = computed(() => {
    return showWatchingRewardEntry.value && !!currentRedPacketItem.value
  })

  const showPointsEntry = computed(() => {
    return showWatchingRewardEntry.value && !!currentPointsItem.value
  })

  const redPacketEntryLabel = computed(() => {
    const item = currentRedPacketItem.value
    if (!item) return '红包'
    if (redPacketRemainingSeconds.value > 0) return formatCountdownLabel(redPacketRemainingSeconds.value)
    return '拆红包'
  })

  const pointsEntryLabel = computed(() => {
    const item = currentPointsItem.value
    if (!item) return '积分'
    if (pointsRemainingSeconds.value > 0) return formatCountdownLabel(pointsRemainingSeconds.value)
    return '领取'
  })

  // ═══════════════════════════════════════════════════════════
  // 状态文案
  // ═══════════════════════════════════════════════════════════

  const redPacketStatusTitle = computed(() => {
    if (!currentRedPacketItem.value) return '观看奖励'
    if (redPacketRemainingSeconds.value > 0) return currentRedPacketItem.value.raw.money > 0 ? '红包解锁中' : '积分解锁中'
    return currentRedPacketItem.value.raw.money > 0 ? '红包已到账' : '积分已到账'
  })

  const redPacketStatusText = computed(() => {
    if (!currentRedPacketItem.value) return '当前暂无可领取的观看奖励'
    if (redPacketRemainingSeconds.value > 0) {
      return currentRedPacketItem.value.raw.money > 0
        ? `继续观看 ${formatRemainingDuration(redPacketRemainingSeconds.value)}后，红包将自动发放`
        : `继续观看 ${formatRemainingDuration(redPacketRemainingSeconds.value)}后，积分奖励将自动发放`
    }
    return currentRedPacketItem.value.raw.money > 0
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
          // 所有完播项从显示列表移除（videoCompletion 返回聚合数据，单项无需保留）
          dataLayer.markServerReceivedBatch(i => i.hbType === HbType.COMPLETION)
          dataLayer.markIssuedBatch(i => i.hbType === HbType.COMPLETION)
          // 完播后 5 分钟定时兜底刷新（不依赖 watchedSeconds 继续增长）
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
  // 自动发放 & 弹窗协调
  // ═══════════════════════════════════════════════════════════

  function clearNextTimer() {
    if (nextTimerId) {
      globalTimerRegistry.clearTimeout(nextTimerId)
      nextTimerId = null
    }
  }

  function clearClaimDebounce() {
    if (claimDebounceTimer) {
      globalTimerRegistry.clearTimeout(claimDebounceTimer)
      claimDebounceTimer = null
    }
  }

  /** 尝试领取并弹出奖励弹窗（互斥锁防止并发） */
  async function tryClaimAndShowPopup(trackType: TrackType) {
    if (!allowRewardPresentation.value || isClaimInProgress) return
    isClaimInProgress = true
    try {
      await _tryClaimAndShowPopupInner(trackType)
    } finally {
      isClaimInProgress = false
    }
  }

  async function _tryClaimAndShowPopupInner(trackType: TrackType) {
    const redPacketReady = currentRedPacketItem.value && redPacketRemainingSeconds.value <= 0
    const pointsReady = currentPointsItem.value && pointsRemainingSeconds.value <= 0

    // 判断是否为同一时间节点（hbReceiveTime 相同或均为完播类型）
    const redPacketTime = redPacketReady ? getEffectiveTarget(currentRedPacketItem.value, threshold.value) : -1
    const pointsTime = pointsReady ? getEffectiveTarget(currentPointsItem.value, threshold.value) : -1
    const sameTimeNode = redPacketReady && pointsReady && Math.abs(redPacketTime - pointsTime) < 5

    if (trackType === TrackType.RED_PACKET && !redPacketReady) return
    if (trackType === TrackType.POINTS && !pointsReady) return

    // 检查弹窗阻塞
    if (rewardPopupBlocked.value) {
      // 延迟重试
      const key = trackType === TrackType.RED_PACKET
        ? currentRedPacketItem.value?.key
        : currentPointsItem.value?.key
      if (key && !dataLayer.isPresented(key)) {
        nextTimerId = nextTimerId || globalTimerRegistry.setTimeout(
          TimerNamespace.ROOM,
          () => {
            nextTimerId = null
            if (!rewardPopupBlocked.value && !isClaimInProgress) {
              void tryClaimAndShowPopup(trackType)
            }
          },
          500,
          'delayed-reward-popup',
        )
      }
      return
    }

    // 领取 + 弹窗
    if (sameTimeNode) {
      // 合并弹窗：领取两端的奖励
      activePopupType.value = RewardPopupType.COMBINED
      const rpItem = currentRedPacketItem.value!
      const ptItem = currentPointsItem.value!
      dataLayer.markPresented(rpItem.key)
      dataLayer.markPresented(ptItem.key)

      const rpResult = await claimItem(rpItem)
      if (!rpResult.success) return

      claimedRedPacketKey = rpItem.key
      claimedPointsKey = ptItem.key

      // 如果积分项与红包项是同一条数据（hbType=1 或 hbType=2 同时有 money 和 point），
      // 不需要重复领取
      if (rpItem.sourceIndex !== ptItem.sourceIndex) {
        await claimItem(ptItem)
      }

      showRewardPopup.value = true
      if (hasLoadedCompletionReward.value) {
        activePopupType.value = RewardPopupType.COMPLETION_DETAIL
      }
    } else if (trackType === TrackType.RED_PACKET && redPacketReady) {
      activePopupType.value = RewardPopupType.RED_PACKET
      const item = currentRedPacketItem.value!
      if (dataLayer.isPresented(item.key)) return
      dataLayer.markPresented(item.key)
      const result = await claimItem(item)
      if (!result.success) return
      claimedRedPacketKey = item.key
      showRewardPopup.value = true
      if (hasLoadedCompletionReward.value) {
        activePopupType.value = RewardPopupType.COMPLETION_DETAIL
      }
    } else if (trackType === TrackType.POINTS && pointsReady) {
      activePopupType.value = RewardPopupType.POINTS
      const item = currentPointsItem.value!
      if (dataLayer.isPresented(item.key)) return
      dataLayer.markPresented(item.key)
      const result = await claimItem(item)
      if (!result.success) return
      claimedPointsKey = item.key
      showRewardPopup.value = true
      if (hasLoadedCompletionReward.value) {
        activePopupType.value = RewardPopupType.COMPLETION_DETAIL
      }
    }
  }

  /** 关闭弹窗，推进轨道指针（仅消费已领取的项） */
  function closeRewardPopup() {
    clearNextTimer()
    showRewardPopup.value = false

    // 仅消费本次弹窗中实际已领取的项，倒计时预览关闭时不消费
    if (claimedRedPacketKey) {
      dataLayer.markConsumed(claimedRedPacketKey)
      claimedRedPacketKey = null
    }
    if (claimedPointsKey) {
      dataLayer.markConsumed(claimedPointsKey)
      claimedPointsKey = null
    }

    // 指针通过 computed 自动推进（列表过滤掉 consumed 的项）
  }
  async function openRedPacketPopup() {
    if (!allowRewardPresentation.value || !dataLayer.isRewardEnabled.value) return
    clearNextTimer()
    claimedRedPacketKey = null
    claimedPointsKey = null
    await dataLayer.activateRewardFlow()
    await dataLayer.loadRewardData()

    if (!currentRedPacketItem.value) return

    if (redPacketRemainingSeconds.value <= 0) {
      await tryClaimAndShowPopup(TrackType.RED_PACKET)
      return
    }

    activePopupType.value = RewardPopupType.RED_PACKET
    showRewardPopup.value = true
  }

  /** 手动打开积分弹窗 */
  async function openPointsPopup() {
    if (!allowRewardPresentation.value || !dataLayer.isRewardEnabled.value) return
    clearNextTimer()
    claimedRedPacketKey = null
    claimedPointsKey = null
    await dataLayer.activateRewardFlow()
    await dataLayer.loadRewardData()

    if (!currentPointsItem.value) {
      // 回退到完播奖励弹窗
      if (hasLoadedCompletionReward.value) {
        activePopupType.value = RewardPopupType.COMPLETION_DETAIL
        showRewardPopup.value = true
      }
      return
    }

    if (pointsRemainingSeconds.value <= 0) {
      await tryClaimAndShowPopup(TrackType.POINTS)
      return
    }

    activePopupType.value = RewardPopupType.POINTS
    showRewardPopup.value = true
  }

  function hideRewardPopup() {
    clearNextTimer()
    showRewardPopup.value = false
  }

  function setRewardPopupVisible(value: boolean) {
    if (!value) { closeRewardPopup(); return }
    void openRedPacketPopup()
  }

  // ═══════════════════════════════════════════════════════════
  // 激活流程
  // ═══════════════════════════════════════════════════════════

  async function activateRewardFlow(force = false) {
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
      hasRedPacketCountdownExpiredInSession.value = false
      hasPointsCountdownExpiredInSession.value = false
      claimedRedPacketKey = null
      claimedPointsKey = null
      hasTriggeredCompletionAnchor = false
    },
    { immediate: true },
  )

  // 倒计时零点守卫：红包轨道
  watch(
    () => redPacketRemainingSeconds.value,
    (cur, prev) => {
      if (prev > 0 && cur <= 0) hasRedPacketCountdownExpiredInSession.value = true
    },
  )

  // 倒计时零点守卫：积分轨道
  watch(
    () => pointsRemainingSeconds.value,
    (cur, prev) => {
      if (prev > 0 && cur <= 0) hasPointsCountdownExpiredInSession.value = true
    },
  )

  // 完播锚点补偿：倒计时剩余 ≤5s 时提前上报观看进度
  let hasTriggeredCompletionAnchor = false

  watch(
    () => [redPacketRemainingSeconds.value, pointsRemainingSeconds.value] as const,
    ([rpRemain, ptRemain], [prevRpRemain, prevPtRemain]) => {
      if (hasTriggeredCompletionAnchor) return

      const rpIsCompletion = currentRedPacketItem.value?.raw.hbType === HbType.COMPLETION
      const ptIsCompletion = currentPointsItem.value?.raw.hbType === HbType.COMPLETION

      if (rpIsCompletion && prevRpRemain > 5 && rpRemain <= 5 && rpRemain > 0) {
        hasTriggeredCompletionAnchor = true
        void flushWatchProgress()
        return
      }
      if (ptIsCompletion && prevPtRemain > 5 && ptRemain <= 5 && ptRemain > 0) {
        hasTriggeredCompletionAnchor = true
        void flushWatchProgress()
      }
    },
  )

  // 统一自动发放 watcher（合并原红包/积分两个独立 watcher，消除时序竞态）
  watch(
    () => [
      currentRedPacketItem.value?.key,
      currentPointsItem.value?.key,
      redPacketRemainingSeconds.value,
      pointsRemainingSeconds.value,
      rewardPopupBlocked.value,
      allowRewardPresentation.value,
    ] as const,
    ([rpKey, ptKey, rpRemaining, ptRemaining, blocked, allowed]) => {
      if (!allowed || blocked) return
      if (currentWatchSeconds.value <= 0) return

      const rpReady = !!rpKey && rpRemaining <= 0
      const ptReady = !!ptKey && ptRemaining <= 0

      // 两条轨道都 ready → 直接合并领取
      if (rpReady && ptReady) {
        clearClaimDebounce()
        const rpPresented = rpKey ? dataLayer.isPresented(rpKey) : false
        const ptPresented = ptKey ? dataLayer.isPresented(ptKey) : false
        if (!rpPresented || !ptPresented) {
          void tryClaimAndShowPopup(TrackType.RED_PACKET)
          return
        }
      }

      // 单轨道 ready，另一条轨道 remaining <= 2 → 延迟等待合并
      if (rpReady && rpKey && !dataLayer.isPresented(rpKey) && !ptReady && ptKey && ptRemaining <= 2) {
        if (!claimDebounceTimer) {
          claimDebounceTimer = globalTimerRegistry.setTimeout(
            TimerNamespace.ROOM,
            () => { claimDebounceTimer = null; void tryClaimAndShowPopup(TrackType.RED_PACKET) },
            1500,
            'claim-debounce',
          )
        }
        return
      }
      if (ptReady && ptKey && !dataLayer.isPresented(ptKey) && !rpReady && rpKey && rpRemaining <= 2) {
        if (!claimDebounceTimer) {
          claimDebounceTimer = globalTimerRegistry.setTimeout(
            TimerNamespace.ROOM,
            () => { claimDebounceTimer = null; void tryClaimAndShowPopup(TrackType.POINTS) },
            1500,
            'claim-debounce',
          )
        }
        return
      }

      clearClaimDebounce()

      // 单轨道 ready，另一条不接近 → 直接领取（含会话守卫）
      if (rpReady && rpKey && !dataLayer.isPresented(rpKey)) {
        if (!hasRedPacketCountdownExpiredInSession.value) {
          const target = getEffectiveTarget(currentRedPacketItem.value, threshold.value)
          if (target > 0) return
        }
        void tryClaimAndShowPopup(TrackType.RED_PACKET)
      }
      if (ptReady && ptKey && !dataLayer.isPresented(ptKey)) {
        if (!hasPointsCountdownExpiredInSession.value) {
          const target = getEffectiveTarget(currentPointsItem.value, threshold.value)
          if (target > 0) return
        }
        void tryClaimAndShowPopup(TrackType.POINTS)
      }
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

  // 回放切换：仅解冻显示，完整恢复由 resumePlaybackRelatedActivities('init-confirmed') 触发
  function handlePlaybackRefreshed() {
    setTimeout(() => {
      isPausedForPageHide = false
      dataLayer.resumeDataSync()
    }, 1000)
  }

  eventBus.on(InteractionEvents.RED_PACKET, handleRedPacketPush)
  eventBus.on(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed)

  // hasLivePlayback 变为 1 时：仅解冻显示，不无条件激活奖励流程
  // 避免未开播时倒计时基于过期 watchSec 启动（Issue 7）
  watch(
    () => liveCourseDetailReactive.hasLivePlayback,
    (newVal, oldVal) => {
      if (newVal !== oldVal && oldVal !== undefined && newVal === 1) {
        setTimeout(() => {
          isPausedForPageHide = false
          dataLayer.resumeDataSync()
        }, 1000)
      }
    },
  )

  // 允许展示状态
  watch(
    () => allowRewardPresentation.value,
    (allowed) => {
      if (!allowed) hideRewardPopup()
    },
  )

  onBeforeUnmount(() => {
    eventBus.off(InteractionEvents.RED_PACKET, handleRedPacketPush)
    eventBus.off(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed)
    clearNextTimer()
    clearClaimDebounce()
  })

  // ═══════════════════════════════════════════════════════════
  // 暂停/恢复
  // ═══════════════════════════════════════════════════════════

  function pauseActivity() {
    frozenCurrentWatchSeconds = currentWatchSeconds.value
    frozenRpRemaining = redPacketRemainingSeconds.value
    frozenPtRemaining = pointsRemainingSeconds.value
    isPausedForPageHide = true
    dataLayer.pauseDataSync()
    clearNextTimer()
    clearClaimDebounce()
  }

  /** 仅解冻倒计时显示，不执行完整恢复流程 */
  function unfreezeCountdownDisplay() {
    isPausedForPageHide = false
  }

  async function resumeActivity(reason?: string) {
    // 暂停前是否有 COMPLETION 类型的项（用于锚点补偿判断）
    const hadPreResumeCompletionItem =
      currentRedPacketItem.value?.raw.hbType === HbType.COMPLETION
      || currentPointsItem.value?.raw.hbType === HbType.COMPLETION

    isPausedForPageHide = false
    dataLayer.resumeDataSync()
    rewardResumeVersion.value++

    if (!dataLayer.hasLoaded.value) {
      await activateRewardFlow()
      // 锚点补偿：暂停期间 remaining 可能已跨过 5s 阈值或直接到 0
      if (!hasTriggeredCompletionAnchor && hadPreResumeCompletionItem) {
        const rpRemain = redPacketRemainingSeconds.value
        const ptRemain = pointsRemainingSeconds.value
        if (rpRemain <= 5 || ptRemain <= 5) {
          hasTriggeredCompletionAnchor = true
          void flushWatchProgress()
        }
      }
      return
    }

    const normalizedReason = String(reason || '').toLowerCase()
    const shouldSync = normalizedReason.includes('page-show')
      || normalizedReason.includes('audio-end')
      || normalizedReason.includes('network-up')
      || normalizedReason.includes('init-confirmed') // 回放确认后也刷新数据

    if (shouldSync) {
      const wasPopupVisible = showRewardPopup.value
      claimedRedPacketKey = null
      claimedPointsKey = null
      await dataLayer.loadRewardData(true)
      if (wasPopupVisible) showRewardPopup.value = true
    }

    // 锚点补偿：暂停前 remaining 在 (0,5] 或暂停后直接跳到 0
    if (!hasTriggeredCompletionAnchor && hadPreResumeCompletionItem) {
      const rpRemain = redPacketRemainingSeconds.value
      const ptRemain = pointsRemainingSeconds.value
      if (rpRemain <= 5 || ptRemain <= 5) {
        hasTriggeredCompletionAnchor = true
        void flushWatchProgress()
      }
    }
  }

  // ═══════════════════════════════════════════════════════════
  // 导出
  // ═══════════════════════════════════════════════════════════

  return {
    // 轨道当前项
    currentRedPacketItem,
    currentPointsItem,

    // 倒计时
    redPacketRemainingSeconds,
    pointsRemainingSeconds,

    // 入口
    showRedPacketEntry,
    showPointsEntry,
    showWatchingRewardEntry,
    redPacketEntryLabel,
    pointsEntryLabel,
    hasPendingMoneyReward: computed(() => !!currentRedPacketItem.value),
    hasPendingPointReward: computed(() => !!currentPointsItem.value),

    // 状态文案
    redPacketStatusTitle,
    redPacketStatusText,

    // 弹窗
    showRewardPopup,
    activePopupType,
    completionRewardData,
    hasLoadedCompletionReward,
    isRedPacketLoading: computed(() => dataLayer.isRewardLoading.value),

    // 操作
    openRedPacketPopup,
    openPointsPopup,
    closeRewardPopup,
    hideRewardPopup,
    setRewardPopupVisible,
    consumeCurrentRedPacket: closeRewardPopup,
    activateRewardFlow,
    pauseActivity,
    resumeActivity,
    unfreezeCountdownDisplay,
    rewardResumeVersion,

    // 数据层代理
    redPacketData: computed(() => currentRedPacketItem.value?.raw || null),
    pointsItemData: computed(() => currentPointsItem.value?.raw || null),
  }
}

export type UseRewardTracksReturn = ReturnType<typeof useRewardTracks>
