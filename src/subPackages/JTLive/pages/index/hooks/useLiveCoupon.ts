/**
 * @module pages/index/hooks/useLiveCoupon
 * @description useLiveCoupon 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useLiveCoupon 相关功能
 */

import { computed, ref, watch } from 'vue'
import {
  getLiveCouponListRequest,
  getReplayCouponListRequest,
  receiveLiveCouponRequest,
  receiveReplayCouponRequest,
} from '@/services/api/S/stream'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { InteractionEvents } from '@/subPackages/JTLive/core/event/types'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import type { JTLiveCouponItem } from '@/subPackages/JTLive/types/marketing'
import type { JTLiveCourseDetail } from '@/subPackages/JTLive/types/room'

interface JTLiveCouponIssueItem extends JTLiveCouponItem {
  couponStatus?: '立即领取' | '领取中' | '已领取' | '重新领取'
  closeCountdown?: number
}

function isReceivedCoupon(coupon: JTLiveCouponItem) {
  return String(coupon.isReceived || '') === 'true'
}

function normalizeCouponIssueItem(source?: Record<string, any> | null): JTLiveCouponIssueItem | null {
  if (!source || typeof source !== 'object') {
    return null
  }

  const couponId = String(source.couponId || source.id || source.courseTplCouponId || '')
  const couponName = String(source.couponName || '')

  if (!couponId && !couponName) {
    return null
  }

  return {
    ...source,
    id: source.id,
    pushId: source.pushId ?? source.id,
    couponPushId: source.couponPushId ?? source.pushId,
    courseTplCouponId: source.courseTplCouponId,
    couponId: couponId || undefined,
    couponName: couponName || '优惠券',
    discountAmount: source.discountAmount ?? source.amount ?? 0,
    useThreshold: source.useThreshold ?? 0,
    pushQuantity: source.pushQuantity ?? source.receivedQuantity ?? 0,
    pushStatus: source.pushStatus ?? 1,
    startDate: source.startDate,
    endDate: source.endDate,
    validityType: source.validityType == null ? undefined : Number(source.validityType),
    validityDays: source.validityDays == null ? undefined : Number(source.validityDays),
    receivedNum: source.receivedNum ?? source.todayReceivedNum ?? 0,
    isReceived: String(source.isReceived || '') === 'true' ? 'true' : undefined,
    couponStatus: '立即领取',
    closeCountdown: Number(source.closeCountdown || 3) || 3,
  }
}

export function useLiveCoupon(liveCourseDetailReactive: JTLiveCourseDetail) {
  const eventBus = useEventBus()

  const showCouponPopup = ref(false)
  const showCouponIssuePopup = ref(false)
  const isCouponLoading = ref(false)
  const couponErrorMessage = ref('')
  const couponList = ref<JTLiveCouponItem[]>([])
  const hasLoaded = ref(false)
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

  function closeCouponIssuePopup() {
    clearCouponIssueCloseTimer()
    showCouponIssuePopup.value = false
    currentCouponIssue.value = null

    Promise.resolve().then(() => {
      showNextCouponIssue()
    })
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
    const coupon = normalizeCouponIssueItem(source)
    if (!coupon) {
      return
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
    hasLoaded.value = false
    receivingCouponId.value = ''
    currentCouponIssue.value = null
    couponIssueQueue.value = []
    clearCouponIssueCloseTimer()
  }

  async function loadCouponList(force = false) {
    if (!showCouponEntry.value) {
      resetCouponState()
      return
    }

    if (!liveCourseDetailReactive.courseTplId) {
      couponList.value = []
      couponErrorMessage.value = '未获取到优惠券配置'
      hasLoaded.value = false
      return
    }

    if (hasLoaded.value && !force) {
      return
    }

    isCouponLoading.value = true
    couponErrorMessage.value = ''

    try {
      const response = isLiveCouponMode.value
        ? await getLiveCouponListRequest({ courseTplId: liveCourseDetailReactive.courseTplId })
        : await getReplayCouponListRequest({ courseTplId: liveCourseDetailReactive.courseTplId })

      couponList.value = Array.isArray(response) ? response as JTLiveCouponItem[] : []
      hasLoaded.value = true
    }
    catch (error) {
      couponList.value = []
      couponErrorMessage.value = error instanceof Error ? error.message : '优惠券加载失败'
      hasLoaded.value = false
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

  function closeCouponPopup() {
    showCouponPopup.value = false
  }

  function setCouponPopupVisible(value: boolean) {
    if (!value) {
      closeCouponPopup()
      return
    }

    void openCouponPopup()
  }

  async function receiveCoupon(coupon: JTLiveCouponItem) {
    const couponId = String(coupon.couponId || '')
    if (!couponId || receivingCouponId.value) {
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
          id: coupon.id || coupon.pushId || coupon.couponPushId || undefined,
          courseTplId: liveCourseDetailReactive.courseTplId,
          couponId,
          courseName: liveCourseDetailReactive.title,
          playEnd: liveCourseDetailReactive.playEndTime,
        },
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

  eventBus.on(InteractionEvents.COUPON_ISSUE, (event) => {
    enqueueCouponIssue((event as { data?: Record<string, any> } | undefined)?.data || null)
  })

  watch(
    () => [
      liveCourseDetailReactive.courseTplId,
      liveCourseDetailReactive.isOpenCoupon,
      liveCourseDetailReactive.playType,
      liveCourseDetailReactive.hasLivePlayback,
    ],
    resetCouponState,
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
    setCouponPopupVisible,
    closeCouponIssuePopup,
    setCouponIssuePopupVisible,
    receiveCoupon,
  }
}
