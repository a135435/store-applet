/**
 * @module pages/index/hooks/useLiveLottery
 * @description 直播抽奖 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间抽奖功能，包括抽奖参与、结果查询、中奖领奖。
 * 支持完整的抽奖流程：参与抽奖 → 等待开奖 → 查询结果 → 填写领奖信息。
 *
 * @features
 * - 抽奖参与：点击按钮参与抽奖
 * - 倒计时等待：参与后等待开奖倒计时
 * - 结果查询：开奖后查询中奖结果
 * - 中奖领奖：填写领奖信息（姓名、手机等）
 * - 中奖名单：查看所有中奖用户
 * - 本地缓存：抽奖状态持久化，页面刷新后恢复
 * - 转盘状态：转盘动画状态管理
 * - IM 推送：接收抽奖开始/结束消息
 *
 * @param options 配置选项
 * @param options.popupBlocked - 是否被其他弹窗阻塞
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 *
 * @example
 * ```typescript
 * const {
 *   showLotteryEntry,
 *   lotteryEntryLabel,
 *   participateLottery,
 *   submitLotteryPrize,
 * } = useLiveLottery({
 *   popupBlocked,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 * })
 * ```
 */

import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import {
  commitPrizeGetInfo,
  livePrizeRecordPage,
  tryWinPrize,
  winPrizeInfo,
} from '@/services/api/S/stream'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { InteractionEvents } from '@/subPackages/JTLive/core/event/types'
import {
  findTypedPayload,
  collectInteractionPayloadSources,
  pickArrayFromSources,
  pickNumberFromSources,
  pickStringFromSources,
} from '@/subPackages/JTLive/pages/index/hooks/interactionPayload'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import {
  JTLiveLotteryStatus,
  JTLiveLotteryWheelStatus,
  type JTLiveLotteryInfo,
  type JTLiveLotteryPrizeField,
  type JTLiveLotteryResult,
  type JTLiveLotteryWinner,
} from '@/subPackages/JTLive/types/marketing'
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'

interface UseLiveLotteryOptions {
  popupBlocked: Ref<boolean>
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  courseStatus?: Ref<CourseStatusEnum>
}

type EditableLotteryField = JTLiveLotteryPrizeField & {
  value?: string
}

interface CachedLotteryState {
  info: JTLiveLotteryInfo
  status: JTLiveLotteryStatus
  startedAt: number
}

function normalizeNumber(value: unknown) {
  const result = Number(value)
  return Number.isFinite(result) ? result : 0
}

