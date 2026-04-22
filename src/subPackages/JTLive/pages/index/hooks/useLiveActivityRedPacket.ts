import type { Ref } from 'vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  ActivityProgramStatusTypeEnum,
  ActivityProgramTypeEnum,
  getActivityProgram,
  getSendHbProgramId,
  redPacketGrabbing,
  type ActivityProgramItem,
} from '@/services/api/S/activityProgram'
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room'
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils'

interface UseLiveActivityRedPacketOptions {
  courseStatus: Ref<CourseStatusEnum>
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
}

function toDateTimeString(input: Date) {
  const year = input.getFullYear()
  const month = String(input.getMonth() + 1).padStart(2, '0')
  const day = String(input.getDate()).padStart(2, '0')
  const hour = String(input.getHours()).padStart(2, '0')
  const minute = String(input.getMinutes()).padStart(2, '0')
  const second = String(input.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`
}

function resolveProgramStartTimestamp(program: ActivityProgramItem, playStartTime: string) {
  if (!playStartTime) {
    return 0
  }
  const base = new Date(playStartTime.replace(' ', 'T')).getTime()
  if (!Number.isFinite(base) || base <= 0) {
    return 0
  }
  return base + Number(program.startMinutes || 0) * 60 * 1000
}

export function useLiveActivityRedPacket(options: UseLiveActivityRedPacketOptions) {
  const {
    courseStatus,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
  } = options

  const isLoading = ref(false)
  const isGrabbing = ref(false)
  const activityPrograms = ref<ActivityProgramItem[]>([])
  const claimedProgramIds = ref<string[]>([])
  let pollTimerId: TimerId | null = null

  const canUseActivityRedPacket = computed(() => {
    if (!isBusinessDataAllowed(courseStatus)) {
      return false
    }
    return liveRoomConfigReactive.roleType === RoleTypeEnum.Member
      && !!liveCourseDetailReactive.activityId
      && !!liveCourseDetailReactive.id
  })

  const availableProgram = computed(() => {
    if (!activityPrograms.value.length) {
      return null
    }

    const now = Date.now()
    return activityPrograms.value.find((program) => {
      if (
        program.status !== ActivityProgramStatusTypeEnum.InProgress
        && program.status !== ActivityProgramStatusTypeEnum.NotStarted
      ) {
        return false
      }

      if (claimedProgramIds.value.includes(program.id)) {
        return false
      }

      // 活动开始时间未到不展示入口，保持与参考链路“定时开放”一致。
      const startTimestamp = resolveProgramStartTimestamp(program, liveCourseDetailReactive.playStartTime)
      return startTimestamp <= 0 || now >= startTimestamp
    }) || null
  })

  const showActivityRedPacketEntry = computed(() => {
    return canUseActivityRedPacket.value && !!availableProgram.value
  })

  const activityRedPacketEntryLabel = computed(() => {
    const program = availableProgram.value
    if (!program) {
      return '活动红包'
    }

    if (program.type === ActivityProgramTypeEnum.NewMemberRedPacket) {
      return '新会员红包'
    }

    return '活动红包'
  })

  function clearPollTimer() {
    if (!pollTimerId) {
      return
    }
    globalTimerRegistry.clearTimeout(pollTimerId)
    pollTimerId = null
  }

  function scheduleNextPoll() {
    clearPollTimer()
    pollTimerId = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        pollTimerId = null
        void loadActivityPrograms(true)
      },
      3000,
      'LiveActivityRedPacket.poll',
    )
  }

  async function loadActivityPrograms(force = false) {
    if (!canUseActivityRedPacket.value || isLoading.value) {
      return
    }

    const activityId = String(liveCourseDetailReactive.activityId || '')
    if (!activityId) {
      activityPrograms.value = []
      claimedProgramIds.value = []
      return
    }

    isLoading.value = true
    try {
      // 先取已领取 programId，再取活动列表，前端做一次差集过滤。
      const [historyList, programs] = await Promise.all([
        getSendHbProgramId(activityId),
        getActivityProgram({
          courseId: liveCourseDetailReactive.id,
          campPeriodId: liveCourseDetailReactive.campPeriodId || undefined,
          activityId,
        }),
      ])

      claimedProgramIds.value = Array.isArray(historyList) ? historyList.map(item => String(item)) : []
      activityPrograms.value = Array.isArray(programs)
        ? programs.map(item => ({ ...item, id: String(item.id) }))
        : []
    }
    catch (error) {
      console.warn('[useLiveActivityRedPacket] 活动红包列表加载失败:', error)
    }
    finally {
      isLoading.value = false
      // 保持轻量轮询，和参考链路一致持续同步活动状态
      if (canUseActivityRedPacket.value) {
        scheduleNextPoll()
      }
    }
  }

  async function grabActivityRedPacket() {
    const program = availableProgram.value
    if (!program || isGrabbing.value) {
      return
    }

    isGrabbing.value = true
    try {
      const result = await redPacketGrabbing({
        courseId: liveCourseDetailReactive.id,
        programId: String(program.id),
        programType: program.type,
        activityId: String(liveCourseDetailReactive.activityId || ''),
        campPeriodId: liveCourseDetailReactive.campPeriodId || undefined,
        coursePlayStartTime: liveCourseDetailReactive.playStartTime,
        coursePlayEndTime: liveCourseDetailReactive.playEndTime,
        intoDate: toDateTimeString(new Date()),
      })

      claimedProgramIds.value = [...new Set([...claimedProgramIds.value, String(program.id)])]
      activityPrograms.value = activityPrograms.value.filter(item => String(item.id) !== String(program.id))

      const money = Number((result as any)?.money || 0)
      const message = money > 0
        ? `恭喜获得${(money / 100).toFixed(2)}元红包`
        : '红包领取成功'
      uni.showToast({
        title: message,
        icon: 'none',
      })
    }
    catch (error) {
      console.warn('[useLiveActivityRedPacket] 活动红包领取失败:', error)
      uni.showToast({
        title: '领取失败，请稍后再试',
        icon: 'none',
      })
    }
    finally {
      isGrabbing.value = false
      void loadActivityPrograms(true)
    }
  }

  watch(
    () => [
      canUseActivityRedPacket.value,
      liveCourseDetailReactive.id,
      liveCourseDetailReactive.activityId,
      liveCourseDetailReactive.campPeriodId,
      liveCourseDetailReactive.playStartTime,
      liveCourseDetailReactive.playEndTime,
    ],
    ([enabled]) => {
      clearPollTimer()
      if (!enabled) {
        activityPrograms.value = []
        claimedProgramIds.value = []
        return
      }
      void loadActivityPrograms(true)
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    clearPollTimer()
  })

  return {
    showActivityRedPacketEntry,
    activityRedPacketEntryLabel,
    isActivityRedPacketLoading: isLoading,
    isActivityRedPacketGrabbing: isGrabbing,
    loadActivityPrograms,
    grabActivityRedPacket,
  }
}
