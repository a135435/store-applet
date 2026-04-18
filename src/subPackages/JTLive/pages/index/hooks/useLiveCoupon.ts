/**
 * @module pages/index/hooks/useLiveCoupon
 * @description 直播优惠券 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间优惠券功能，包括优惠券列表展示、场控推券弹窗和优惠券领取。
 * 支持直播模式和录播模式两种场景，自动判断优惠券类型并展示对应界面。
 *
 * @features
 * - 优惠券列表加载：从接口获取可用优惠券
 * - 场控推券弹窗：主播推券时自动弹窗提示，支持倒计时自动关闭
 * - 优惠券领取：支持立即领取、领取中、已领取等状态
 * - 重复推送过滤：同一推送券只弹一次，避免重复弹窗
 * - 领取状态同步：领取成功后更新券列表状态
 *
 * @example
 * ```typescript
 * const {
 *   showCouponEntry,
 *   couponEntryLabel,
 *   couponList,
 *   openCouponPopup,
 *   receiveCoupon,
 * } = useLiveCoupon(liveCourseDetailReactive)
 * ```
 */

import type { Ref } from 'vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  getLiveCouponListRequest,
  getReplayCouponListRequest,
  receiveLiveCouponRequest,
  receiveReplayCouponRequest,
} from '@/services/api/S/stream'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { InteractionEvents, LiveEvents } from '@/subPackages/JTLive/core/event/types'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course'
import type { JTLiveCouponItem } from '@/subPackages/JTLive/types/marketing'
import type { JTLiveCourseDetail } from '@/subPackages/JTLive/types/room'

interface JTLiveCouponIssueItem extends JTLiveCouponItem {
  couponStatus?: '立即领取' | '领取中' | '已领取' | '重新领取'
  closeCountdown?: number
}

function isReceivedCoupon(coupon: JTLiveCouponItem) {
  return String(coupon.isReceived || '') === 'true'
}

// 场控推券消息的载荷格式不稳定，这里统一把对象/JSON 字符串转成可 merge 的普通对象。
function toRecord(value: unknown): Record<string, any> | null {
  if (!value) {
    return null
  }

  if (typeof value === 'object') {
    return value as Record<string, any>
  }

  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' ? parsed as Record<string, any> : null
    }
    catch (error) {
      console.warn('[useLiveCoupon] 解析优惠券推送载荷失败:', error)
    }
  }

  return null
}

// 兼容 IM 桥接后不同层级的 payload/data/customData/comment/content，统一抽成一份券数据。
function resolveCouponIssuePayload(source?: Record<string, any> | null): Record<string, any> | null {
  if (!source || typeof source !== 'object') {
    return null
  }

  const payload = source.payload as Record<string, any> | undefined
  const parsedComment = toRecord(source.comment)
  const parsedContent = toRecord(source.content)
  const parsedPayloadData = toRecord(payload?.data)
  const parsedPayloadCustomData = toRecord(payload?.customData)
  const parsedCustomData = toRecord(source.customData)
  const parsedData = toRecord(source.data)
  const normalizedPayload = {
    ...source,
    ...payload,
    ...parsedPayloadData,
    ...parsedPayloadCustomData,
    ...parsedData,
    ...parsedCustomData,
    ...parsedComment,
    ...parsedContent,
  }

  return Object.keys(normalizedPayload).length > 0 ? normalizedPayload : null
}

function resolveCouponIssueKey(coupon: Partial<JTLiveCouponIssueItem> | null | undefined): string {
  if (!coupon) {
    return ''
  }

  return String(
    coupon.pushId
    || coupon.couponPushId
    || '',
  )
}

