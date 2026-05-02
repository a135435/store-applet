/**
 * @module pages/index/hooks/useLiveRoomFeatures
 * @description 直播间附属能力装配层 Hook
 *
 * 直播间附属能力装配层，统一接线商品、领券、红包、积分提示、答题、完播奖励等房间特性。
 * 让页面总装配 Hook 只保留页面编排职责，降低页面复杂度。
 */

import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import type { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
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
  flushWatchProgress: () => Promise<void>
  sendComment: (content: string) => Promise<void>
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
  } = options

  const liveStore = useLiveStore(liveCourseDetailReactive, liveSystemVarReactive, watchedSeconds, courseStatus)
  const liveCoupon = useLiveCoupon(liveCourseDetailReactive, courseStatus)
  const showSystemPopupBridge = ref(false)
  const showPointsNoticeBridge = ref(false)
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
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.playType, liveCourseDetailReactive.hasLivePlayback] as const,
    () => {
      rewardPresentationUnlocked.value = !isTrueLiveRewardScene.value
      rewardWatchBaselineSeconds.value = 0
    },
    { immediate: true },
  )

  watch(
    () => isTracking.value,
    (tracking) => {
      if (!tracking || !isTrueLiveRewardScene.value || rewardPresentationUnlocked.value) return
      rewardPresentationUnlocked.value = true
      rewardWatchBaselineSeconds.value = Number(watchedSeconds.value || 0)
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
    flushWatchProgress,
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

  // ─── 双轨道 + 协调器 ───
  const rewardTracks = useRewardTracks({
    allowRewardPresentation,
    watchedSeconds: rewardWatchSeconds,
    isTracking,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
    rewardPopupBlocked,
    dataLayer: rewardDataLayer,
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
  let markRewardAsPresented: (() => void) | null = null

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
    blocked: pointsNoticeBlocked,
    liveCourseDetailReactive,
    showState: showPointsNoticeBridge,
  })

  markRewardAsPresented = livePointsNotice.markRewardAsPresented

  // 完播奖励弹窗展示时抑制积分通知重复弹窗
  watch(
    () => rewardTracks.hasLoadedCompletionReward.value,
    (loaded) => {
      if (loaded && markRewardAsPresented) markRewardAsPresented()
    },
  )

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
    if (type === 'point') {
      await rewardTracks.openPointsPopup()
    } else {
      await rewardTracks.openRedPacketPopup()
    }
  }

  function openLotteryPopup() { hideFeatureOverlays('lottery'); liveLottery.openLotteryPopup() }
  function openWelfarePopup() { hideFeatureOverlays('welfare'); liveWelfare.openWelfarePopup() }

  function openAnswerPopup(options?: { showDisabledToast?: boolean }) {
    hideFeatureOverlays('answer')
    return liveAnswer.openAnswerPopup(options)
  }

  function handlePlaybackWarmup() {
    if (hasPlaybackWarmupPassed.value) return
    hasPlaybackWarmupPassed.value = true
    liveCheckIn.activateCheckInFlow()
    void rewardTracks.activateRewardFlow()
  }

  function handleAnswerPlaybackEnded() {
    if (featureOverlayVisible.value) return
    openAnswerPopup({ showDisabledToast: false })
  }

  watch(canAutoOpenAnswerPopup, (value) => {
    if (value) openAnswerPopup({ showDisabledToast: false })
  }, { immediate: true })

  function openRewardPopup() { hideFeatureOverlays('reward'); void rewardTracks.openPointsPopup() }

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

    // 锚点补偿：remaining 在 [0, 5] 区间也需要补偿（移除 > 0 过滤）
    const ANCHOR_THRESHOLD = 5
    const rpRemain = rewardTracks.redPacketRemainingSeconds.value
    const ptRemain = rewardTracks.pointsRemainingSeconds.value
    const needsAnchor = (rpRemain >= 0 && rpRemain <= ANCHOR_THRESHOLD && rewardTracks.hasPendingMoneyReward.value)
      || (ptRemain >= 0 && ptRemain <= ANCHOR_THRESHOLD && rewardTracks.hasPendingPointReward.value)

    if (needsAnchor) {
      console.log('[resumeRewardActivities] 锚点补偿：距最近奖励 ≤5s，强制上报进度')
      try { await flushWatchProgress() } catch (err) { console.warn('[resumeRewardActivities] 锚点补偿上报失败:', err) }
    }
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
    // 红包/积分双轨道
    showWatchingRewardEntry: rewardTracks.showWatchingRewardEntry,
    showRedPacketEntry: rewardTracks.showRedPacketEntry,
    hasPendingMoneyReward: rewardTracks.hasPendingMoneyReward,
    hasPendingPointReward: rewardTracks.hasPendingPointReward,
    redPacketEntryLabel: rewardTracks.redPacketEntryLabel,
    showRedPacketPopup: rewardTracks.showRewardPopup,
    redPacketStatusTitle: rewardTracks.redPacketStatusTitle,
    redPacketStatusText: rewardTracks.redPacketStatusText,
    redPacketLogicRemainingSeconds: rewardTracks.redPacketRemainingSeconds,
    pointRewardLogicRemainingSeconds: rewardTracks.pointsRemainingSeconds,
    redPacketData: rewardTracks.redPacketData,
    isRedPacketLoading: rewardTracks.isRedPacketLoading,
    // 新增：双轨道独立入口
    showPointsEntry: rewardTracks.showPointsEntry,
    pointsEntryLabel: rewardTracks.pointsEntryLabel,
    activePopupType: rewardTracks.activePopupType,
    completionRewardData: rewardTracks.completionRewardData,
    pointsItemData: rewardTracks.pointsItemData,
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
      void openRedPacketPopup()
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
      void openRewardPopup()
    },
    resumeRewardActivities,
    pauseRewardActivities,
    unfreezeCountdownDisplay: rewardTracks.unfreezeCountdownDisplay,
    rewardResumeVersion: rewardTracks.rewardResumeVersion,
  }
}
