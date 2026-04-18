/**
 * @module pages/index/hooks/useLiveWelfare
 * @description 直播福袋 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间福袋功能，包括福袋参与、开奖等待、中奖领奖。
 * 支持完整的福袋流程：参与福袋 → 等待开奖 → 查询结果 → 填写领奖信息。
 *
 * @features
 * - 福袋参与：点击按钮参与福袋抽奖
 * - 开奖倒计时：参与后等待开奖时间倒计时
 * - 时间校准：使用本地时间校准确保开奖时间准确
 * - 结果查询：开奖后查询中奖结果
 * - 中奖领奖：填写领奖信息（姓名、手机等）
 * - 中奖名单：查看所有中奖用户
 * - 参与人数同步：实时显示参与人数
 * - IM 推送：接收福袋发布/开奖/取消消息
 * - 参与人数更新：接收参与人数变化消息
 *
 * @param options 配置选项
 * @param options.popupBlocked - 是否被其他弹窗阻塞
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 * @param options.sendComment - 发送评论函数（参与成功后发送评论）
 *
 * @example
 * ```typescript
 * const {
 *   showWelfareEntry,
 *   welfareEntryLabel,
 *   joinWelfare,
 *   submitWelfarePrize,
 * } = useLiveWelfare({
 *   popupBlocked,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 *   sendComment,
 * })
 * ```
 */

import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import {
  lotteryCommit,
  lotteryGet,
  lotteryJoin,
  lotteryQueryWinners,
  queryParticipantsCount,
} from '@/services/api/S/stream'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { InteractionEvents } from '@/subPackages/JTLive/core/event/types'
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import {
  collectInteractionPayloadSources,
  findTypedPayload,
  pickArrayFromSources,
  pickBooleanFromSources,
  pickNumberFromSources,
  pickStringFromSources,
  toTimestamp,
} from '@/subPackages/JTLive/pages/index/hooks/interactionPayload'
import {
  JTLiveWelfareStatus,
  type JTLiveWelfareField,
  type JTLiveWelfareInfo,
  type JTLiveWelfareWinner,
} from '@/subPackages/JTLive/types/marketing'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'

interface UseLiveWelfareOptions {
  courseStatus: Ref<CourseStatusEnum>
  popupBlocked: Ref<boolean>
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  sendComment: (content: string) => Promise<void>
}

type EditableWelfareField = JTLiveWelfareField & {
  value?: string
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

function normalizeWelfareFields(list: unknown) {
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
        id: source.id,
        title: String(source.title || source.name || ''),
        desc: String(source.desc || source.message || ''),
        type: source.type ?? 0,
        isRequired: source.isRequired ?? 0,
        sort: source.sort ?? 0,
      } as JTLiveWelfareField
    })
    .filter((item): item is JTLiveWelfareField => {
      return !!item && (!!item.id || !!item.title)
    })
    .sort((prev, next) => normalizeNumber(prev.sort) - normalizeNumber(next.sort))
}

function normalizeWelfareInfo(payload: unknown, baseTimestamp = 0): JTLiveWelfareInfo | null {
  const sources = collectInteractionPayloadSources(payload)
  const primarySource = sources[0]

  if (!primarySource) {
    return null
  }

  const lotteryId = pickStringFromSources(sources, ['lotteryId', 'id'])
  if (!lotteryId) {
    return null
  }

  const drawTimeFromString = pickStringFromSources(sources, ['drawTime'])
  const drawTimeFromNumber = pickNumberFromSources(sources, ['drawTime'])
  const duration = pickNumberFromSources(sources, ['duration', 'countDown', 'countdown'])
  const rawDrawTime = drawTimeFromString || drawTimeFromNumber
  const drawTime = rawDrawTime ?? (duration && duration > 0 ? baseTimestamp + duration * 1000 : undefined)

  return {
    id: lotteryId,
    lotteryId,
    name: pickStringFromSources(sources, ['name', 'prizeName']) || undefined,
    pic: pickStringFromSources(sources, ['pic', 'prizeImage', 'image']) || undefined,
    comment: pickStringFromSources(sources, ['comment', 'commentContent']) || undefined,
    drawTime,
    duration: duration || undefined,
    participants: pickNumberFromSources(sources, ['participants', 'count']) || 0,
    number: pickNumberFromSources(sources, ['number', 'prizeCount']) || 0,
    isParticipate: pickBooleanFromSources(sources, ['isParticipate']) ?? false,
    isShowParticipants: pickNumberFromSources(sources, ['isShowParticipants']) || 0,
    status: pickNumberFromSources(sources, ['status']) || 0,
    tips: pickStringFromSources(sources, ['tips', 'shelfTipWord']) || undefined,
    liveLotteryInfoList: normalizeWelfareFields(
      pickArrayFromSources(sources, ['liveLotteryInfoList', 'messageList']),
    ),
  }
}

