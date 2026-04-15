/**
 * @module pages/index/hooks/useCompletionReward
 * @description 完播奖励 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间/录播完播奖励功能，包括积分奖励的计算、展示和领取。
 * 支持直播完播和录播完播两种场景，自动判断奖励条件并展示奖励弹窗。
 *
 * @features
 * - 完播门槛计算：直播按固定时间，录播按百分比
 * - 剩余时间计算：显示距离完播还需观看的时间
 * - 奖励领取：支持首次观看、每日完播、连续完播三种奖励类型
 * - 奖励状态展示：已奖励/待完播/领奖励等不同状态文案
 * - 进度同步：直播完播时自动同步观看进度再请求奖励
 *
 * @param options 配置选项
 * @param options.courseStatus - 课程状态
 * @param options.isMediaCompleted - 是否已完成观看（达到完播条件）
 * @param options.watchedSeconds - 已观看秒数
 * @param options.liveSystemVarReactive - 系统变量配置
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 * @param options.flushWatchProgress - 同步观看进度函数
 *
 * @example
 * ```typescript
 * const {
 *   showRewardEntry,
 *   showRewardPopup,
 *   rewardData,
 *   openRewardPopup,
 * } = useCompletionReward({
 *   courseStatus,
 *   isMediaCompleted,
 *   watchedSeconds,
 *   liveSystemVarReactive,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 *   flushWatchProgress,
 * })
 * ```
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
  // 弹窗打开时隐藏入口，弹窗关闭后根据领取状态决定是否恢复
  const hideEntryForPopup = ref(false)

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
    if (!isRewardEnabled.value || courseStatus.value !== CourseStatusEnum.success) {
      // 调试日志：帮助排查积分入口不显示的原因
      if (!isRewardEnabled.value) {
        console.debug('[useCompletionReward] isRewardEnabled=false, 原因:', {
          isOpenMall: liveSystemVarReactive.isOpenMall,
          roleType: liveRoomConfigReactive.roleType,
          expectedRole: RoleTypeEnum.Member,
          roleMatch: liveRoomConfigReactive.roleType === RoleTypeEnum.Member,
          courseId: liveCourseDetailReactive.id,
        })
      }
      return false
    }

    // 弹窗打开时隐藏入口
    if (hideEntryForPopup.value) {
      return false
    }

    // 已领取积分奖励后隐藏入口（奖励值 > 0 表示已领取）
    if (hasRewardValue.value) {
      return false
    }

    // 已完播后，只有“奖励加载中”或“加载失败可重试”才保留入口；
    // 如果接口已明确返回 0 积分，则隐藏空入口。
    if (isMediaCompleted.value) {
      if (isRewardLoading.value || !hasLoadedReward.value) {
        return true
      }

      return !!rewardErrorMessage.value
    }

    // 未完播时保留“待解锁”入口，用于展示完播进度和奖励预期。
    return completionThreshold.value > 0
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
    hideEntryForPopup.value = false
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

    // 防止重复请求：已在加载中或已加载完成（非强制刷新时）
    if (isRewardLoading.value) {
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

    // 弹窗打开时隐藏入口
    hideEntryForPopup.value = true
    showRewardPopup.value = true
    if (isMediaCompleted.value) {
      void loadCompletionReward()
    }
  }

  function closeRewardPopup() {
    showRewardPopup.value = false
    // 弹窗关闭后恢复入口显示（如果已领取积分，showRewardEntry 会自动返回 false）
    hideEntryForPopup.value = false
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
    () => {
      resetState()
      // 初始化时，如果已达到完播条件，立即请求接口判断历史领取状态
      // 这样已领取的积分不会显示入口
      if (isRewardEnabled.value && isMediaCompleted.value && courseStatus.value === CourseStatusEnum.success) {
        void loadCompletionReward()
      }
    },
  )

  watch(
    () => isMediaCompleted.value,
    (completed) => {
      // 当前会话内从未完播进入完播时触发积分领取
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
