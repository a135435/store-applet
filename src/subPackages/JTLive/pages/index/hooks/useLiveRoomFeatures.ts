/**
 * @module pages/index/hooks/useLiveRoomFeatures
 * @description 直播间附属能力装配层 Hook
 *
 * 直播间附属能力装配层，统一接线商品、领券、红包、积分提示、答题、完播奖励等房间特性。
 * 让页面总装配 Hook 只保留页面编排职责，降低页面复杂度。
 */

import type { ComputedRef, Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import type { JTLiveCourseDetail, JTLiveRoomConfig, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import { useLiveAnswer } from './useLiveAnswer'
import { useLiveCheckIn } from './useLiveCheckIn'
import { useLiveCoupon } from './useLiveCoupon'
import { useLiveLottery } from './useLiveLottery'
import { useLiveActivityRedPacket } from './useLiveActivityRedPacket'
import { useLivePointsNotice } from './useLivePointsNotice'
import { useLiveStore } from './useLiveStore'
import { useLiveSystemMessage } from './useLiveSystemMessage'
import { useLiveWelfare } from './useLiveWelfare'
import { useRewardData } from './useRewardData'
import { useRewardTracks } from './useRewardTracks'
import { RewardPopupType } from './rewardTypes'

interface UseLiveRoomFeaturesOptions {
  courseStatus: Ref<CourseStatusEnum>
  isCourseEnded: Ref<boolean>
  watchedSeconds: Ref<number>
  isMediaCompleted: Ref<boolean>
  isTracking: Ref<boolean>
  liveSystemVarReactive: JTLiveSystemVar
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  flushWatchProgress: (extraSeconds?: number) => Promise<boolean | void>
  sendComment: (content: string) => Promise<void>
  /** 首播确认状态，用于奖励发放门禁（真直播需 3 秒确认后才解锁奖励） */
  hasConfirmedPlaybackOnce?: Ref<boolean> | ComputedRef<boolean>
}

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
    hasConfirmedPlaybackOnce,
  } = options

  const flushWatchProgressVoid = async () => {
    await flushWatchProgress()
  }

  const liveStore = useLiveStore(liveCourseDetailReactive, liveSystemVarReactive, watchedSeconds, courseStatus)
  const liveCoupon = useLiveCoupon(liveCourseDetailReactive, courseStatus)
  const showSystemPopupBridge = ref(false)
  const showPointsNoticeBridge = ref(false)
  const showLotteryPopupBridge = ref(false)
  const showWelfarePopupBridge = ref(false)
  const isCheckInAllSuccessBridge = ref(liveCourseDetailReactive.frontSignIn !== 1)
  const hasPlaybackWarmupPassed = ref(false)
  let isPlaybackWarmupActivating = false
  const rewardPresentationUnlocked = ref(false)

  const allowRewardPresentation = computed(() => {
    return liveCourseDetailReactive.playType !== 1 || rewardPresentationUnlocked.value
  })

  watch(
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.playType, liveCourseDetailReactive.hasLivePlayback] as const,
    () => {
      // 直播回放已生成后，不再等待首播追踪信号解锁奖励入口。
      // 场景：直播首播异常导致 isTracking 未启动，但随后收到 IM 回放事件。
      // 此时红包/积分入口应随回放状态恢复展示，避免被真直播首播门禁永久锁住。
      rewardPresentationUnlocked.value = liveCourseDetailReactive.playType !== 1
        || liveCourseDetailReactive.hasLivePlayback === 1
    },
    { immediate: true },
  )

  watch(
    () => [isTracking.value, hasConfirmedPlaybackOnce?.value] as const,
    ([tracking, confirmed]) => {
      if (!tracking) return

      if (liveCourseDetailReactive.playType === 1 && !rewardPresentationUnlocked.value) {
        // 真直播奖励发放需首播确认通过后才解锁，防止虚假播放触发奖励。
        // 追踪（埋点/倒计时）已在 useLiveWatchSession 中提前启动，不受此门禁影响。
        if (hasConfirmedPlaybackOnce && !confirmed) return
        rewardPresentationUnlocked.value = true
      }

      // 真直播 m3u8 在部分 Android 机型上 timeupdate 不稳定，
      // 页面层可能提前 return 而不触发 handlePlaybackWarmup。
      // 这里先解锁奖励展示门禁；真正的奖励 warmup 在 rewardTracks/liveCheckIn
      // 创建完成后统一注册，避免初始化阶段引用未创建的 composable。
    },
    { immediate: true },
  )

  const liveAnswer = useLiveAnswer({
    courseStatus,
    isCourseEnded,
    isCheckInAllSuccess: isCheckInAllSuccessBridge,
    watchedSeconds,
    isMediaCompleted,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress: flushWatchProgressVoid,
  })

  // ─── 奖励数据层 ───
  const rewardDataLayer = useRewardData({
    courseStatus,
    isCourseEnded,
    isTracking,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
  })

  // ─── 弹窗阻塞计算（需在 rewardTracks 之前声明） ───
  const rewardPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
      || showLotteryPopupBridge.value
      || showWelfarePopupBridge.value
  })

  // ─── Bug 4 修复：可变回调，在 livePointsNotice 创建后赋值 ───
  let _markRewardAsPresented: (() => void) | null = null

  // ─── 双轨道 + 协调器 ───
  const rewardTracks = useRewardTracks({
    allowRewardPresentation,
    watchedSeconds,
    isTracking,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
    rewardPopupBlocked,
    dataLayer: rewardDataLayer,
    onCompletionRewardClaimed: () => _markRewardAsPresented?.(),
  })

  // ─── 签到 ───
  const checkInPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || rewardTracks.showRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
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
    () => isTracking.value,
    (tracking) => {
      if (!tracking) return
      handlePlaybackWarmup()
    },
    { immediate: true },
  )

  watch(
    () => courseStatus.value,
    (status) => {
      if (status !== CourseStatusEnum.success || hasPlaybackWarmupPassed.value) return
      if (isTracking.value) {
        handlePlaybackWarmup()
        return
      }
      void rewardTracks.activateRewardFlow(true)
    },
    { immediate: true },
  )

  watch(
    () => liveCheckIn.isCheckInAllSuccess.value,
    (value) => { isCheckInAllSuccessBridge.value = value },
    { immediate: true },
  )

  watch(
    () => liveCourseDetailReactive.id,
    () => { hasPlaybackWarmupPassed.value = false },
    { immediate: true },
  )

  // ─── 积分通知 ───
  const pointsNoticeBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || rewardTracks.showRewardPopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || showSystemPopupBridge.value
      || liveCheckIn.showCheckInPopup.value
      || showLotteryPopupBridge.value
      || showWelfarePopupBridge.value
  })

  const livePointsNotice = useLivePointsNotice({
    allowRewardPresentation,
    rewardData: rewardTracks.completionRewardData,
    hasLoadedReward: rewardTracks.hasLoadedCompletionReward,
    enableRewardDataAutoNotice: false,
    blocked: pointsNoticeBlocked,
    liveCourseDetailReactive,
    showState: showPointsNoticeBridge,
  })

  // Bug 4 修复：赋值完播领取回调，抑制积分通知重复弹窗
  _markRewardAsPresented = () => livePointsNotice.markRewardAsPresented()

  // ─── 抽奖 ───
  const lotteryPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || rewardTracks.showRewardPopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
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
    (value) => { showLotteryPopupBridge.value = value },
    { immediate: true },
  )

  // ─── 福袋 ───
  const welfarePopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || rewardTracks.showRewardPopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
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
    (value) => { showWelfarePopupBridge.value = value },
    { immediate: true },
  )

  // ─── 系统消息 ───
  const systemPopupBlocked = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || rewardTracks.showRewardPopup.value
      || liveLottery.showLotteryPopup.value
      || liveWelfare.showWelfarePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || showPointsNoticeBridge.value
      || liveCheckIn.showCheckInPopup.value
  })

  const liveSystemMessage = useLiveSystemMessage({ blocked: systemPopupBlocked })

  watch(
    () => liveSystemMessage.showSystemPopup.value,
    (value) => { showSystemPopupBridge.value = value },
    { immediate: true },
  )

  const featureOverlayVisible = computed(() => {
    return liveStore.showStorePopup.value
      || liveCoupon.showCouponPopup.value
      || liveCoupon.showCouponIssuePopup.value
      || rewardTracks.showRewardPopup.value
      || liveLottery.showLotteryPopup.value
      || liveWelfare.showWelfarePopup.value
      || liveAnswer.showAnswerPopup.value
      || liveAnswer.showAnswerResultPopup.value
      || liveAnswer.showAnswerRewardPopup.value
      || showSystemPopupBridge.value
      || showPointsNoticeBridge.value
      || liveCheckIn.showCheckInPopup.value
  })

  const canAutoOpenAnswerPopup = computed(() => {
    return liveAnswer.shouldAutoOpenAnswerPopup.value && !featureOverlayVisible.value
  })

  type OverlayName =
    | 'store' | 'coupon' | 'redPacket' | 'checkIn'
    | 'answer' | 'answerResult' | 'answerReward' | 'reward'
    | 'system' | 'pointsNotice' | 'lottery' | 'welfare'

  function hideFeatureOverlays(preserve?: OverlayName) {
    liveStore.closeGoodsPushPopup()
    if (preserve !== 'store') liveStore.closeStorePopup()
    if (preserve !== 'coupon') { liveCoupon.closeCouponPopup(); liveCoupon.closeCouponIssuePopup() }
    if (preserve !== 'redPacket' && preserve !== 'reward') rewardTracks.hideRewardPopup()
    if (preserve !== 'lottery') liveLottery.closeLotteryPopup()
    if (preserve !== 'welfare') liveWelfare.closeWelfarePopup()
    if (preserve !== 'checkIn') liveCheckIn.setCheckInPopupVisible(false)
    if (preserve !== 'answer') liveAnswer.closeAnswerPopup()
    if (preserve !== 'answerResult') liveAnswer.closeAnswerResultPopup()
    if (preserve !== 'answerReward') liveAnswer.closeAnswerRewardPopup()
    if (preserve !== 'system') liveSystemMessage.closeSystemPopup()
    if (preserve !== 'pointsNotice') livePointsNotice.dismissPointsNotice()
  }

  async function openStorePopup() { hideFeatureOverlays('store'); await liveStore.openStorePopup() }
  async function openCouponPopup() { hideFeatureOverlays('coupon'); liveCoupon.closeCouponIssuePopup(); await liveCoupon.openCouponPopup() }

  async function openRedPacketPopup(type: 'current' | 'money' | 'point' = 'current') {
    hideFeatureOverlays('redPacket')
    await rewardTracks.openPopup(type)
  }

  function openLotteryPopup() { hideFeatureOverlays('lottery'); liveLottery.openLotteryPopup() }
  function openWelfarePopup() { hideFeatureOverlays('welfare'); liveWelfare.openWelfarePopup() }

  function openAnswerPopup(options?: { showDisabledToast?: boolean }) {
    hideFeatureOverlays('answer')
    return liveAnswer.openAnswerPopup(options)
  }

  function handlePlaybackWarmup(forceRewardWarmup = false) {
    if (!isTracking.value && !forceRewardWarmup) return
    if (hasPlaybackWarmupPassed.value && !forceRewardWarmup) return
    if (isPlaybackWarmupActivating) return
    isPlaybackWarmupActivating = true
    if (isTracking.value) {
      liveCheckIn.activateCheckInFlow()
    }
    // 只有奖励数据层确认激活成功后才锁定 warmup。
    // Android 到点开播或新会员首次进房时，courseStatus / hbCountdown / isTracking
    // 可能短暂不同步；这里先允许预热奖励数据，再在进入 tracking 后补一次强激活。
    void rewardTracks.activateRewardFlow(forceRewardWarmup)
      .then((activated) => {
        if (activated && isTracking.value) {
          hasPlaybackWarmupPassed.value = true
        }
      })
      .finally(() => {
        isPlaybackWarmupActivating = false
      })
  }

  function handleAnswerPlaybackEnded() {
    if (featureOverlayVisible.value) return
    openAnswerPopup({ showDisabledToast: false })
  }

  watch(canAutoOpenAnswerPopup, (value) => {
    if (value) openAnswerPopup({ showDisabledToast: false })
  }, { immediate: true })

  function openRewardPopup() { hideFeatureOverlays('reward'); void rewardTracks.openPopup() }

  function handleStorePopupVisibleChange(value: boolean) {
    if (!value) { liveStore.closeStorePopup(); return }
    void openStorePopup()
  }

  function handleReloadGoods() { void liveStore.loadGoodsList(true) }
  function handleReloadCoupons() { void liveCoupon.loadCouponList() }

  function pauseRewardActivities() {
    rewardTracks.pauseActivity()
  }

  async function resumeRewardActivities(options?: { reason?: string }) {
    const reason = options?.reason || ''
    await rewardTracks.resumeActivity(reason)
  }

  // 会话完播感知
  watch(() => isMediaCompleted.value, (completed, prev) => {
    if (completed && !prev) livePointsNotice.markRewardFromSessionCompletion()
  })

  return {
    // 商品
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
    // 优惠券
    showCouponEntry: liveCoupon.showCouponEntry,
    couponEntryLabel: liveCoupon.couponEntryLabel,
    showCouponPopup: liveCoupon.showCouponPopup,
    showCouponIssuePopup: liveCoupon.showCouponIssuePopup,
    couponList: liveCoupon.couponList,
    isCouponLoading: liveCoupon.isCouponLoading,
    couponErrorMessage: liveCoupon.couponErrorMessage,
    couponReceivingId: liveCoupon.receivingCouponId,
    currentCouponIssue: liveCoupon.currentCouponIssue,
    // 红包/积分单队列
    showWatchingRewardEntry: rewardTracks.showRewardEntry,
    showRedPacketEntry: rewardTracks.showRedPacketEntry,
    hasPendingMoneyReward: rewardTracks.hasPendingMoneyReward,
    hasPendingPointReward: rewardTracks.hasPendingPointReward,
    redPacketEntryLabel: rewardTracks.redPacketEntryLabel,
    showRedPacketPopup: rewardTracks.showRewardPopup,
    redPacketStatusTitle: rewardTracks.redPacketStatusTitle,
    redPacketStatusText: rewardTracks.redPacketStatusText,
    rewardLogicRemainingSeconds: rewardTracks.popupRemainingSeconds,
    redPacketRemainingSeconds: rewardTracks.redPacketRemainingSeconds,
    pointsRemainingSeconds: rewardTracks.pointsRemainingSeconds,
    redPacketData: rewardTracks.popupData,
    isRedPacketLoading: rewardTracks.isRedPacketLoading,
    isRewardPaused: rewardTracks.isPaused,
    // 积分入口
    showPointsEntry: rewardTracks.showPointsEntry,
    pointsEntryLabel: rewardTracks.pointsEntryLabel,
    activePopupType: rewardTracks.activePopupType,
    completionRewardData: rewardTracks.completionRewardData,
    // 抽奖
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
    // 福袋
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
    // 系统消息
    showSystemPopup: liveSystemMessage.showSystemPopup,
    systemPopupTitle: liveSystemMessage.systemPopupTitle,
    systemPopupContent: liveSystemMessage.systemPopupContent,
    // 积分通知
    showPointsNotice: livePointsNotice.showPointsNotice,
    pointsNoticeData: livePointsNotice.currentPointsNotice,
    // 答题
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
    // 签到
    showCheckInPopup: liveCheckIn.showCheckInPopup,
    activeCheckInId: liveCheckIn.activeCheckInId,
    checkInCountdownSeconds: liveCheckIn.checkInCountdownSeconds,
    checkInRewardPoints: liveCheckIn.checkInRewardPoints,
    checkInParticipantsCount: liveCheckIn.checkInParticipantsCount,
    checkInSuccessCount: liveCheckIn.checkInSuccessCount,
    isCheckInAllSuccess: liveCheckIn.isCheckInAllSuccess,
    // 完播奖励（兼容旧接口，已合并到双轨道）
    showRewardEntry: computed(() => false),
    rewardEntryLabel: computed(() => ''),
    rewardStatusTitle: computed(() => ''),
    rewardStatusText: computed(() => ''),
    rewardData: rewardTracks.completionRewardData,
    isRewardLoading: rewardTracks.isRedPacketLoading,
    showRewardPopup: computed(() => false),
    // 活动红包
    showActivityRedPacketEntry: liveActivityRedPacket.showActivityRedPacketEntry,
    activityRedPacketEntryLabel: liveActivityRedPacket.activityRedPacketEntryLabel,
    isActivityRedPacketLoading: liveActivityRedPacket.isActivityRedPacketLoading,
    isActivityRedPacketGrabbing: liveActivityRedPacket.isActivityRedPacketGrabbing,
    // 操作方法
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
      if (!value) { liveCoupon.closeCouponPopup(); return }
      void openCouponPopup()
    },
    handleCouponPopupClosed: liveCoupon.handleCouponPopupClosed,
    handleReloadCoupons,
    handleReceiveCoupon: liveCoupon.receiveCoupon,
    handleCouponIssuePopupVisibleChange: liveCoupon.setCouponIssuePopupVisible,
    handleCouponIssuePopupClosed: liveCoupon.handleCouponIssuePopupClosed,
    openRedPacketPopup,
    handleRedPacketPopupVisibleChange: (value: boolean) => {
      if (!value) { rewardTracks.closeRewardPopup(); return }
      void rewardTracks.openPopup('current')
    },
    handleRedPacketPopupClosed: () => { rewardTracks.hideRewardPopup() },
    consumeCurrentRedPacket: rewardTracks.closeRewardPopup,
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
      if (!value) { liveAnswer.closeAnswerPopup(); return }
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
      if (!value) { rewardTracks.closeRewardPopup(); return }
      void rewardTracks.openPopup()
    },
    resumeRewardActivities,
    pauseRewardActivities,
    unfreezeCountdownDisplay: rewardTracks.unfreezeCountdownDisplay,
    rewardResumeVersion: rewardTracks.rewardResumeVersion,
  }
}