function getWinnerIdentity(winner: JTLiveWelfareWinner) {
  const userId = String(winner.userId || '').trim()
  if (userId) {
    return `user:${userId}`
  }

  const id = winner.id == null ? '' : String(winner.id).trim()
  if (id) {
    return `id:${id}`
  }

  return JSON.stringify({
    nickname: String(winner.nickname || '').trim(),
    userName: String(winner.userName || '').trim(),
    avatar: String(winner.avatar || '').trim(),
    prizeName: String(winner.prizeName || '').trim(),
  })
}

function isCurrentUserWinner(list: JTLiveWelfareWinner[], currentUserId: string) {
  const normalizedUserId = String(currentUserId || '').trim()
  if (!normalizedUserId) {
    return false
  }

  return list.some((item) => {
    return normalizedUserId === String(item.userId || '').trim()
      || normalizedUserId === (item.id == null ? '' : String(item.id).trim())
  })
}

function normalizeWinnerList(list: unknown) {
  if (!Array.isArray(list)) {
    return []
  }

  const winnerMap = new Map<string, JTLiveWelfareWinner>()

  list.forEach((item) => {
    if (item == null) {
      return
    }

    let winner: JTLiveWelfareWinner | null = null

    if (typeof item === 'string' || typeof item === 'number') {
      const value = String(item).trim()
      if (!value) {
        return
      }

      winner = {
        id: value,
        userId: value,
        nickname: value,
      }
    }
    else if (typeof item === 'object') {
      const source = item as Record<string, any>
      const id = source.id ?? source.liveLotteryMemberId ?? source.memberId ?? source.userId
      const userId = String(source.userId ?? source.memberId ?? source.id ?? '').trim()
      const nickname = String(source.nickname ?? source.memberName ?? source.userName ?? source.name ?? '').trim()
      const userName = String(source.userName ?? source.memberName ?? source.nickname ?? source.name ?? '').trim()
      const avatar = String(source.avatar ?? source.headImg ?? source.avatarUrl ?? source.headUrl ?? '').trim()
      const prizeName = String(source.prizeName ?? source.livePrizeName ?? '').trim()

      if (id == null && !userId && !nickname && !userName) {
        return
      }

      winner = {
        id,
        userId: userId || undefined,
        nickname: nickname || undefined,
        userName: userName || undefined,
        avatar: avatar || undefined,
        prizeName: prizeName || undefined,
      }
    }

    if (!winner) {
      return
    }

    const identity = getWinnerIdentity(winner)
    if (!identity || winnerMap.has(identity)) {
      return
    }

    winnerMap.set(identity, winner)
  })

  return [...winnerMap.values()]
}

