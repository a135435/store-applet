/**
 * @module pages/index/hooks/useLiveCheckIn
 * @description 直播签到 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间签到功能，包括随机签到时间点和场控推送签到。
 * 支持两种签到模式：
 * 1. 随机签到：根据观看进度在预设时间点弹出签到
 * 2. 场控签到：场控推送签到消息，实时弹出签到窗口
 *
 * @features
 * - 签到时间点计算：基于确定性随机算法生成签到时间
 * - 队列管理：签到时间点按顺序弹出
 * - 场控签到支持：接收 IM 推送的签到开始/结束/统计消息
 * - 签到倒计时：场控签到支持倒计时关闭
 * - 签到状态展示：当前签到次数、是否全部完成
 * - 弹窗阻塞控制：其他弹窗显示时延迟签到弹窗
 *
 * @param options 配置选项
 * @param options.watchedSeconds - 已观看秒数
 * @param options.blocked - 是否被其他弹窗阻塞
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 *
 * @example
 * ```typescript
 * const {
 *   showCheckInPopup,
 *   isCheckInAllSuccess,
 *   activateCheckInFlow,
 *   handleCheckInSuccess,
 * } = useLiveCheckIn({
 *   watchedSeconds,
 *   blocked,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 * })
 * ```
 */

import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { InteractionEvents } from '@/subPackages/JTLive/core/event/types'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'
import {
  collectInteractionPayloadSources,
  findTypedPayload,
  pickNumberFromSources,
  pickStringFromSources,
} from './interactionPayload'

interface UseLiveCheckInOptions {
  watchedSeconds: Ref<number>
  blocked: Ref<boolean>
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
}

interface JTLiveSocketCheckInInfo {
  checkInId: string
  duration: number
  rewardPoints?: number
  participantsCount?: number
  successCount?: number
}

function createDeterministicSeed(source: string) {
  let hash = 2166136261

  for (let index = 0; index < source.length; index++) {
    hash ^= source.charCodeAt(index)
    hash = Math.imul(hash, 16777619) >>> 0
  }

  return hash >>> 0
}

function resolveCheckInTimeBySeed(seed: number, index: number, minTime: number, maxTime: number) {
  const timeRange = maxTime - minTime
  if (timeRange <= 0) {
    return minTime
  }

  const mixedSeed = Math.imul((seed ^ Math.imul(index + 1, 2654435761)) >>> 0, 1597334677) >>> 0
  return minTime + (mixedSeed % timeRange)
}

function computeCheckInTime(startTime: number, count: number, endTime: number, seedSource: string) {
  const validStartTime = Math.max(startTime + 2, 10)
  const validTimeRange = endTime - validStartTime

  if (count <= 0 || validTimeRange <= 0) {
    return []
  }

  const intervalDuration = Math.floor(validTimeRange / count)
  const points: number[] = []
  let lastCheckInTime = 0
  const seed = createDeterministicSeed(seedSource)

  for (let index = 0; index < count; index++) {
    const intervalStart = validStartTime + index * intervalDuration
    const intervalEnd = index === count - 1
      ? endTime
      : validStartTime + (index + 1) * intervalDuration
    const minTime = index === 0
      ? intervalStart
      : Math.max(intervalStart, lastCheckInTime + 60)
    const maxTime = intervalEnd

    if (minTime >= maxTime) {
      continue
    }

    const checkInTime = resolveCheckInTimeBySeed(seed, index, minTime, maxTime)
    points.push(checkInTime)
    lastCheckInTime = checkInTime
  }

  return points.sort((prev, next) => prev - next)
}