function normalizeCouponIssueItem(source?: Record<string, any> | null): JTLiveCouponIssueItem | null {
  if (!source || typeof source !== 'object') {
    return null
  }

  const couponId = String(
    source.couponId
    || source.id
    || source.courseTplCouponId
    || source.templateCouponId
    || source.tplCouponId
    || '',
  )
  const couponName = String(source.couponName || source.name || source.title || '')
  const isReceived = source.isReceived === true
    || source.isReceived === 1
    || String(source.isReceived || '') === 'true'

  if (!couponId && !couponName) {
    return null
  }

  return {
    ...source,
    id: source.id ?? source.couponId ?? source.courseTplCouponId,
    pushId: source.pushId ?? source.couponPushId ?? undefined,
    couponPushId: source.couponPushId ?? source.pushId ?? undefined,
    courseTplCouponId: source.courseTplCouponId ?? source.couponId ?? source.id,
    couponId: couponId || undefined,
    couponName: couponName || '优惠券',
    discountAmount: source.discountAmount ?? source.amount ?? source.discount ?? source.faceValue ?? 0,
    useThreshold: source.useThreshold ?? source.thresholdAmount ?? source.fullAmount ?? source.limitAmount ?? 0,
    pushQuantity: source.pushQuantity ?? source.receivedQuantity ?? source.quantity ?? 0,
    pushStatus: source.pushStatus ?? source.status ?? 1,
    startDate: source.startDate,
    endDate: source.endDate,
    validityType: source.validityType == null ? undefined : Number(source.validityType),
    validityDays: source.validityDays == null ? undefined : Number(source.validityDays),
    receivedNum: source.receivedNum ?? source.todayReceivedNum ?? source.receiveNum ?? 0,
    isReceived: isReceived ? 'true' : undefined,
    couponStatus: isReceived ? '已领取' : '立即领取',
    closeCountdown: Number(source.closeCountdown || 3) || 3,
  }
}