export function useLiveWelfare(options: UseLiveWelfareOptions) {
  const {
    courseStatus,
    popupBlocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    sendComment,
  } = options

  const eventBus = useEventBus()
  const userStore = useUserStoreWithoutSetup()
  const { getDateAfterCalibration } = useLocalTimeCalibration()

  const showWelfarePopup = ref(false)
  const welfareStatus = ref<JTLiveWelfareStatus>(JTLiveWelfareStatus.NotParticipate)
  const welfareInfo = ref<JTLiveWelfareInfo | null>(null)
  const isWelfareJoining = ref(false)
  const isWelfareSubmitting = ref(false)
  const isWelfareLoading = ref(false)
  const isWelfareWinnerListLoading = ref(false)
  const welfareWinnerList = ref<JTLiveWelfareWinner[]>([])
  const pendingAutoOpen = ref(false)
  const isParticipating = ref(false)

  const {
    countdownRemainingSeconds: welfareRemainingSeconds,
    startCountdownToTarget,
    stopCountdown,
  } = useRegisteredCountdown({
    namespace: TimerNamespace.ROOM,
    label: 'LiveWelfare',
  })
  let countdownTargetTime = 0

  const currentUserId = computed(() => String(userStore.userInfo?.id || ''))

  const showWelfareEntry = computed(() => {
    return liveRoomConfigReactive.roleType === RoleTypeEnum.Member
      && courseStatus.value === CourseStatusEnum.success
      && !!welfareInfo.value?.lotteryId
      && welfareStatus.value !== JTLiveWelfareStatus.Finished
  })

  const welfareEntryLabel = computed(() => {
    if (welfareStatus.value === JTLiveWelfareStatus.WinPrize || welfareStatus.value === JTLiveWelfareStatus.SubmitInfo) {
      return '领奖'
    }

    if (welfareRemainingSeconds.value > 0) {
      return formatCountdown(welfareRemainingSeconds.value)
    }

    return '福袋'
  })

  const welfarePrizeFields = computed(() => {
    return normalizeWelfareFields(welfareInfo.value?.liveLotteryInfoList || [])
  })

  function getCalibratedTimestamp() {
    return getDateAfterCalibration().getTime()
  }

  function stopCountdownTimer() {
    stopCountdown()
  }

  function finishWelfareFlow(clearInfo = true) {
    stopCountdownTimer()
    countdownTargetTime = 0
    showWelfarePopup.value = false
    pendingAutoOpen.value = false
    welfareStatus.value = JTLiveWelfareStatus.Finished
    welfareRemainingSeconds.value = 0
    welfareWinnerList.value = []
    isParticipating.value = false

    if (clearInfo) {
      welfareInfo.value = null
    }
  }

  function resetWelfareState() {
    stopCountdownTimer()
    countdownTargetTime = 0
    showWelfarePopup.value = false
    pendingAutoOpen.value = false
    welfareStatus.value = JTLiveWelfareStatus.NotParticipate
    welfareInfo.value = null
    welfareRemainingSeconds.value = 0
    isWelfareJoining.value = false
    isWelfareSubmitting.value = false
    isWelfareLoading.value = false
    isWelfareWinnerListLoading.value = false
    welfareWinnerList.value = []
    isParticipating.value = false
  }

  function queueOpenWelfarePopup() {
    if (popupBlocked.value) {
      pendingAutoOpen.value = true
      return
    }

    pendingAutoOpen.value = false
    showWelfarePopup.value = true
  }

  function updateRemainingSeconds() {
    if (!countdownTargetTime) {
      welfareRemainingSeconds.value = 0
      return
    }

    welfareRemainingSeconds.value = Math.max(
      0,
      Math.ceil((countdownTargetTime - getCalibratedTimestamp()) / 1000),
    )

    if (welfareRemainingSeconds.value <= 0) {
      stopCountdownTimer()
    }
  }

  function startWelfareCountdown(drawTime: unknown) {
    stopCountdownTimer()
    countdownTargetTime = toTimestamp(drawTime)
    updateRemainingSeconds()

    if (!countdownTargetTime || welfareRemainingSeconds.value <= 0) {
      return
    }

    startCountdownToTarget({
      targetTimestamp: countdownTargetTime,
      getNow: getCalibratedTimestamp,
      onTick: (remainingSeconds) => {
        welfareRemainingSeconds.value = remainingSeconds
      },
    })
  }

  async function loadWelfareParticipantsCount() {
    if (!welfareInfo.value?.lotteryId) {
      return
    }

    try {
      const count = await queryParticipantsCount(welfareInfo.value.lotteryId)
      welfareInfo.value = {
        ...welfareInfo.value,
        participants: normalizeNumber(count),
      }
    }
    catch {
      // 忽略人数同步失败，不阻塞主流程
    }
  }

  async function loadWelfareDetail(lotteryId?: string) {
    const targetLotteryId = lotteryId || welfareInfo.value?.lotteryId
    if (!targetLotteryId) {
      return null
    }

    try {
      const response = await lotteryGet({
        courseTplId: liveCourseDetailReactive.courseTplId,
        lotteryId: targetLotteryId,
      })
      const normalizedList = (Array.isArray(response) ? response : [response])
        .map(item => normalizeWelfareInfo(item, getCalibratedTimestamp()))
        .filter((item): item is JTLiveWelfareInfo => !!item)
      const matched = normalizedList.find(item => item.lotteryId === targetLotteryId) || normalizedList[0] || null

      if (matched && welfareInfo.value?.lotteryId === targetLotteryId) {
        welfareInfo.value = {
          ...welfareInfo.value,
          ...matched,
        }
      }

      return matched
    }
    catch {
      return null
    }
  }

  async function loadWelfareWinnerList(force = false, lotteryId?: string, silent = false) {
    const targetLotteryId = lotteryId || welfareInfo.value?.lotteryId
    if (!targetLotteryId) {
      welfareWinnerList.value = []
      return []
    }

    if (!force && welfareWinnerList.value.length > 0) {
      return welfareWinnerList.value
    }

    isWelfareWinnerListLoading.value = true

    try {
      const response = await lotteryQueryWinners(targetLotteryId)
      welfareWinnerList.value = normalizeWinnerList(response)
      return welfareWinnerList.value
    }
    catch (error) {
      if (!silent) {
        uni.showToast({
        title: error instanceof Error ? error.message : '中奖名单加载失败',
        icon: 'none',
      })
      }
      return null
    }
    finally {
      isWelfareWinnerListLoading.value = false
    }
  }

  async function applyWelfareWinningResult(
    payload: unknown,
    shouldOpenPopup: boolean,
  ) {
    const sources = collectInteractionPayloadSources(payload)
    const lotteryId = pickStringFromSources(sources, ['lotteryId', 'id']) || welfareInfo.value?.lotteryId
    const directWinnerList = normalizeWinnerList(
      pickArrayFromSources(sources, ['winnerList', 'winners']),
    )

    stopCountdownTimer()
    welfareRemainingSeconds.value = 0

    let hasResolvedWinnerList = false

    if (directWinnerList.length > 0) {
      welfareWinnerList.value = directWinnerList
      hasResolvedWinnerList = true
    }
    else if (lotteryId) {
      const winnerList = await loadWelfareWinnerList(true, lotteryId, true)
      hasResolvedWinnerList = winnerList !== null
    }

    const isWinFromPayload = pickBooleanFromSources(sources, ['isWin'])
    const isWin = isWinFromPayload
      ?? (hasResolvedWinnerList ? isCurrentUserWinner(welfareWinnerList.value, currentUserId.value) : undefined)

    if (isWin === true) {
      welfareStatus.value = JTLiveWelfareStatus.WinPrize
      if (shouldOpenPopup) {
        queueOpenWelfarePopup()
      }
      return
    }

    if (isParticipating.value) {
      welfareStatus.value = isWin === false
        ? JTLiveWelfareStatus.NotWinPrize
        : JTLiveWelfareStatus.ParticipateSuccess
      if (shouldOpenPopup) {
        queueOpenWelfarePopup()
      }
      return
    }

    finishWelfareFlow()
  }

  async function restoreCurrentWelfare() {
    // ✅ 业务状态检查：非成功状态下不加载福袋数据
    if (courseStatus.value !== CourseStatusEnum.success) {
      resetWelfareState()
      return
    }

    if (liveRoomConfigReactive.roleType !== RoleTypeEnum.Member || !liveCourseDetailReactive.courseTplId) {
      resetWelfareState()
      return
    }

    isWelfareLoading.value = true

    try {
      const response = await lotteryGet(liveCourseDetailReactive.courseTplId)
      if (!Array.isArray(response)) {
        finishWelfareFlow()
        return
      }

      const normalizedList = response
        .map(item => normalizeWelfareInfo(item, getCalibratedTimestamp()))
        .filter((item): item is JTLiveWelfareInfo => !!item)

      const now = getCalibratedTimestamp()
      const publishedItem = normalizedList.find((item) => {
        return normalizeNumber(item.status) === 1
          && (!item.drawTime || toTimestamp(item.drawTime) > now)
      }) || null

      if (publishedItem) {
        welfareInfo.value = publishedItem
        isParticipating.value = !!publishedItem.isParticipate
        welfareStatus.value = publishedItem.isParticipate
          ? JTLiveWelfareStatus.ParticipateSuccess
          : JTLiveWelfareStatus.NotParticipate
        startWelfareCountdown(publishedItem.drawTime)
        void loadWelfareDetail(publishedItem.lotteryId)
        void loadWelfareParticipantsCount()
        return
      }

      const endedParticipatedItem = normalizedList.find((item) => {
        return normalizeNumber(item.status) === 3 && !!item.isParticipate
      }) || null

      if (endedParticipatedItem) {
        welfareInfo.value = endedParticipatedItem
        isParticipating.value = true
        await applyWelfareWinningResult(endedParticipatedItem, false)
        return
      }

      finishWelfareFlow()
    }
    catch (error) {
      finishWelfareFlow()
      uni.showToast({
        title: error instanceof Error ? error.message : '福袋信息加载失败',
        icon: 'none',
      })
    }
    finally {
      isWelfareLoading.value = false
    }
  }

  function openWelfarePopup() {
    if (!showWelfareEntry.value) {
      return
    }

    queueOpenWelfarePopup()

    if (
      welfareStatus.value === JTLiveWelfareStatus.ParticipateSuccess
      && welfareRemainingSeconds.value <= 0
      && welfareInfo.value
    ) {
      void applyWelfareWinningResult(welfareInfo.value, false)
    }
  }

  function closeWelfarePopup() {
    showWelfarePopup.value = false

    if (welfareStatus.value === JTLiveWelfareStatus.NotWinPrize) {
      finishWelfareFlow()
    }
  }

  function setWelfarePopupVisible(value: boolean) {
    if (!value) {
      closeWelfarePopup()
      return
    }

    openWelfarePopup()
  }

  async function joinWelfare() {
    if (!isBusinessDataAllowed(courseStatus)) {
      console.debug('[useLiveWelfare] 状态不可播放，不参与福袋:', courseStatus!.value)
      return false
    }

    if (!welfareInfo.value?.lotteryId || !liveCourseDetailReactive.courseTplId || !liveCourseDetailReactive.id) {
      return false
    }

    if (isParticipating.value || isWelfareJoining.value) {
      uni.showToast({
        title: '您已经参与过了',
        icon: 'none',
      })
      return false
    }

    isWelfareJoining.value = true

    try {
      await lotteryJoin({
        data: {
          lotteryId: welfareInfo.value.lotteryId,
          courseTplId: liveCourseDetailReactive.courseTplId,
          courseId: liveCourseDetailReactive.id,
        },
      })

      isParticipating.value = true
      welfareStatus.value = JTLiveWelfareStatus.ParticipateSuccess
      welfareInfo.value = {
        ...welfareInfo.value,
        participants: normalizeNumber(welfareInfo.value.participants) + 1,
      }
      showWelfarePopup.value = false

      if (welfareInfo.value.comment) {
        void sendComment(welfareInfo.value.comment).catch(() => {})
      }

      uni.showToast({
        title: '参与成功，等待开奖',
        icon: 'none',
      })
      return true
    }
    catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : '参与失败，请稍后重试',
        icon: 'none',
      })
      return false
    }
    finally {
      isWelfareJoining.value = false
    }
  }

  function openWelfarePrizeForm() {
    if (welfareStatus.value !== JTLiveWelfareStatus.WinPrize) {
      return
    }

    welfareStatus.value = JTLiveWelfareStatus.SubmitInfo
    showWelfarePopup.value = true
  }

  async function submitWelfarePrize(fields: EditableWelfareField[]) {
    if (!welfareInfo.value?.lotteryId || !liveCourseDetailReactive.courseTplId) {
      return false
    }

    const normalizedFields = (fields || []).map((item) => {
      return {
        id: item.id,
        title: String(item.title || ''),
        type: item.type ?? 0,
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
        title: '领奖信息已提交',
        icon: 'none',
      })
      finishWelfareFlow()
      return true
    }

    isWelfareSubmitting.value = true

    try {
      await lotteryCommit({
        data: {
          lotteryId: welfareInfo.value.lotteryId,
          courseTplId: liveCourseDetailReactive.courseTplId,
          liveLotteryMemberInfoList: normalizedFields.map(item => ({
            lotteryId: welfareInfo.value?.lotteryId,
            courseTplId: liveCourseDetailReactive.courseTplId,
            info: item.value,
            infoType: item.type,
            memberId: userStore.userInfo?.id,
            title: item.title,
          })),
        },
      })

      uni.showToast({
        title: '领奖信息已提交',
        icon: 'none',
      })
      finishWelfareFlow()
      return true
    }
    catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : '提交失败，请稍后重试',
        icon: 'none',
      })
      return false
    }
    finally {
      isWelfareSubmitting.value = false
    }
  }

  eventBus.on(InteractionEvents.WELFARE_ISSUE, (event) => {
    // ✅ 业务状态检查：非成功状态下不处理福袋推送
    if (courseStatus.value !== CourseStatusEnum.success) {
      return
    }

    const payload = (event as { data?: unknown } | undefined)?.data
    const sources = collectInteractionPayloadSources(payload)
    const typedPayload = findTypedPayload(
      sources,
      ['lottery_publish_notify', 'lottery_winning_notify', 'lottery_cancel_notify', 'lottery_participant_update'],
    )

    switch (typedPayload?.type) {
      case 'lottery_publish_notify': {
        const nextInfo = normalizeWelfareInfo(typedPayload, getCalibratedTimestamp())
        if (!nextInfo) {
          return
        }

        welfareInfo.value = nextInfo
        isParticipating.value = !!nextInfo.isParticipate
        welfareStatus.value = nextInfo.isParticipate
          ? JTLiveWelfareStatus.ParticipateSuccess
          : JTLiveWelfareStatus.NotParticipate
        welfareWinnerList.value = []
        startWelfareCountdown(nextInfo.drawTime)
        void loadWelfareDetail(nextInfo.lotteryId)
        void loadWelfareParticipantsCount()
        break
      }
      case 'lottery_winning_notify':
        void applyWelfareWinningResult(typedPayload, true)
        break
      case 'lottery_cancel_notify':
        finishWelfareFlow()
        break
      case 'lottery_participant_update': {
        const lotteryId = pickStringFromSources(sources, ['lotteryId', 'id'])
        if (!welfareInfo.value?.lotteryId || !lotteryId || welfareInfo.value.lotteryId !== lotteryId) {
          return
        }

        const participantCount = pickNumberFromSources(sources, ['count', 'participants'])
        welfareInfo.value = {
          ...welfareInfo.value,
          participants: participantCount ?? welfareInfo.value.participants ?? 0,
        }
        break
      }
    }
  })

  watch(
    () => popupBlocked.value,
    (value) => {
      if (!value && pendingAutoOpen.value) {
        showWelfarePopup.value = true
        pendingAutoOpen.value = false
      }
    },
  )

  watch(
    () => [
      liveCourseDetailReactive.courseTplId,
      liveRoomConfigReactive.roleType,
      courseStatus.value, // ✅ 新增：监听 courseStatus 变化，确保状态变为 success 时重新加载福袋
    ],
    () => {
      resetWelfareState()
      void restoreCurrentWelfare()
    },
    { immediate: true },
  )

  return {
    showWelfareEntry,
    welfareEntryLabel,
    showWelfarePopup,
    welfareStatus,
    welfareInfo,
    welfareRemainingSeconds,
    welfarePrizeFields,
    isParticipating,
    isWelfareLoading,
    isWelfareJoining,
    isWelfareSubmitting,
    welfareWinnerList,
    isWelfareWinnerListLoading,
    openWelfarePopup,
    closeWelfarePopup,
    setWelfarePopupVisible,
    joinWelfare,
    openWelfarePrizeForm,
    submitWelfarePrize,
    loadWelfareWinnerList,
  }
}