function formatCountdown(seconds: number) {
  const normalized = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(normalized / 60)
  const remainSeconds = normalized % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`
}

function normalizeLotteryFields(list: unknown) {
  if (!Array.isArray(list)) {
    return []
  }

  return list
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null
      }

      const source = item as Record<string, any>

      return {
        id: source.id ?? source.livePrizeMessageId,
        title: String(source.title || source.name || ''),
        message: String(source.message || source.desc || ''),
        desc: String(source.desc || source.message || ''),
        type: source.type ?? 1,
        isRequired: source.isRequired ?? 0,
        sort: source.sort ?? 0,
      } as JTLiveLotteryPrizeField
    })
    .filter((item): item is JTLiveLotteryPrizeField => {
      return !!item && (!!item.id || !!item.title)
    })
    .sort((prev, next) => normalizeNumber(prev.sort) - normalizeNumber(next.sort))
}

function normalizeLotteryInfo(payload: unknown): JTLiveLotteryInfo | null {
  const sources = collectInteractionPayloadSources(payload)
  const typedPayload = findTypedPayload(sources, ['winPrizeStart']) || sources[0]

  if (!typedPayload) {
    return null
  }

  const livePrizeId = pickStringFromSources(sources, ['livePrizeId', 'id', 'lotteryId'])
  if (!livePrizeId) {
    return null
  }

  const rawPrizes = pickArrayFromSources(sources, ['prizes', 'prizeList']) || []

  return {
    id: livePrizeId,
    livePrizeId,
    liveCourseId: pickStringFromSources(sources, ['liveCourseId', 'courseTplId', 'courseId']) || undefined,
    livePrizeName: pickStringFromSources(sources, ['livePrizeName', 'prizeName', 'name']) || undefined,
    imUserId: pickStringFromSources(sources, ['imUserId', 'memberId', 'userId']) || undefined,
    memberId: pickStringFromSources(sources, ['memberId', 'imUserId', 'userId']) || undefined,
    duration: pickNumberFromSources(sources, ['duration', 'countDown', 'countdown']) || 60,
    isShowWin: pickNumberFromSources(sources, ['isShowWin']) || 0,
    messageList: normalizeLotteryFields(
      pickArrayFromSources(sources, ['messageList', 'livePrizeMessageList', 'livePrizeRecordMessageList']),
    ),
    prizes: Array.isArray(rawPrizes)
      ? rawPrizes
          .map((item) => {
            if (!item || typeof item !== 'object') {
              return null
            }

            const source = item as Record<string, any>
            return {
              id: source.id,
              name: String(source.name || source.prizeName || source.text || ''),
              image: String(source.image || source.pic || ''),
              text: String(source.text || source.name || source.prizeName || ''),
            }
          })
          .filter(item => !!item)
      : [],
  }
}

function normalizeLotteryResult(source: unknown): JTLiveLotteryResult | null {
  if (!source || typeof source !== 'object') {
    return null
  }

  const data = source as Record<string, any>
  const id = data.id ?? data.livePrizeRecordId
  const prizeName = data.prizeName ?? data.livePrizeName ?? data.name

  if (id == null && !prizeName) {
    return null
  }

  return {
    id,
    prizeName: String(prizeName || ''),
    nickname: String(data.nickname || data.memberName || ''),
  }
}

function normalizeWinnerList(list: unknown) {
  if (!Array.isArray(list)) {
    return []
  }

  return list
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null
      }

      const source = item as Record<string, any>
      const id = source.id ?? source.livePrizeRecordId
      const nickname = source.nickname ?? source.memberName ?? source.userName

      if (id == null && !nickname) {
        return null
      }

      return {
        id,
        nickname: String(nickname || ''),
        prizeName: String(source.prizeName || source.livePrizeName || ''),
      } as JTLiveLotteryWinner
    })
    .filter((item): item is JTLiveLotteryWinner => !!item)
}

const LOTTERY_STORAGE_PREFIX = 'JTLive:lottery:'
const LOTTERY_STATUS_LIST = [
  JTLiveLotteryStatus.NotParticipate,
  JTLiveLotteryStatus.ParticipateSuccess,
  JTLiveLotteryStatus.WinPrize,
  JTLiveLotteryStatus.NotWinPrize,
  JTLiveLotteryStatus.SubmitInfo,
  JTLiveLotteryStatus.Finished,
] as const

function getLotteryStorageKey(courseTplId?: string | number) {
  const normalizedCourseTplId = String(courseTplId ?? '').trim()
  return normalizedCourseTplId ? `${LOTTERY_STORAGE_PREFIX}${normalizedCourseTplId}` : ''
}

export function useLiveLottery(options: UseLiveLotteryOptions) {
  const {
    popupBlocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    courseStatus,
  } = options

  const eventBus = useEventBus()
  const userStore = useUserStoreWithoutSetup()

  const showLotteryPopup = ref(false)
  const lotteryStatus = ref<JTLiveLotteryStatus>(JTLiveLotteryStatus.NotParticipate)
  const lotteryWheelStatus = ref<JTLiveLotteryWheelStatus>(JTLiveLotteryWheelStatus.NotStart)
  const lotteryInfo = ref<JTLiveLotteryInfo | null>(null)
  const lotteryResult = ref<JTLiveLotteryResult | null>(null)
  const lotteryStartedAt = ref(0)
  const isLotteryParticipating = ref(false)
  const isLotteryResolving = ref(false)
  const isLotterySubmitting = ref(false)
  const isLotteryWinnerListLoading = ref(false)
  const lotteryWinnerList = ref<JTLiveLotteryWinner[]>([])
  const pendingAutoOpen = ref(false)

  const {
    countdownRemainingSeconds: lotteryRemainingSeconds,
    startCountdown,
    stopCountdown,
    setRegisteredTimeout,
    clearRegisteredTimeout,
  } = useRegisteredCountdown({
    namespace: TimerNamespace.ROOM,
    label: 'LiveLottery',
  })
  const lotteryStorageKey = computed(() => getLotteryStorageKey(liveCourseDetailReactive.courseTplId))

  const showLotteryEntry = computed(() => {
    return liveRoomConfigReactive.roleType === RoleTypeEnum.Member
      && !!lotteryInfo.value?.livePrizeId
      && lotteryStatus.value !== JTLiveLotteryStatus.Finished
  })

  const lotteryEntryLabel = computed(() => {
    if (lotteryStatus.value === JTLiveLotteryStatus.WinPrize || lotteryStatus.value === JTLiveLotteryStatus.SubmitInfo) {
      return '领奖'
    }

    if (lotteryRemainingSeconds.value > 0) {
      return formatCountdown(lotteryRemainingSeconds.value)
    }

    return '抽奖'
  })

  const lotteryPrizeFields = computed(() => {
    return normalizeLotteryFields(lotteryInfo.value?.messageList || [])
  })

  function persistLotteryState() {
    const storageKey = lotteryStorageKey.value
    if (!storageKey) {
      return
    }

    if (!lotteryInfo.value?.livePrizeId || lotteryStatus.value === JTLiveLotteryStatus.Finished) {
      uni.removeStorageSync(storageKey)
      return
    }

    const cacheData: CachedLotteryState = {
      info: lotteryInfo.value,
      status: lotteryStatus.value,
      startedAt: lotteryStartedAt.value,
    }

    uni.setStorageSync(storageKey, cacheData)
  }

  function readCachedLotteryState(): CachedLotteryState | null {
    const storageKey = lotteryStorageKey.value
    if (!storageKey) {
      return null
    }

    const rawCache = uni.getStorageSync(storageKey)
    const rawInfo = rawCache?.info ?? rawCache
    const cachedLotteryInfo = normalizeLotteryInfo(rawInfo)

    if (!cachedLotteryInfo?.livePrizeId) {
      uni.removeStorageSync(storageKey)
      return null
    }

    return {
      info: cachedLotteryInfo,
      status: LOTTERY_STATUS_LIST.includes(rawCache?.status as JTLiveLotteryStatus)
        ? rawCache.status
        : JTLiveLotteryStatus.NotParticipate,
      startedAt: Number(rawCache?.startedAt || 0),
    }
  }

  function stopCountdownTimer() {
    stopCountdown()
  }

  function stopResultFallbackTimer() {
    clearRegisteredTimeout('resultFallback')
  }

  function stopAllTimers() {
    stopCountdownTimer()
    stopResultFallbackTimer()
  }

  function finishLotteryFlow() {
    stopAllTimers()
    showLotteryPopup.value = false
    pendingAutoOpen.value = false
    lotteryStatus.value = JTLiveLotteryStatus.Finished
    lotteryWheelStatus.value = JTLiveLotteryWheelStatus.Finish
    lotteryRemainingSeconds.value = 0
    lotteryInfo.value = null
    lotteryResult.value = null
    lotteryStartedAt.value = 0
    isLotteryParticipating.value = false
    lotteryWinnerList.value = []
    persistLotteryState()
  }

  function resetLotteryState() {
    stopAllTimers()
    showLotteryPopup.value = false
    pendingAutoOpen.value = false
    lotteryStatus.value = JTLiveLotteryStatus.NotParticipate
    lotteryWheelStatus.value = JTLiveLotteryWheelStatus.NotStart
    lotteryInfo.value = null
    lotteryResult.value = null
    lotteryStartedAt.value = 0
    lotteryRemainingSeconds.value = 0
    isLotteryParticipating.value = false
    isLotteryResolving.value = false
    isLotterySubmitting.value = false
    isLotteryWinnerListLoading.value = false
    lotteryWinnerList.value = []
  }

  function queueOpenLotteryPopup() {
    if (popupBlocked.value) {
      pendingAutoOpen.value = true
      return
    }

    pendingAutoOpen.value = false
    showLotteryPopup.value = true
  }

  function startLotteryCountdown(seconds: number) {
    startCountdown({
      seconds: Math.max(0, Math.floor(seconds || 60)),
      onFinished: () => {
        if (lotteryStatus.value === JTLiveLotteryStatus.NotParticipate) {
          finishLotteryFlow()
          return
        }

        if (lotteryStatus.value === JTLiveLotteryStatus.ParticipateSuccess) {
          void resolveLotteryResult(false)
        }
      },
    })
  }

  function startLotteryResultFallback(durationSeconds: number) {
    stopResultFallbackTimer()
    const timeoutMs = Math.max(60, Math.floor(durationSeconds || 60)) * 1000
    setRegisteredTimeout(
      'resultFallback',
      () => {
        void resolveLotteryResult()
      },
      timeoutMs,
    )
  }

  async function ensureLotteryResultLoaded(force = false) {
    if (!lotteryInfo.value?.livePrizeId) {
      return null
    }

    if (!force && lotteryResult.value) {
      return lotteryResult.value
    }

    const response = await winPrizeInfo(lotteryInfo.value.livePrizeId)
    const result = normalizeLotteryResult(response)
    lotteryResult.value = result
    return result
  }

  async function resolveLotteryResult(shouldOpenPopup = true) {
    if (
      !lotteryInfo.value?.livePrizeId
      || isLotteryResolving.value
      || lotteryStatus.value === JTLiveLotteryStatus.NotParticipate
      || lotteryStatus.value === JTLiveLotteryStatus.Finished
    ) {
      return
    }

    stopAllTimers()
    lotteryRemainingSeconds.value = 0
    isLotteryResolving.value = true
    lotteryWheelStatus.value = JTLiveLotteryWheelStatus.NeedToFinish

    try {
      const result = await ensureLotteryResultLoaded(true)

      lotteryResult.value = result
      if (result) {
        lotteryStatus.value = JTLiveLotteryStatus.WinPrize
      }
      else {
        lotteryStatus.value = JTLiveLotteryStatus.NotWinPrize
      }
      persistLotteryState()
    }
    catch (error) {
      console.warn('[useLiveLottery] 抽奖结果同步失败:', error)
    }
    finally {
      isLotteryResolving.value = false
      lotteryWheelStatus.value = JTLiveLotteryWheelStatus.Finish
      if (shouldOpenPopup) {
        queueOpenLotteryPopup()
      }
    }
  }

  function handleLotteryStart(payload: unknown) {
    const nextInfo = normalizeLotteryInfo(payload)
    if (!nextInfo) {
      return
    }

    stopAllTimers()
    lotteryInfo.value = nextInfo
    lotteryResult.value = null
    lotteryStartedAt.value = Date.now()
    lotteryWinnerList.value = []
    lotteryStatus.value = JTLiveLotteryStatus.NotParticipate
    lotteryWheelStatus.value = JTLiveLotteryWheelStatus.NotStart
    isLotteryParticipating.value = false
    isLotteryResolving.value = false
    isLotterySubmitting.value = false
    isLotteryWinnerListLoading.value = false
    persistLotteryState()
    startLotteryCountdown(nextInfo.duration || 60)
    queueOpenLotteryPopup()
  }

  function handleLotteryFinish() {
    if (!lotteryInfo.value?.livePrizeId) {
      return
    }

    if (lotteryStatus.value === JTLiveLotteryStatus.NotParticipate) {
      finishLotteryFlow()
      return
    }

    void resolveLotteryResult()
  }

  async function restoreCurrentLottery() {
    if (liveRoomConfigReactive.roleType !== RoleTypeEnum.Member || !liveCourseDetailReactive.courseTplId) {
      return
    }

    const cachedLotteryState = readCachedLotteryState()
    if (!cachedLotteryState?.info?.livePrizeId) {
      return
    }

    lotteryInfo.value = cachedLotteryState.info
    lotteryResult.value = null
    lotteryWinnerList.value = []
    lotteryStartedAt.value = cachedLotteryState.startedAt

    const totalDuration = Math.max(0, Math.floor(Number(cachedLotteryState.info.duration || 60)))
    const elapsedSeconds = lotteryStartedAt.value > 0
      ? Math.max(0, Math.floor((Date.now() - lotteryStartedAt.value) / 1000))
      : 0
    const remainingSeconds = Math.max(0, totalDuration - elapsedSeconds)

    if (cachedLotteryState.status === JTLiveLotteryStatus.NotParticipate) {
      lotteryStatus.value = JTLiveLotteryStatus.NotParticipate
      lotteryWheelStatus.value = JTLiveLotteryWheelStatus.NotStart
      if (remainingSeconds > 0) {
        startLotteryCountdown(remainingSeconds)
      }
      else {
        finishLotteryFlow()
      }
      return
    }

    if (cachedLotteryState.status === JTLiveLotteryStatus.ParticipateSuccess) {
      lotteryStatus.value = JTLiveLotteryStatus.ParticipateSuccess
      lotteryWheelStatus.value = remainingSeconds > 0
        ? JTLiveLotteryWheelStatus.Running
        : JTLiveLotteryWheelStatus.NeedToFinish

      if (remainingSeconds > 0) {
        startLotteryCountdown(remainingSeconds)
        startLotteryResultFallback(remainingSeconds)
        return
      }

      await resolveLotteryResult(false)
      return
    }

    lotteryRemainingSeconds.value = 0
    lotteryWheelStatus.value = JTLiveLotteryWheelStatus.Finish

    if (cachedLotteryState.status === JTLiveLotteryStatus.WinPrize) {
      lotteryStatus.value = JTLiveLotteryStatus.WinPrize
      return
    }

    if (cachedLotteryState.status === JTLiveLotteryStatus.SubmitInfo) {
      lotteryStatus.value = JTLiveLotteryStatus.SubmitInfo
      return
    }

    if (cachedLotteryState.status === JTLiveLotteryStatus.NotWinPrize) {
      lotteryStatus.value = JTLiveLotteryStatus.NotWinPrize
      return
    }

    finishLotteryFlow()
  }

  async function loadLotteryWinners(force = false) {
    if (!lotteryInfo.value?.livePrizeId) {
      lotteryWinnerList.value = []
      return
    }

    if (!force && lotteryWinnerList.value.length > 0) {
      return
    }

    isLotteryWinnerListLoading.value = true

    try {
      const response: any = await livePrizeRecordPage({
        data: {
          livePrizeId: lotteryInfo.value.livePrizeId,
        },
        pageVO: {
          current: 1,
          size: 100,
        },
      })

      lotteryWinnerList.value = normalizeWinnerList(response?.records)
    }
    catch (error) {
      lotteryWinnerList.value = []
      uni.showToast({
        title: error instanceof Error ? error.message : '中奖名单加载失败',
        icon: 'none',
      })
    }
    finally {
      isLotteryWinnerListLoading.value = false
    }
  }

  function openLotteryPopup() {
    if (!showLotteryEntry.value) {
      return
    }

    queueOpenLotteryPopup()

    if (
      lotteryStatus.value === JTLiveLotteryStatus.ParticipateSuccess
      && lotteryRemainingSeconds.value <= 0
      && !isLotteryResolving.value
    ) {
      void resolveLotteryResult(false)
    }
  }

  async function participateLottery() {
    if (!isBusinessDataAllowed(courseStatus)) {
      console.debug('[useLiveLottery] 状态不可播放，不参与抽奖:', courseStatus!.value)
      return false
    }

    if (
      !lotteryInfo.value?.livePrizeId
      || lotteryStatus.value !== JTLiveLotteryStatus.NotParticipate
      || isLotteryParticipating.value
      || isLotteryResolving.value
    ) {
      queueOpenLotteryPopup()
      return false
    }

    isLotteryParticipating.value = true

    try {
      await tryWinPrize({
        lotteryId: lotteryInfo.value.id || lotteryInfo.value.livePrizeId,
        livePrizeId: lotteryInfo.value.livePrizeId,
        imUserId: lotteryInfo.value.imUserId || lotteryInfo.value.memberId || String(userStore.userInfo?.id || ''),
        randNum: Math.floor(Math.random() * 100),
      })

      lotteryStatus.value = JTLiveLotteryStatus.ParticipateSuccess
      lotteryWheelStatus.value = JTLiveLotteryWheelStatus.Running
      startLotteryResultFallback(lotteryRemainingSeconds.value || lotteryInfo.value.duration || 60)
      persistLotteryState()
      queueOpenLotteryPopup()
      return true
    }
    catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : '参与抽奖失败，请稍后重试',
        icon: 'none',
      })
      return false
    }
    finally {
      isLotteryParticipating.value = false
    }
  }

  function closeLotteryPopup() {
    showLotteryPopup.value = false

    if (lotteryStatus.value === JTLiveLotteryStatus.NotWinPrize) {
      finishLotteryFlow()
    }
  }

  function setLotteryPopupVisible(value: boolean) {
    if (!value) {
      closeLotteryPopup()
      return
    }

    openLotteryPopup()
  }

  async function openLotteryPrizeForm() {
    if (lotteryStatus.value !== JTLiveLotteryStatus.WinPrize) {
      return false
    }

    let result: JTLiveLotteryResult | null = null

    try {
      result = await ensureLotteryResultLoaded()
    }
    catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : '中奖记录同步失败，请稍后重试',
        icon: 'none',
      })
      return false
    }
    if (!result?.id) {
      uni.showToast({
        title: '未获取到中奖记录',
        icon: 'none',
      })
      return false
    }

    lotteryStatus.value = JTLiveLotteryStatus.SubmitInfo
    persistLotteryState()
    showLotteryPopup.value = true
    return true
  }

  async function submitLotteryPrize(fields: EditableLotteryField[]) {
    if (!lotteryInfo.value?.livePrizeId) {
      return false
    }

    let currentLotteryResult: JTLiveLotteryResult | null = null

    try {
      currentLotteryResult = await ensureLotteryResultLoaded()
    }
    catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : '中奖记录同步失败，请稍后重试',
        icon: 'none',
      })
      return false
    }
    if (!currentLotteryResult?.id) {
      uni.showToast({
        title: '未获取到中奖记录',
        icon: 'none',
      })
      return false
    }

    const normalizedFields = (fields || []).map((item) => {
      return {
        id: item.id,
        title: String(item.title || ''),
        type: item.type ?? 1,
        isRequired: item.isRequired ?? 0,
        value: String(item.value || '').trim(),
      }
    })

    const missingField = normalizedFields.find((item) => {
      return !!Number(item.isRequired || 0) && !item.value
    })

    if (missingField) {
      uni.showToast({
        title: `请填写${missingField.title || '必填项'}`,
        icon: 'none',
      })
      return false
    }

    if (normalizedFields.length === 0) {
      uni.showToast({
        title: '领奖成功',
        icon: 'none',
      })
      finishLotteryFlow()
      return true
    }

    isLotterySubmitting.value = true

    try {
      await commitPrizeGetInfo({
        data: {
          livePrizeId: lotteryInfo.value.livePrizeId,
          livePrizeRecordId: currentLotteryResult.id,
          memberId: userStore.userInfo?.id,
          livePrizeRecordMessageVOList: normalizedFields.map(item => ({
            livePrizeMessageId: item.id,
            type: item.type,
            value: item.value,
          })),
        },
      })

      uni.showToast({
        title: '领奖成功',
        icon: 'none',
      })
      finishLotteryFlow()
      return true
    }
    catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : '领奖失败，请稍后重试',
        icon: 'none',
      })
      return false
    }
    finally {
      isLotterySubmitting.value = false
    }
  }

  eventBus.on(InteractionEvents.LOTTERY, (event) => {
    const payload = (event as { data?: unknown } | undefined)?.data
    const sources = collectInteractionPayloadSources(payload)
    const typedPayload = findTypedPayload(sources, ['winPrizeStart', 'winPrizeFinish', 'winPrizeOther'])
    const eventType = typedPayload?.type

    if (eventType === 'winPrizeStart') {
      handleLotteryStart(typedPayload)
      return
    }

    if (eventType === 'winPrizeFinish' || eventType === 'winPrizeOther') {
      handleLotteryFinish()
    }
  })

  watch(
    () => popupBlocked.value,
    (value) => {
      if (!value && pendingAutoOpen.value) {
        showLotteryPopup.value = true
        pendingAutoOpen.value = false
      }
    },
  )

  watch(
    () => [
      liveCourseDetailReactive.courseTplId,
      liveRoomConfigReactive.roleType,
    ],
    () => {
      resetLotteryState()
      void restoreCurrentLottery()
    },
    { immediate: true },
  )

  return {
    showLotteryEntry,
    lotteryEntryLabel,
    showLotteryPopup,
    lotteryStatus,
    lotteryWheelStatus,
    lotteryInfo,
    lotteryResult,
    lotteryRemainingSeconds,
    lotteryPrizeFields,
    isLotteryParticipating,
    isLotteryResolving,
    isLotterySubmitting,
    lotteryWinnerList,
    isLotteryWinnerListLoading,
    openLotteryPopup,
    participateLottery,
    closeLotteryPopup,
    setLotteryPopupVisible,
    openLotteryPrizeForm,
    submitLotteryPrize,
    loadLotteryWinners,
  }
}