export function useLiveCoupon(
  liveCourseDetailReactive: JTLiveCourseDetail,
  courseStatus?: Ref<CourseStatusEnum>,
) {
  const eventBus = useEventBus()

  const showCouponPopup = ref(false)
  const showCouponIssuePopup = ref(false)
  const isCouponLoading = ref(false)
  const couponErrorMessage = ref('')
  const couponList = ref<JTLiveCouponItem[]>([])
  const receivingCouponId = ref('')
  const currentCouponIssue = ref<JTLiveCouponIssueItem | null>(null)
  const couponIssueQueue = ref<JTLiveCouponIssueItem[]>([])
  const {
    startCountdown,
    stopCountdown,
  } = useRegisteredCountdown({
    namespace: TimerNamespace.ROOM,
    label: 'LiveCoupon',
  })

  const showCouponEntry = computed(() => {
    if (!isBusinessDataAllowed(courseStatus)) {
      return false
    }
    return liveCourseDetailReactive.isOpenCoupon === 1 && !!liveCourseDetailReactive.courseTplId
  })

  const isLiveCouponMode = computed(() => {
    return liveCourseDetailReactive.playType === 1 && liveCourseDetailReactive.hasLivePlayback !== 1
  })

  const couponEntryLabel = computed(() => {
    if (receivingCouponId.value) {
      return '领券中'
    }

    if (couponList.value.some(isReceivedCoupon)) {
      return '已领取'
    }

    if (couponList.value.length > 0) {
      return `领券(${couponList.value.length})`
    }

    return '领券'
  })

  function clearCouponIssueCloseTimer() {
    stopCountdown()
  }

  function showNextCouponIssue() {
    if (
      showCouponPopup.value
      || showCouponIssuePopup.value
      || receivingCouponId.value
      || currentCouponIssue.value
    ) {
      return
    }

    const nextCoupon = couponIssueQueue.value.shift() || null
    if (!nextCoupon) {
      return
    }

    currentCouponIssue.value = nextCoupon
    showCouponIssuePopup.value = true
  }

  /**
   * 关闭场控推券弹窗
   * 先关闭弹窗（触发动画），延迟清除数据，确保动画完成后再清除内容
   */
  function closeCouponIssuePopup() {
    clearCouponIssueCloseTimer()
    showCouponIssuePopup.value = false  // 先关闭弹窗，触发关闭动画

    // 延迟清除数据，等待关闭动画完成（Vant 动画约 300ms）
    setTimeout(() => {
      currentCouponIssue.value = null
      showNextCouponIssue()
    }, 300)
  }

  /**
   * 弹窗关闭动画完成后的回调
   * 用于处理需要在动画完成后执行的逻辑
   */
  function handleCouponIssuePopupClosed() {
    // 动画完成后清除数据（由 closeCouponIssuePopup 的 setTimeout 调用）
    // 此函数可供组件在 @closed 事件中调用（如果组件支持）
  }

  function setCouponIssuePopupVisible(value: boolean) {
    if (!value) {
      closeCouponIssuePopup()
      return
    }

    if (currentCouponIssue.value) {
      showCouponIssuePopup.value = true
      return
    }

    showNextCouponIssue()
  }

  function startCouponIssueCloseCountdown() {
    clearCouponIssueCloseTimer()

    if (!currentCouponIssue.value) {
      return
    }

    const initialSeconds = Number(currentCouponIssue.value.closeCountdown || 3) || 3

    startCountdown({
      seconds: initialSeconds,
      onTick: (remainingSeconds) => {
        if (!currentCouponIssue.value) {
          closeCouponIssuePopup()
          return
        }

        currentCouponIssue.value.closeCountdown = remainingSeconds
      },
      onFinished: () => {
        closeCouponIssuePopup()
      },
    })
  }

  function enqueueCouponIssue(source?: Record<string, any> | null) {
    const coupon = normalizeCouponIssueItem(resolveCouponIssuePayload(source))
    if (!coupon) {
      return
    }

    const couponKey = resolveCouponIssueKey(coupon)
    if (couponKey) {
      // 同一张推送券只保留一份，避免场控重复发消息时连续弹出重复弹窗。
      const currentCouponKey = resolveCouponIssueKey(currentCouponIssue.value)
      const queueHasSameCoupon = couponIssueQueue.value.some(item => resolveCouponIssueKey(item) === couponKey)
      if (currentCouponKey === couponKey || queueHasSameCoupon) {
        return
      }
    }

    couponIssueQueue.value.push(coupon)
    showNextCouponIssue()
  }

  function resetCouponState() {
    showCouponPopup.value = false
    showCouponIssuePopup.value = false
    isCouponLoading.value = false
    couponErrorMessage.value = ''
    couponList.value = []
    receivingCouponId.value = ''
    currentCouponIssue.value = null
    couponIssueQueue.value = []
    clearCouponIssueCloseTimer()
  }

  async function loadCouponList() {
    if (!isBusinessDataAllowed(courseStatus)) {
      console.debug('[useLiveCoupon] 状态不可播放，不加载优惠券:', courseStatus!.value)
      couponList.value = []
      return
    }

    if (!showCouponEntry.value) {
      resetCouponState()
      return
    }

    if (!liveCourseDetailReactive.courseTplId) {
      couponList.value = []
      couponErrorMessage.value = '未获取到优惠券配置'
      return
    }

    isCouponLoading.value = true
    couponErrorMessage.value = ''

    try {
      const response = isLiveCouponMode.value
        ? await getLiveCouponListRequest({ courseTplId: liveCourseDetailReactive.courseTplId })
        : await getReplayCouponListRequest({ courseTplId: liveCourseDetailReactive.courseTplId })

      couponList.value = Array.isArray(response) ? response as JTLiveCouponItem[] : []
    }
    catch (error) {
      couponList.value = []
      couponErrorMessage.value = error instanceof Error ? error.message : '优惠券加载失败'
    }
    finally {
      isCouponLoading.value = false
    }
  }

  async function openCouponPopup() {
    if (!showCouponEntry.value) {
      return
    }

    showCouponPopup.value = true
    await loadCouponList()
  }

  /**
   * 关闭优惠券列表弹窗
   * 先关闭弹窗（触发动画），数据保留以便动画期间显示内容
   */
  function closeCouponPopup() {
    showCouponPopup.value = false  // 先关闭弹窗，触发关闭动画
  }

  /**
   * 优惠券列表弹窗关闭动画完成后的回调
   * 可在此清除数据或执行其他后置逻辑
   */
  function handleCouponPopupClosed() {
    // 动画完成后可选清除数据，当前保留缓存以便下次快速打开
    // 如需清除：couponList.value = []
  }

  function setCouponPopupVisible(value: boolean) {
    if (!value) {
      closeCouponPopup()
      return
    }

    void openCouponPopup()
  }

  async function receiveCoupon(coupon: JTLiveCouponItem) {
    // 扩展 couponId 获取逻辑，兼容列表数据字段（couponId、id、courseTplCouponId）
    const couponId = String(
      coupon.couponId
      || coupon.id
      || coupon.courseTplCouponId
      || '',
    )

    // couponId 为空时给用户明确提示
    if (!couponId) {
      console.warn('[useLiveCoupon] couponId 为空，无法领取:', coupon)
      uni.showToast({
        title: '优惠券信息不完整，无法领取',
        icon: 'none',
      })
      return
    }

    if (receivingCouponId.value) {
      return
    }

    const isIssueCoupon = 'couponStatus' in coupon
    const issueCoupon = isIssueCoupon ? coupon as JTLiveCouponIssueItem : null

    receivingCouponId.value = couponId
    clearCouponIssueCloseTimer()

    if (issueCoupon) {
      issueCoupon.couponStatus = '领取中'
    }

    try {
      const requestParams = {
        data: {
          // 领取接口只传推送规则 id，避免把券实体 id 误当成规则 id。
          // 扩展 id 获取逻辑，增加 courseTplCouponId 和 id 作为兜底
          id: coupon.pushId || coupon.couponPushId || coupon.courseTplCouponId || coupon.id || undefined,
          courseTplId: liveCourseDetailReactive.courseTplId,
          couponId,
          courseName: liveCourseDetailReactive.title,
          playEnd: liveCourseDetailReactive.playEndTime,
        },
      }

      // 添加调试日志便于排查（仅开发环境）
      if (import.meta.env.DEV) {
        console.log('[useLiveCoupon] 领取优惠券请求参数:', {
          couponId,
          pushId: coupon.pushId,
          couponPushId: coupon.couponPushId,
          courseTplCouponId: coupon.courseTplCouponId,
          id: requestParams.data.id,
          isLiveCouponMode: isLiveCouponMode.value,
        })
      }

      if (isLiveCouponMode.value) {
        await receiveLiveCouponRequest(requestParams)
      }
      else {
        await receiveReplayCouponRequest(requestParams)
      }

      coupon.isReceived = 'true'
      coupon.receivedNum = Number(coupon.receivedNum || 0) + 1

      if (issueCoupon) {
        issueCoupon.couponStatus = '已领取'
        issueCoupon.closeCountdown = Number(issueCoupon.closeCountdown || 3) || 3
        currentCouponIssue.value = issueCoupon
        showCouponIssuePopup.value = true
        startCouponIssueCloseCountdown()
      }

      uni.showToast({
        title: '领取成功，优惠券约五分钟到账',
        icon: 'none',
      })
    }
    catch (error) {
      const message = error instanceof Error ? error.message : String(error || '领券失败')
      if (message.includes('领完')) {
        coupon.receivedNum = Number(coupon.pushQuantity || coupon.receivedNum || 0)
      }

      if (issueCoupon) {
        issueCoupon.couponStatus = '重新领取'
        currentCouponIssue.value = issueCoupon
        showCouponIssuePopup.value = true
      }

      uni.showToast({
        title: message || '领券失败',
        icon: 'none',
      })
    }
    finally {
      receivingCouponId.value = ''
    }
  }

  const handleCouponIssue = (event: unknown) => {
    enqueueCouponIssue((event as { data?: Record<string, any> } | undefined)?.data || null)
  }
  eventBus.on(InteractionEvents.COUPON_ISSUE, handleCouponIssue)

  // 回放切换后主动刷新优惠券数据
  const handlePlaybackRefreshed = () => {
    if (liveCourseDetailReactive.courseTplId && liveCourseDetailReactive.isOpenCoupon === 1) {
      void loadCouponList()
    }
  }
  eventBus.on(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed)

  watch(
    () => [
      liveCourseDetailReactive.courseTplId,
      liveCourseDetailReactive.isOpenCoupon,
      liveCourseDetailReactive.playType,
      liveCourseDetailReactive.hasLivePlayback,
    ] as const,
    ([newTplId, newOpen, newPlayType, newHasPlayback], [oldTplId, oldOpen, , oldHasPlayback]) => {
      // 仅课程切换或开关变化时完全重置；模式切换（hasLivePlayback 变化）仅重载不重置列表
      if (newTplId !== oldTplId || newOpen !== oldOpen) {
        resetCouponState()
      }
      else if (newPlayType === 1 && newHasPlayback === 1 && oldHasPlayback !== 1) {
        // 直播→回放模式切换，保留已有数据，仅刷新列表
        void loadCouponList()
      }
    },
  )

  watch(
    () => receivingCouponId.value,
    (value) => {
      if (!value) {
        showNextCouponIssue()
      }
    },
  )

  watch(
    () => showCouponPopup.value,
    (value) => {
      if (!value) {
        showNextCouponIssue()
      }
    },
  )

  onBeforeUnmount(() => {
    eventBus.off(InteractionEvents.COUPON_ISSUE, handleCouponIssue)
    eventBus.off(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed)
  })

  return {
    showCouponEntry,
    couponEntryLabel,
    showCouponPopup,
    showCouponIssuePopup,
    isCouponLoading,
    couponErrorMessage,
    couponList,
    receivingCouponId,
    currentCouponIssue,
    loadCouponList,
    openCouponPopup,
    closeCouponPopup,
    handleCouponPopupClosed,
    setCouponPopupVisible,
    closeCouponIssuePopup,
    handleCouponIssuePopupClosed,
    setCouponIssuePopupVisible,
    receiveCoupon,
  }
}
