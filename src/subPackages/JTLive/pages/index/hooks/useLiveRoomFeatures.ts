/**
 * @module pages/index/hooks/useLiveRoomFeatures
 * @description 直播间附属能力装配层 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间附属能力装配层，统一接线商品、领券、红包、积分提示、答题、完播奖励等房间特性。
 * 让页面总装配 Hook 只保留页面编排职责，降低页面复杂度。
 *
 * @features
 * - 商品能力：商品入口、推荐商品、商品推送、商品详情跳转
 * - 优惠券能力：优惠券列表、场控推券、领取状态
 * - 红包能力：观看奖励倒计时、自动发放、状态展示
 * - 积分通知：积分变动实时提示
 * - 答题能力：答题入口、答题弹窗、答题结果、答题奖励
 * - 签到能力：直播间签到、签到奖励
 * - 完播奖励：观看完成后的积分奖励
 * - 系统消息：系统弹窗通知、回放生成通知
 * - 弹窗互斥：统一管理业务弹层显隐，避免弹层并存
 *
 * @example
 * ```typescript
 * const features = useLiveRoomFeatures({
 *   courseStatus,
 *   isCourseEnded,
 *   watchedSeconds,
 *   isMediaCompleted,
 *   liveSystemVarReactive,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 *   flushWatchProgress,
 *   sendComment,
 * })
 *
 * // 使用商品能力
 * features.openStorePopup()
 *
 * // 使用红包能力
 * features.openRedPacketPopup()
 * ```
 */