export function useLiveCheckIn(options: UseLiveCheckInOptions) {
  const {
    watchedSeconds,
    blocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
  } = options

  const eventBus = useEventBus()
  const showCheckInPopup = ref(false)
  const checkInPoints = ref<number[]>([])
  const pendingCheckInQueue = ref<number[]>([])
  const currentCheckInCount = ref(0)
  const hasActivatedFlow = ref(false)
  const currentPopupSource = ref<'random' | 'socket' | null>(null)
  const socketCheckInInfo = ref<JTLiveSocketCheckInInfo | null>(null)
  const dismissedSocketCheckInId = ref('')

  const requiredCheckInCount = computed(() => {
    return Math.max(0, Number(liveCourseDetailReactive.frontRandomSignInCount || 0))
  })

  const isCheckInRequired = computed(() => {
    return liveRoomConfigReactive.roleType === RoleTypeEnum.Member
      && liveCourseDetailReactive.status === CourseStatusEnum.success
      && liveCourseDetailReactive.frontSignIn === 1
      && requiredCheckInCount.value > 0
  })

  const isSocketCheckInActive = computed(() => {
    return !!socketCheckInInfo.value?.checkInId
  })
  const currentWatchSeconds = computed(() => {
    return Math.max(
      0,
      Math.floor(Number(watchedSeconds.value || 0)),
      Math.floor(Number(liveCourseDetailReactive.watchSec || 0)),
    )
  })
  const activeCheckInId = computed(() => socketCheckInInfo.value?.checkInId || '')
  const checkInRewardPoints = computed(() => Number(socketCheckInInfo.value?.rewardPoints || 0))
  const checkInParticipantsCount = computed(() => Number(socketCheckInInfo.value?.participantsCount || 0))
  const checkInSuccessCount = computed(() => Number(socketCheckInInfo.value?.successCount || 0))

  const isCheckInAllSuccess = computed(() => {
    if (isSocketCheckInActive.value) {
      return false
    }

    if (!isCheckInRequired.value) {
      return true
    }

    return currentCheckInCount.value >= requiredCheckInCount.value
  })

  const checkInCountdownSeconds = computed(() => {
    return Math.max(1, Math.floor(Number(socketCheckInInfo.value?.duration || 60)))
  })

  function normalizeSocketCheckInInfo(payload: unknown): JTLiveSocketCheckInInfo | null {
    const sources = collectInteractionPayloadSources(payload)
    const typedPayload = findTypedPayload(sources, ['check_in_start']) || sources[0]

    if (!typedPayload) {
      return null
    }

    const checkInId = pickStringFromSources(sources, ['checkInId', 'id'])
    if (!checkInId) {
      return null
    }

    return {
      checkInId,
      duration: pickNumberFromSources(sources, ['duration', 'countDown', 'countdown']) || 60,
      rewardPoints: pickNumberFromSources(sources, ['rewardPoints', 'points']) || 0,
      participantsCount: pickNumberFromSources(sources, ['participantsCount', 'totalParticipants']) || 0,
      successCount: pickNumberFromSources(sources, ['successCount']) || 0,
    }
  }

  function clearSocketCheckIn() {
    socketCheckInInfo.value = null
    dismissedSocketCheckInId.value = ''
    if (currentPopupSource.value === 'socket') {
      currentPopupSource.value = null
    }
  }

  function buildCheckInPoints() {
    if (!isCheckInRequired.value) {
      return []
    }

    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))
    if (duration <= 0) {
      return []
    }

    const popupTriggeredCount = Math.max(
      Number(liveCourseDetailReactive.frontPopUpSignInCount || 0),
      Number(liveCourseDetailReactive.frontNowSignInCount || 0),
    )
    const remainingCheckInCount = requiredCheckInCount.value > popupTriggeredCount
      ? requiredCheckInCount.value - popupTriggeredCount
      : 0

    if (remainingCheckInCount <= 0) {
      return []
    }

    const watchedStart = currentWatchSeconds.value
    const startTime = Math.min(duration, watchedStart)
    const periodPercentDuration = Math.max(
      0,
      Math.floor(duration * (Number(liveRoomConfigReactive.periodPercent || 100) / 100)),
    )

    let endTime = periodPercentDuration
    if (liveCourseDetailReactive.playType === 1) {
      const minimumEndTime = startTime + remainingCheckInCount * 60
      endTime = Math.min(duration, Math.max(periodPercentDuration, minimumEndTime))
    }

    const normalizedEndTime = Math.max(startTime, endTime)
    const seedSource = [
      liveCourseDetailReactive.id,
      liveCourseDetailReactive.playType,
      startTime,
      normalizedEndTime,
      remainingCheckInCount,
      popupTriggeredCount,
    ].join('_')

    return computeCheckInTime(startTime, remainingCheckInCount, normalizedEndTime, seedSource)
  }

  function tryOpenCheckInPopup() {
    if (showCheckInPopup.value || blocked.value || isCheckInAllSuccess.value) {
      return
    }

    const activeSocketCheckInId = socketCheckInInfo.value?.checkInId || ''
    if (activeSocketCheckInId && dismissedSocketCheckInId.value !== activeSocketCheckInId) {
      currentPopupSource.value = 'socket'
      showCheckInPopup.value = true
      return
    }

    if (!pendingCheckInQueue.value.length) {
      return
    }

    pendingCheckInQueue.value.shift()
    currentPopupSource.value = 'random'
    showCheckInPopup.value = true
  }

  function resetCheckInState() {
    currentCheckInCount.value = Math.max(0, Number(liveCourseDetailReactive.frontNowSignInCount || 0))
    showCheckInPopup.value = false
    currentPopupSource.value = null
    pendingCheckInQueue.value = []
    checkInPoints.value = []
    hasActivatedFlow.value = false
    socketCheckInInfo.value = null
    dismissedSocketCheckInId.value = ''
  }

  function activateCheckInFlow() {
    if (hasActivatedFlow.value) {
      return
    }

    hasActivatedFlow.value = true
    checkInPoints.value = buildCheckInPoints()
    collectReadyCheckInPoints(currentWatchSeconds.value)
  }

  function collectReadyCheckInPoints(currentSeconds: number) {
    if (!isCheckInRequired.value || isCheckInAllSuccess.value || !!socketCheckInInfo.value?.checkInId) {
      return
    }

    const normalizedSeconds = Math.max(0, Math.floor(Number(currentSeconds || 0)))
    const readyPoints = checkInPoints.value.filter(point => point <= normalizedSeconds)
    if (!readyPoints.length) {
      return
    }

    checkInPoints.value = checkInPoints.value.filter(point => point > normalizedSeconds)
    pendingCheckInQueue.value.push(...readyPoints)
    tryOpenCheckInPopup()
  }

  function closeCheckIn() {
    if (currentPopupSource.value === 'socket' && socketCheckInInfo.value?.checkInId) {
      dismissedSocketCheckInId.value = socketCheckInInfo.value.checkInId
    }

    showCheckInPopup.value = false
    currentPopupSource.value = null
    tryOpenCheckInPopup()
  }

  function setCheckInPopupVisible(value: boolean) {
    showCheckInPopup.value = value
    if (!value) {
      if (currentPopupSource.value === 'socket' && socketCheckInInfo.value?.checkInId) {
        dismissedSocketCheckInId.value = socketCheckInInfo.value.checkInId
      }

      currentPopupSource.value = null
      tryOpenCheckInPopup()
    }
  }

  function handleCheckInSuccess() {
    currentCheckInCount.value += 1
    liveCourseDetailReactive.frontNowSignInCount = currentCheckInCount.value

    if (currentPopupSource.value === 'socket') {
      clearSocketCheckIn()
    }

    if (isCheckInAllSuccess.value) {
      pendingCheckInQueue.value = []
      checkInPoints.value = []
    }
  }

  function handleSocketCheckInStart(payload: unknown) {
    if (liveRoomConfigReactive.roleType !== RoleTypeEnum.Member) {
      return
    }

    const nextInfo = normalizeSocketCheckInInfo(payload)
    if (!nextInfo) {
      return
    }

    socketCheckInInfo.value = nextInfo
    dismissedSocketCheckInId.value = ''
    tryOpenCheckInPopup()
  }

  function handleSocketCheckInEnd(payload: unknown) {
    const sources = collectInteractionPayloadSources(payload)
    const checkInId = pickStringFromSources(sources, ['checkInId', 'id']) || socketCheckInInfo.value?.checkInId
    if (!checkInId || socketCheckInInfo.value?.checkInId !== checkInId) {
      return
    }

    showCheckInPopup.value = false
    currentPopupSource.value = null
    clearSocketCheckIn()
  }

  function handleSocketCheckInStats(payload: unknown) {
    if (!socketCheckInInfo.value?.checkInId) {
      return
    }

    const sources = collectInteractionPayloadSources(payload)
    const checkInId = pickStringFromSources(sources, ['checkInId', 'id'])
    if (!checkInId || socketCheckInInfo.value.checkInId !== checkInId) {
      return
    }

    socketCheckInInfo.value = {
      ...socketCheckInInfo.value,
      rewardPoints: pickNumberFromSources(sources, ['rewardPoints', 'points'])
        ?? socketCheckInInfo.value.rewardPoints,
      participantsCount: pickNumberFromSources(sources, ['participantsCount', 'totalParticipants'])
        ?? socketCheckInInfo.value.participantsCount,
      successCount: pickNumberFromSources(sources, ['successCount'])
        ?? socketCheckInInfo.value.successCount,
    }
  }

  eventBus.on(InteractionEvents.CHECK_IN, (event) => {
    const payload = (event as { data?: unknown } | undefined)?.data
    const sources = collectInteractionPayloadSources(payload)
    const typedPayload = findTypedPayload(sources, ['check_in_start', 'check_in_end', 'check_in_stats'])

    switch (typedPayload?.type) {
      case 'check_in_start':
        handleSocketCheckInStart(typedPayload)
        break
      case 'check_in_end':
        handleSocketCheckInEnd(typedPayload)
        break
      case 'check_in_stats':
        handleSocketCheckInStats(typedPayload)
        break
    }
  })

  watch(
    () => [
      liveCourseDetailReactive.id,
      liveCourseDetailReactive.status,
      liveCourseDetailReactive.frontSignIn,
      liveCourseDetailReactive.frontRandomSignInCount,
      liveCourseDetailReactive.frontPopUpSignInCount,
      liveCourseDetailReactive.duration,
      liveCourseDetailReactive.playType,
      liveRoomConfigReactive.roleType,
      liveRoomConfigReactive.periodPercent,
    ],
    () => {
      resetCheckInState()
    },
    { immediate: true },
  )

  watch(
    () => currentWatchSeconds.value,
    (currentSeconds) => {
      if (!hasActivatedFlow.value) {
        return
      }

      collectReadyCheckInPoints(currentSeconds)
    },
  )

  watch(
    () => blocked.value,
    (isBlocked) => {
      if (!isBlocked) {
        tryOpenCheckInPopup()
      }
    },
  )

  return {
    showCheckInPopup,
    activeCheckInId,
    checkInCountdownSeconds,
    checkInRewardPoints,
    checkInParticipantsCount,
    checkInSuccessCount,
    currentCheckInCount,
    isCheckInAllSuccess,
    activateCheckInFlow,
    closeCheckIn,
    setCheckInPopupVisible,
    handleCheckInSuccess,
  }
}
