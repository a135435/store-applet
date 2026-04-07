/**
 * @module pages/index/hooks/useCompletionReward
 * @description useCompletionReward 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useCompletionReward 相关功能
 */

import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import { liveCompletion, videoCompletion } from '@/services/api/S/points'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'

interface UseCompletionRewardOptions {
  courseStatus: Ref<CourseStatusEnum>
  isMediaCompleted: Ref<boolean>
  watchedSeconds: Ref<number>
  liveSystemVarReactive: JTLiveSystemVar
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  flushWatchProgress: () => Promise<void>
}

const initRewardData = (): CompletionRewardData => ({
  firstTimeViewingPoint: 0,
  completionPoint: 0,
  continuousCompletionPoint: 0,
  continuousCompletionDay: 0,
})

export function useCompletionReward(options: UseCompletionRewardOptions) {
  const {
    courseStatus,
    isMediaCompleted,
    watchedSeconds,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
  } = options

  const showRewardPopup = ref(false)
  const isRewardLoading = ref(false)
  const rewardErrorMessage = ref('')
  const rewardData = ref<CompletionRewardData>(initRewardData())
  const hasLoadedReward = ref(false)

  const isRewardEnabled = computed(() => {
    return liveSystemVarReactive.isOpenMall
      && liveRoomConfigReactive.roleType === RoleTypeEnum.Member
      && !!liveCourseDetailReactive.id
  })

  const completionThreshold = computed(() => {
    if (!liveCourseDetailReactive.id) {
      return 0
    }

    if (liveCourseDetailReactive.playType === 1) {
      return Math.max(0, Number(liveCourseDetailReactive.completionTime || 0))
    }

    return Math.max(0, Math.ceil(liveCourseDetailReactive.duration * (liveRoomConfigReactive.periodPercent / 100)))
  })

  const remainingCompletionSeconds = computed(() => {
    return Math.max(0, completionThreshold.value - Number(watchedSeconds.value || 0))
  })

  const hasRewardValue = computed(() => {
    const current = rewardData.value
    return Number(current.firstTimeViewingPoint || 0) > 0
      || Number(current.completionPoint || 0) > 0
      || Number(current.continuousCompletionPoint || 0) > 0
  })

  const rewardEntryLabel = computed(() => {
    if (hasRewardValue.value) {
      return '已奖励'
    }

    if (isMediaCompleted.value) {
      return '领奖励'
    }

    return '待完播'
  })

  const showRewardEntry = computed(() => {
    return isRewardEnabled.value
      && (isMediaCompleted.value || hasRewardValue.value || !!rewardErrorMessage.value)
  })

  const rewardStatusTitle = computed(() => {
    if (rewardErrorMessage.value) {
      return '奖励同步失败'
    }

    if (!isMediaCompleted.value) {
      return '尚未达到完播条件'
    }

    if (hasRewardValue.value) {
      return '完播奖励已到账'
    }

    return '已完成观看'
  })

  const rewardStatusText = computed(() => {
    if (rewardErrorMessage.value) {
      return rewardErrorMessage.value
    }

    if (!isMediaCompleted.value) {
      return remainingCompletionSeconds.value > 0
        ? `再观看 ${remainingCompletionSeconds.value} 秒即可解锁完播奖励`
        : '继续观看即可解锁完播奖励'
    }

    if (hasRewardValue.value) {
      const messages: string[] = []
      if (Number(rewardData.value.completionPoint || 0) > 0) {
        messages.push(`今日完播 +${rewardData.value.completionPoint} 积分`)
      }
      if (Number(rewardData.value.continuousCompletionPoint || 0) > 0) {
        messages.push(`连续完播 +${rewardData.value.continuousCompletionPoint} 积分`)
      }
      if (Number(rewardData.value.firstTimeViewingPoint || 0) > 0) {
        messages.push(`首次观看 +${rewardData.value.firstTimeViewingPoint} 积分`)
      }
      return messages.join('，')
    }

    return '当前已达到完播条件，暂未获取到新的积分奖励'
  })

  function resetState() {
    showRewardPopup.value = false
    isRewardLoading.value = false
    rewardErrorMessage.value = ''
    rewardData.value = initRewardData()
    hasLoadedReward.value = false
  }

  async function loadCompletionReward(force = false) {
    const isLiveCompletion = liveCourseDetailReactive.playType === 1
      && liveCourseDetailReactive.hasLivePlayback !== 1

    if (!isRewardEnabled.value || (!isLiveCompletion && !liveCourseDetailReactive.videoEntityId)) {
      return
    }

    if (!isMediaCompleted.value) {
      return
    }

    if (courseStatus.value !== CourseStatusEnum.success) {
      return
    }

    if (hasLoadedReward.value && !force) {
      return
    }

    isRewardLoading.value = true
    rewardErrorMessage.value = ''

    try {
      if (isLiveCompletion) {
        try {
          await flushWatchProgress()
        }
        catch (error) {
          console.warn('[useCompletionReward] 完播奖励前同步观看进度失败:', error)
        }
      }

      const resp = isLiveCompletion
        ? await liveCompletion({
            liveId: liveCourseDetailReactive.id,
            courseId: liveCourseDetailReactive.id,
            watchTime: Math.max(0, Number(watchedSeconds.value || 0)),
          })
        : await videoCompletion({
            courseId: liveCourseDetailReactive.id,
            videoId: liveCourseDetailReactive.videoEntityId,
          })

      if (typeof resp === 'string') {
        rewardErrorMessage.value = resp
        return
      }

      rewardData.value = {
        firstTimeViewingPoint: Number(resp.firstTimeViewingPoint || 0),
        completionPoint: Number(resp.completionPoint || 0),
        continuousCompletionPoint: Number(resp.continuousCompletionPoint || 0),
        continuousCompletionDay: Number(resp.continuousCompletionDay || 0),
      }
      hasLoadedReward.value = true
    }
    catch (error) {
      rewardErrorMessage.value = error instanceof Error ? error.message : '奖励同步失败，请稍后重试'
    }
    finally {
      isRewardLoading.value = false
    }
  }

  function openRewardPopup() {
    if (!showRewardEntry.value) {
      return
    }

    showRewardPopup.value = true
    if (isMediaCompleted.value) {
      void loadCompletionReward()
    }
  }

  function closeRewardPopup() {
    showRewardPopup.value = false
  }

  function setRewardPopupVisible(value: boolean) {
    if (!value) {
      closeRewardPopup()
      return
    }

    openRewardPopup()
  }

  watch(
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.videoEntityId],
    resetState,
  )

  watch(
    () => isMediaCompleted.value,
    (completed) => {
      // 对齐 S/Demo：恢复历史完播状态时不在初始化阶段自动补拉奖励，
      // 仅在当前会话内真实从未完播进入完播时触发。
      if (completed) {
        void loadCompletionReward()
      }
    },
  )

  return {
    showRewardEntry,
    showRewardPopup,
    isRewardLoading,
    rewardErrorMessage,
    rewardData,
    hasLoadedReward,
    completionThreshold,
    remainingCompletionSeconds,
    rewardEntryLabel,
    rewardStatusTitle,
    rewardStatusText,
    openRewardPopup,
    closeRewardPopup,
    setRewardPopupVisible,
    loadCompletionReward,
  }
}