import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import type { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import type { JTLiveCourseDetail, JTLiveRoomConfig, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import { useLiveAnswer } from './useLiveAnswer'
import { useLiveCheckIn } from './useLiveCheckIn'
import { useCompletionReward } from './useCompletionReward'
import { useLiveCoupon } from './useLiveCoupon'
import { useLiveLottery } from './useLiveLottery'
import { useLiveActivityRedPacket } from './useLiveActivityRedPacket'
import { useLivePointsNotice } from './useLivePointsNotice'
import { useLiveRedPacket } from './useLiveRedPacket'
import { useLiveStore } from './useLiveStore'
import { useLiveSystemMessage } from './useLiveSystemMessage'
import { useLiveWelfare } from './useLiveWelfare'

interface UseLiveRoomFeaturesOptions {
  courseStatus: Ref<CourseStatusEnum>
  isCourseEnded: Ref<boolean>
  watchedSeconds: Ref<number>
  isMediaCompleted: Ref<boolean>
  /** 引擎是否在有效计时中 */
  isTracking: Ref<boolean>
  liveSystemVarReactive: JTLiveSystemVar
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  flushWatchProgress: () => Promise<void>
  sendComment: (content: string) => Promise<void>
}

/**
 * 直播间附属能力装配层。
 *
 * @description
 * 统一接线商品、领券、红包、积分提示、答题、完播奖励等房间特性，
 * 让页面总装配 Hook 只保留页面编排职责。
 */
export function useLiveRoomFeatures(options: UseLiveRoomFeaturesOptions) {
  const {
    courseStatus,
    isCourseEnded,
    watchedSeconds,
    isMediaCompleted,
    isTracking,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
    sendComment,
  } = options

  const liveStore = useLiveStore(liveCourseDetailReactive, liveSystemVarReactive, watchedSeconds, courseStatus)
  // ✅ 传入 courseStatus，用于状态守卫判断
  const liveCoupon = useLiveCoupon(liveCourseDetailReactive, courseStatus)
  const showSystemPopupBridge = ref(false)
  const showPointsNoticeBridge = ref(false)
  const showRedPacketPopupBridge = ref(false)
  const showLotteryPopupBridge = ref(false)
  const showWelfarePopupBridge = ref(false)
  const isCheckInAllSuccessBridge = ref(liveCourseDetailReactive.frontSignIn !== 1)
  const hasPlaybackWarmupPassed = ref(false)
  const rewardPresentationUnlocked = ref(false)

  const isTrueLiveRewardScene = computed(() => {
    return liveCourseDetailReactive.playType === 1
      && liveCourseDetailReactive.hasLivePlayback !== 1
  })
  const rewardWatchBaselineSeconds = ref(0)

  const allowRewardPresentation = computed(() => {
    return !isTrueLiveRewardScene.value || rewardPresentationUnlocked.value
  })
  const rewardWatchSeconds = computed(() => {
    if (!isTrueLiveRewardScene.value) {
      return watchedSeconds.value
    }

    return Math.max(0, Number(watchedSeconds.value || 0) - rewardWatchBaselineSeconds.value)
  })

  watch(
    () => [
      liveCourseDetailReactive.id,
      liveCourseDetailReactive.playType,
      liveCourseDetailReactive.hasLivePlayback,
    ] as const,
    () => {
      rewardPresentationUnlocked.value = !isTrueLiveRewardScene.value
      rewardWatchBaselineSeconds.value = 0
    },
    { immediate: true },
  )

  watch(
    () => isTracking.value,
    (tracking) => {
      if (!tracking || !isTrueLiveRewardScene.value || rewardPresentationUnlocked.value) {
        return
      }

      rewardPresentationUnlocked.value = true
      rewardWatchBaselineSeconds.value = Number(watchedSeconds.value || 0)
      console.log('[useLiveRoomFeatures] 真实播放已确认，开放奖励展示/领取链路')
    },
    { immediate: true },
  )

  const completionReward = useCompletionReward({
    allowRewardPresentation,
    ignoreHistoricalRewardProgress: isTrueLiveRewardScene,
    courseStatus,
    isCourseEnded,
    isMediaCompleted,
    watchedSeconds: rewardWatchSeconds,
    isTracking,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
  })

  const liveAnswer = useLiveAnswer({
    courseStatus,
    isCourseEnded,
    isCheckInAllSuccess: isCheckInAllSuccessBridge,
    watchedSeconds,
    isMediaCompleted,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
  })

  const checkInPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || completionReward.showRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
      || showRedPacketPopupBridge.value
      || showLotteryPopupBridge.value
      || showWelfarePopupBridge.value
  })

  const liveCheckIn = useLiveCheckIn({
    watchedSeconds,
    blocked: checkInPopupBlocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
  })

  watch(
    () => liveCheckIn.isCheckInAllSuccess.value,
    (value) => {
      isCheckInAllSuccessBridge.value = value
    },
    { immediate: true },
  )

  const redPacketPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || completionReward.showRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
      || liveCheckIn.showCheckInPopup.value
      || showLotteryPopupBridge.value
      || showWelfarePopupBridge.value
  })

  // 延迟绑定：livePointsNotice 在 liveRedPacket 之后创建，
  // 但 ensureCompletionReward 是异步回调，执行时已绑定完毕
  let markRewardAsPresented: (() => void) | null = null
  let dismissPointsNotices: (() => void) | null = null

  const liveRedPacket = useLiveRedPacket({
    allowRewardPresentation,
    ignoreHistoricalRewardProgress: isTrueLiveRewardScene,
    courseStatus,
    isCourseEnded,
    watchedSeconds: rewardWatchSeconds,
    isTracking,
    rewardPopupBlocked: redPacketPopupBlocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    liveSystemVarReactive,
    flushWatchProgress,
    ensureCompletionReward: async () => {
      // 先标记抑制积分通知，避免红包弹窗和积分弹窗同时出现
      markRewardAsPresented?.()
      // ✅ 修复：传入 fromCountdownFinish 绕过 effectiveMediaCompleted 检查
      // hbType=1 完播红包触发时，useLiveRedPacket 已确认观看达标，
      // 但 useCompletionReward 的 currentWatchSeconds 可能因计算差异尚未追上，
      // 导致 loadCompletionReward 被跳过 → hasLoadedReward 不更新 → showRewardEntry 误显
      return completionReward.loadCompletionReward({ fromCountdownFinish: true, presentationHandled: true })
    },
  })

  watch(
    () => liveCourseDetailReactive.id,
    () => {
      hasPlaybackWarmupPassed.value = false
    },
    { immediate: true },
  )

  // 直播→回放切换时课程 ID 不变，需额外监听 hasLivePlayback 以重置预热
  // ✅ 修复：回放切换后主动激活红包流程，避免因 timeupdate 延迟导致入口不显示
  watch(
    () => liveCourseDetailReactive.hasLivePlayback,
    (newVal, oldVal) => {
      console.log('[useLiveRoomFeatures] hasLivePlayback watcher 触发:', {
        newVal,
        oldVal,
        willActivate: newVal !== oldVal && oldVal !== undefined && newVal === 1,
      })

      if (newVal !== oldVal && oldVal !== undefined) {
        hasPlaybackWarmupPassed.value = false

        // 回放切换（从 0 变为 1）时，延迟激活红包流程
        // 延迟 1 秒等待播放器重建完成并开始播放
        if (newVal === 1) {
          setTimeout(() => {
            // ✅ 诊断日志：检查激活前的状态
            console.log('[useLiveRoomFeatures] 回放切换后激活红包流程，状态诊断:', {
              courseStatus: courseStatus.value,
              isCourseEnded: isCourseEnded.value,
              watchedSeconds: watchedSeconds.value,
              rewardWatchSeconds: rewardWatchSeconds.value,
              isTrueLiveRewardScene: isTrueLiveRewardScene.value,
              allowRewardPresentation: allowRewardPresentation.value,
              roleType: liveRoomConfigReactive.roleType,
              courseId: liveCourseDetailReactive.id,
            })
            void liveRedPacket.activateRedPacketFlow(true)
          }, 1000)
        }
      }
    },
  )

  watch(
    () => liveRedPacket.showRedPacketPopup.value,
    (value) => {
      showRedPacketPopupBridge.value = value
    },
    { immediate: true },
  )

  const pointsNoticeBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveRedPacket.showRedPacketPopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || completionReward.showRewardPopup.value
      || showSystemPopupBridge.value
      || liveCheckIn.showCheckInPopup.value
      || showLotteryPopupBridge.value
      || showWelfarePopupBridge.value
  })

  const livePointsNotice = useLivePointsNotice({
    allowRewardPresentation,
    rewardData: completionReward.rewardData,
    hasLoadedReward: completionReward.hasLoadedReward,
    blocked: pointsNoticeBlocked,
    liveCourseDetailReactive,
    showState: showPointsNoticeBridge,
  })

  // 延迟绑定积分通知抑制方法
  markRewardAsPresented = livePointsNotice.markRewardAsPresented
  dismissPointsNotices = livePointsNotice.dismissPointsNotice

  const lotteryPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveRedPacket.showRedPacketPopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || completionReward.showRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
      || liveCheckIn.showCheckInPopup.value
      || showWelfarePopupBridge.value
  })

  const liveLottery = useLiveLottery({
    popupBlocked: lotteryPopupBlocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    courseStatus,
  })

  const liveActivityRedPacket = useLiveActivityRedPacket({
    courseStatus,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
  })

  watch(
    () => liveLottery.showLotteryPopup.value,
    (value) => {
      showLotteryPopupBridge.value = value
    },
    { immediate: true },
  )

  const welfarePopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveRedPacket.showRedPacketPopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || completionReward.showRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
      || liveCheckIn.showCheckInPopup.value
      || showLotteryPopupBridge.value
  })

  const liveWelfare = useLiveWelfare({
    courseStatus,
    popupBlocked: welfarePopupBlocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    sendComment,
  })

  watch(
    () => liveWelfare.showWelfarePopup.value,
    (value) => {
      showWelfarePopupBridge.value = value
    },
    { immediate: true },
  )

  const systemPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveRedPacket.showRedPacketPopup.value
      || liveLottery.showLotteryPopup.value
      || liveWelfare.showWelfarePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || completionReward.showRewardPopup.value
      || showPointsNoticeBridge.value
      || liveCheckIn.showCheckInPopup.value
  })

  const liveSystemMessage = useLiveSystemMessage({
    blocked: systemPopupBlocked,
  })

  watch(
    () => liveSystemMessage.showSystemPopup.value,
    (value) => {
      showSystemPopupBridge.value = value
    },
    { immediate: true },
  )

  const featureOverlayVisible = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveRedPacket.showRedPacketPopup.value
      || liveLottery.showLotteryPopup.value
      || liveWelfare.showWelfarePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || completionReward.showRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
      || liveCheckIn.showCheckInPopup.value
  })

  const canAutoOpenAnswerPopup = computed(() => {
    // 自动弹题仍然走状态驱动，但要让位给其他业务弹层，避免多个弹层抢占焦点。
    return liveAnswer.shouldAutoOpenAnswerPopup.value && !featureOverlayVisible.value
  })

  type OverlayName =
    | 'store'
    | 'coupon'
    | 'redPacket'
    | 'checkIn'
    | 'answer'
    | 'answerResult'
    | 'answerReward'
    | 'reward'
    | 'system'
    | 'pointsNotice'
    | 'lottery'
    | 'welfare'

  /**
   * 统一收口业务弹层显隐，避免多条页面私有链路各自改 ref 导致弹层并存。
   */
  function hideFeatureOverlays(preserve?: OverlayName) {
    liveStore.closeGoodsPushPopup()

    if (preserve !== 'store') {
      liveStore.closeStorePopup()
    }

    if (preserve !== 'coupon') {
      liveCoupon.closeCouponPopup()
      liveCoupon.closeCouponIssuePopup()
    }

    if (preserve !== 'redPacket') {
      liveRedPacket.hideRedPacketPopup()
    }

    if (preserve !== 'lottery') {
      liveLottery.closeLotteryPopup()
    }

    if (preserve !== 'welfare') {
      liveWelfare.closeWelfarePopup()
    }

    if (preserve !== 'checkIn') {
      liveCheckIn.setCheckInPopupVisible(false)
    }

    if (preserve !== 'answer') {
      liveAnswer.closeAnswerPopup()
    }

    if (preserve !== 'answerResult') {
      liveAnswer.closeAnswerResultPopup()
    }

    if (preserve !== 'answerReward') {
      liveAnswer.closeAnswerRewardPopup()
    }

    if (preserve !== 'reward') {
      completionReward.closeRewardPopup()
    }

    if (preserve !== 'system') {
      liveSystemMessage.closeSystemPopup()
    }

    if (preserve !== 'pointsNotice') {
      livePointsNotice.dismissPointsNotice()
    }
  }

  async function openStorePopup() {
    hideFeatureOverlays('store')
    await liveStore.openStorePopup()
  }

  async function openCouponPopup() {
    hideFeatureOverlays('coupon')
    liveCoupon.closeCouponIssuePopup()
    await liveCoupon.openCouponPopup()
  }

  async function openRedPacketPopup(type: 'current' | 'money' | 'point' = 'current') {
    hideFeatureOverlays('redPacket')
    await liveRedPacket.openRedPacketPopup(type)
  }

  function openLotteryPopup() {
    hideFeatureOverlays('lottery')
    liveLottery.openLotteryPopup()
  }

  function openWelfarePopup() {
    hideFeatureOverlays('welfare')
    liveWelfare.openWelfarePopup()
  }

  function openAnswerPopup(options?: { showDisabledToast?: boolean }) {
    hideFeatureOverlays('answer')
    // 答题入口和自动弹题复用同一条打开链路，避免出现两套校验规则。
    const opened = liveAnswer.openAnswerPopup(options)
    return opened
  }

  /**
   * 播放预热处理（统一逻辑）
   *
   * @description
   * 状态收束后，预热逻辑统一：
   * - 不再区分直播/录播的 3 秒差异
   * - 首次 play 事件即激活所有活动流程
   */
  function handlePlaybackWarmup(currentTime?: number) {
    if (hasPlaybackWarmupPassed.value) {
      return
    }

    // 统一逻辑：首次 play 即激活（不再等待 3 秒）
    hasPlaybackWarmupPassed.value = true
    liveCheckIn.activateCheckInFlow()
    void liveRedPacket.activateRedPacketFlow()
  }

  function handleAnswerPlaybackEnded() {
    if (featureOverlayVisible.value) {
      return
    }

    openAnswerPopup({ showDisabledToast: false })
  }

  watch(
    canAutoOpenAnswerPopup,
    (value) => {
      if (!value) {
        return
      }

      // 条件满足后立即自动弹题；具体可答校验仍由 liveAnswer.openAnswerPopup 兜底。
      openAnswerPopup({ showDisabledToast: false })
    },
    { immediate: true },
  )

  function openRewardPopup() {
    hideFeatureOverlays('reward')
    completionReward.openRewardPopup()
  }

  function handleStorePopupVisibleChange(value: boolean) {
    if (!value) {
      liveStore.closeStorePopup()
      return
    }

    void openStorePopup()
  }

  function handleReloadGoods() {
    void liveStore.loadGoodsList(true)
  }

  function handleReloadCoupons() {
    void liveCoupon.loadCouponList()
  }

  /**
   * 统一暂停奖励活动。
   *
   * @description
   * 当前主要包含：
   * - 红包/积分奖励倒计时
   * - 完播奖励倒计时
   *
   * 这里统一暴露领域动作，而不是把页面层绑定到具体实现细节：
   * 页面层只关心”暂停奖励活动”，不关心内部到底暂停了哪些倒计时实例。
   *
   * ✅ 改用统一接口 pauseActivity，不再直接调用 pauseCountdown。
   */
  function pauseRewardActivities() {
    liveRedPacket.pauseActivity()
    completionReward.pauseActivity()
  }

  /**
   * 统一恢复奖励活动。
   *
   * @description
   * 在页面恢复、重试恢复、课程切换等场景下，
   * 统一调用奖励活动的恢复逻辑。
   *
   * ✅ 改用统一接口 resumeActivity，恢复策略差异已封装在各自模块内部。
   * features 层不再需要感知红包/完播奖励的恢复细节。
   *
   * 抽奖和福袋仍保持原有 watch 自动恢复策略，不纳入本次统一接口。
   *
   * @param options.reason - 恢复原因，用于区分场景
   *   - 'init-confirmed' / 'timeupdate-stable': 仅恢复暂停态倒计时
   *   - 其他恢复场景：默认也仅恢复暂停态；真正需要刷新红包数据的场景
   *     由初始化、回放切换、IM 推送等显式入口单独触发
   */
  async function resumeRewardActivities(options?: { reason?: string }) {
    const reason = options?.reason || ''

    // ✅ 恢复策略差异已封装在各自模块的 resumeActivity 内部
    // features 层只需调用统一接口，不再需要感知具体恢复逻辑
    await liveRedPacket.resumeActivity(reason)
    completionReward.resumeActivity(reason)
  }

  /**
   * hbType=1 完播红包预抑制：红包出现时预先抑制积分通知，
   * 避免积分通知在红包倒计时归零前提前弹出。
   */
  watch(
    () => liveRedPacket.currentRedPacket.value?.hbType === 1,
    (isCompletionRedPacket) => {
      if (isCompletionRedPacket) {
        // 预先抑制下一次奖励数据触发的积分通知
        markRewardAsPresented?.()
        // 清除已入队但尚未展示的积分通知
        dismissPointsNotices?.()
      }
    },
    { immediate: true },
  )

  // 会话完播感知：当 effectiveMediaCompleted 从 false 变 true 时，
  // 通知积分通知模块本次奖励来源于本会话实时完播（非页面加载恢复）
  watch(
    () => isMediaCompleted.value,
    (completed, prev) => {
      if (completed && !prev) {
        livePointsNotice.markRewardFromSessionCompletion()
      }
    },
  )

  return {
    showProductEntry: liveStore.showProductEntry,
    productEntryLeft: liveStore.productEntryLeft,
    productEntryLabel: liveStore.productEntryLabel,
    miniCartEnabled: liveStore.miniCartEnabled,
    showStorePopup: liveStore.showStorePopup,
    storePopupDetailGoods: liveStore.storePopupDetailGoods,
    goodsList: liveStore.goodsList,
    isStoreLoading: liveStore.isStoreLoading,
    storeErrorMessage: liveStore.storeErrorMessage,
    recommendGoods: liveStore.recommendGoods,
    showRecommendGoodsCard: liveStore.showRecommendGoodsCard,
    goodsPushItem: liveStore.goodsPushItem,
    goodsPushMode: liveStore.goodsPushMode,
    showGoodsPushPopup: liveStore.showGoodsPushPopup,
    showCouponEntry: liveCoupon.showCouponEntry,
    couponEntryLabel: liveCoupon.couponEntryLabel,
    showCouponPopup: liveCoupon.showCouponPopup,
    showCouponIssuePopup: liveCoupon.showCouponIssuePopup,
    couponList: liveCoupon.couponList,
    isCouponLoading: liveCoupon.isCouponLoading,
    couponErrorMessage: liveCoupon.couponErrorMessage,
    couponReceivingId: liveCoupon.receivingCouponId,
    currentCouponIssue: liveCoupon.currentCouponIssue,
    showWatchingRewardEntry: liveRedPacket.showWatchingRewardEntry,
    showRedPacketEntry: liveRedPacket.showRedPacketEntry,
    hasPendingMoneyReward: liveRedPacket.hasPendingMoneyReward,
    hasPendingPointReward: liveRedPacket.hasPendingPointReward,
    redPacketEntryLabel: liveRedPacket.redPacketEntryLabel,
    showRedPacketPopup: liveRedPacket.showRedPacketPopup,
    redPacketStatusTitle: liveRedPacket.redPacketStatusTitle,
    redPacketStatusText: liveRedPacket.redPacketStatusText,
    redPacketLogicRemainingSeconds: liveRedPacket.redPacketLogicRemainingSeconds,
    // 暴露给 point 入口独立使用的倒计时：
    // 只负责“积分入口预览”的秒数展示，不参与红包主指针选择。
    pointRewardLogicRemainingSeconds: liveRedPacket.pointRewardLogicRemainingSeconds,
    redPacketData: liveRedPacket.currentRedPacket,
    isRedPacketLoading: liveRedPacket.isRedPacketLoading,
    showLotteryEntry: liveLottery.showLotteryEntry,
    lotteryEntryLabel: liveLottery.lotteryEntryLabel,
    showLotteryPopup: liveLottery.showLotteryPopup,
    lotteryStatus: liveLottery.lotteryStatus,
    lotteryWheelStatus: liveLottery.lotteryWheelStatus,
    lotteryInfo: liveLottery.lotteryInfo,
    lotteryResult: liveLottery.lotteryResult,
    lotteryRemainingSeconds: liveLottery.lotteryRemainingSeconds,
    lotteryPrizeFields: liveLottery.lotteryPrizeFields,
    lotteryWinnerList: liveLottery.lotteryWinnerList,
    isLotteryParticipating: liveLottery.isLotteryParticipating,
    isLotteryResolving: liveLottery.isLotteryResolving,
    isLotterySubmitting: liveLottery.isLotterySubmitting,
    isLotteryWinnerListLoading: liveLottery.isLotteryWinnerListLoading,
    showWelfareEntry: liveWelfare.showWelfareEntry,
    welfareEntryLabel: liveWelfare.welfareEntryLabel,
    showWelfarePopup: liveWelfare.showWelfarePopup,
    welfareStatus: liveWelfare.welfareStatus,
    welfareInfo: liveWelfare.welfareInfo,
    welfareRemainingSeconds: liveWelfare.welfareRemainingSeconds,
    welfarePrizeFields: liveWelfare.welfarePrizeFields,
    welfareWinnerList: liveWelfare.welfareWinnerList,
    isParticipatingWelfare: liveWelfare.isParticipating,
    isWelfareLoading: liveWelfare.isWelfareLoading,
    isWelfareJoining: liveWelfare.isWelfareJoining,
    isWelfareSubmitting: liveWelfare.isWelfareSubmitting,
    isWelfareWinnerListLoading: liveWelfare.isWelfareWinnerListLoading,
    showSystemPopup: liveSystemMessage.showSystemPopup,
    systemPopupTitle: liveSystemMessage.systemPopupTitle,
    systemPopupContent: liveSystemMessage.systemPopupContent,
    showPointsNotice: livePointsNotice.showPointsNotice,
    pointsNoticeData: livePointsNotice.currentPointsNotice,
    showAnswerEntry: liveAnswer.showAnswerEntry,
    answerEntryLabel: liveAnswer.answerEntryLabel,
    answerStatusMessage: liveAnswer.answerStatusMessage,
    answerNoticeText: liveAnswer.answerNoticeText,
    answerQuestions: liveAnswer.answerQuestions,
    answerValueMap: liveAnswer.answerValueMap,
    answerCanReset: liveAnswer.answerCanReset,
    answerOptionDisabled: liveAnswer.answerOptionDisabled,
    isAnswerSubmitDisabled: liveAnswer.isAnswerSubmitDisabled,
    isAnswerSubmitting: liveAnswer.isAnswerSubmitting,
    answerSubmitText: liveAnswer.answerSubmitText,
    remainingAnswerAttempts: liveAnswer.remainingAnswerAttempts,
    showAnswerPopup: liveAnswer.showAnswerPopup,
    showAnswerResultPopup: liveAnswer.showAnswerResultPopup,
    showAnswerRewardPopup: liveAnswer.showAnswerRewardPopup,
    answerResultNoticeType: liveAnswer.answerResultNoticeType,
    answerResultTimestamp: liveAnswer.answerResultTimestamp,
    answerRewardStatusTitle: liveAnswer.answerRewardStatusTitle,
    answerRewardStatusText: liveAnswer.answerRewardStatusText,
    answerRewardData: liveAnswer.answerRewardResult,
    showCheckInPopup: liveCheckIn.showCheckInPopup,
    activeCheckInId: liveCheckIn.activeCheckInId,
    checkInCountdownSeconds: liveCheckIn.checkInCountdownSeconds,
    checkInRewardPoints: liveCheckIn.checkInRewardPoints,
    checkInParticipantsCount: liveCheckIn.checkInParticipantsCount,
    checkInSuccessCount: liveCheckIn.checkInSuccessCount,
    isCheckInAllSuccess: liveCheckIn.isCheckInAllSuccess,
    showRewardEntry: completionReward.showRewardEntry,
    rewardEntryLabel: completionReward.rewardEntryLabel,
    rewardStatusTitle: completionReward.rewardStatusTitle,
    rewardStatusText: completionReward.rewardStatusText,
    rewardData: completionReward.rewardData,
    isRewardLoading: completionReward.isRewardLoading,
    showRewardPopup: completionReward.showRewardPopup,
    showActivityRedPacketEntry: liveActivityRedPacket.showActivityRedPacketEntry,
    activityRedPacketEntryLabel: liveActivityRedPacket.activityRedPacketEntryLabel,
    isActivityRedPacketLoading: liveActivityRedPacket.isActivityRedPacketLoading,
    isActivityRedPacketGrabbing: liveActivityRedPacket.isActivityRedPacketGrabbing,
    openStorePopup,
    closeStorePopup: liveStore.closeStorePopup,
    clearStorePopupDetailGoods: liveStore.clearStorePopupDetailGoods,
    handleStorePopupVisibleChange,
    reloadGoodsList: liveStore.loadGoodsList,
    handleReloadGoods,
    handleGoodsAction: liveStore.handleGoodsAction,
    openCartPage: liveStore.openCartPage,
    openOrderPage: liveStore.openOrderPage,
    showOrderEntry: liveStore.showOrderEntry,
    closeGoodsPushPopup: liveStore.closeGoodsPushPopup,
    openCouponPopup,
    handleCouponPopupVisibleChange: (value: boolean) => {
      if (!value) {
        liveCoupon.closeCouponPopup()
        return
      }

      void openCouponPopup()
    },
    handleCouponPopupClosed: liveCoupon.handleCouponPopupClosed,
    handleReloadCoupons,
    handleReceiveCoupon: liveCoupon.receiveCoupon,
    handleCouponIssuePopupVisibleChange: liveCoupon.setCouponIssuePopupVisible,
    handleCouponIssuePopupClosed: liveCoupon.handleCouponIssuePopupClosed,
    openRedPacketPopup,
    handleRedPacketPopupVisibleChange: (value: boolean) => {
      if (!value) {
        liveRedPacket.closeRedPacketPopup()
        return
      }

      void openRedPacketPopup()
    },
    handleRedPacketPopupClosed: () => {
      liveRedPacket.hideRedPacketPopup()
    },
    consumeCurrentRedPacket: liveRedPacket.consumeCurrentRedPacket,
    handleSystemPopupVisibleChange: liveSystemMessage.setSystemPopupVisible,
    handlePointsNoticeVisibleChange: livePointsNotice.setPointsNoticeVisible,
    openLotteryPopup,
    handleParticipateLottery: liveLottery.participateLottery,
    handleLotteryPopupVisibleChange: liveLottery.setLotteryPopupVisible,
    handleOpenLotteryPrizeForm: liveLottery.openLotteryPrizeForm,
    handleSubmitLotteryPrize: liveLottery.submitLotteryPrize,
    handleLoadLotteryWinners: liveLottery.loadLotteryWinners,
    openWelfarePopup,
    handleWelfarePopupVisibleChange: liveWelfare.setWelfarePopupVisible,
    handleJoinWelfare: liveWelfare.joinWelfare,
    handleOpenWelfarePrizeForm: liveWelfare.openWelfarePrizeForm,
    handleSubmitWelfarePrize: liveWelfare.submitWelfarePrize,
    handleLoadWelfareWinners: liveWelfare.loadWelfareWinnerList,
    openAnswerPopup,
    handleGrabActivityRedPacket: liveActivityRedPacket.grabActivityRedPacket,
    handleAnswerPopupVisibleChange: (value: boolean) => {
      if (!value) {
        liveAnswer.closeAnswerPopup()
        return
      }

      openAnswerPopup()
    },
    handleAnswerResultPopupVisibleChange: liveAnswer.setAnswerResultPopupVisible,
    handleAnswerRewardPopupVisibleChange: liveAnswer.setAnswerRewardPopupVisible,
    updateAnswerValueMap: liveAnswer.updateAnswerValueMap,
    handleSubmitAnswer: liveAnswer.submitAnswer,
    handlePlaybackWarmup,
    handleAnswerPlaybackEnded,
    handleCheckInPopupVisibleChange: liveCheckIn.setCheckInPopupVisible,
    handleCheckInSuccess: liveCheckIn.handleCheckInSuccess,
    openRewardPopup,
    handleRewardPopupVisibleChange: (value: boolean) => {
      if (!value) {
        completionReward.closeRewardPopup()
        return
      }

      openRewardPopup()
    },
    resumeRewardActivities,
    pauseRewardActivities,
  }
}
