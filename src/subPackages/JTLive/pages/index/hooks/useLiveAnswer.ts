/**
 * @module pages/index/hooks/useLiveAnswer
 * @description 直播答题考核 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间答题考核功能，包括题目展示、答案提交、奖励发放。
 * 支持多次答题、重置答题、答题限制等复杂业务规则。
 *
 * @features
 * - 答题限制判断：次数限制、完播门槛、签到前置条件
 * - 自动弹窗触发：达到触发条件时自动弹出答题窗口
 * - 答题结果处理：红包奖励、积分奖励、连续答题奖励
 * - 多轮答题支持：配置重置机制时支持多轮答题
 * - 答题状态展示：入口标签（考核/待完播/已答对等）
 * - 奖励隐藏配置：支持隐藏红包金额
 *
 * @param options 配置选项
 * @param options.courseStatus - 课程状态
 * @param options.isCourseEnded - 课程是否结束
 * @param options.isCheckInAllSuccess - 是否完成签到
 * @param options.watchedSeconds - 已观看秒数
 * @param options.isMediaCompleted - 是否完成观看
 * @param options.liveSystemVarReactive - 系统变量配置
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 * @param options.flushWatchProgress - 同步观看进度函数
 *
 * @example
 * ```typescript
 * const {
 *   showAnswerEntry,
 *   answerEntryLabel,
 *   openAnswerPopup,
 *   submitAnswer,
 * } = useLiveAnswer({
 *   courseStatus,
 *   isCourseEnded,
 *   isCheckInAllSuccess,
 *   watchedSeconds,
 *   isMediaCompleted,
 *   liveSystemVarReactive,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 *   flushWatchProgress,
 * })
 * ```
 */

import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import { answerQuestions, type AnswerQuestionsParams } from '@/services/api/S/stream'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { JPopupNoticeTypeEnum } from '@/subPackages/JTLive/components/popup/JPopupNotice/type'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type {
  JTLiveCourseDetail,
  JTLiveQuestionGroup,
  JTLiveRoomConfig,
  JTLiveSystemVar,
} from '@/subPackages/JTLive/types/room'
import type { AnswerRewardResult } from '@/subPackages/JTLive/types/reward'
import {
  isAfterCourseSyncReturn,
  isAlreadyGetHBTodayReturn,
  isErrorAnswerReturn,
  isHBAndPointsReturn,
  isNewHBRulesBanedReturn,
  isOldHBRulesBanedReturn,
} from '@/subPackages/JTLive/utils/answerReturnAssert'
import { createCacheStorage } from '@/utils/cache/storage'
import { CacheConfig } from '@/utils/S/cache/config'

interface UseLiveAnswerOptions {
  courseStatus: Ref<CourseStatusEnum>
  isCourseEnded: Ref<boolean>
  isCheckInAllSuccess: Ref<boolean>
  watchedSeconds: Ref<number>
  isMediaCompleted: Ref<boolean>
  liveSystemVarReactive: JTLiveSystemVar
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
  flushWatchProgress: () => Promise<void>
}

const initAnswerRewardResult = (): AnswerRewardResult => ({
  answerMoney: 0,
  answerPoint: 0,
  continuousAnswerPoint: 0,
  continuousAnswerDay: 0,
  answerTimestamp: 0,
  newMemberMoney: 0,
})

function createInitialAnswerMap(questionList: JTLiveQuestionGroup[]) {
  return questionList.reduce<Record<string, string[]>>((result, item) => {
    result[item.questionId] = []
    return result
  }, {})
}

export function useLiveAnswer(options: UseLiveAnswerOptions) {
  const {
    courseStatus,
    isCourseEnded,
    isCheckInAllSuccess,
    watchedSeconds,
    isMediaCompleted,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
  } = options

  const userStore = useUserStoreWithoutSetup()
  const stateCacheStorage = createCacheStorage(CacheConfig.State)

  const showAnswerPopup = ref(false)
  const showAnswerResultPopup = ref(false)
  const showAnswerRewardPopup = ref(false)
  const answerValueMap = ref<Record<string, string[]>>({})
  const isAnswerSubmitting = ref(false)
  const answerStatusMessage = ref('')
  const answerResultMessage = ref('')
  const answerResultNoticeType = ref<JPopupNoticeTypeEnum>(JPopupNoticeTypeEnum.answerSuccessNoHB)
  const answerResultTimestamp = ref(0)
  const answerRewardResult = ref<AnswerRewardResult>(initAnswerRewardResult())
  const lastAutoOpenKey = ref('')

  const hasQuestions = computed(() => {
    return liveCourseDetailReactive.questionList.length > 0
  })

  const safeAnswerCount = computed(() => {
    return Math.max(0, Number(liveCourseDetailReactive.answerCount || 0))
  })

  const answerRound = computed(() => {
    const maxCount = Math.max(1, Number(liveSystemVarReactive.maxResetCount || 1))
    return liveSystemVarReactive.canReset
      ? Math.max(1, Math.ceil((safeAnswerCount.value + 1) / maxCount))
      : 1
  })

  const answerCompletionThreshold = computed(() => {
    const baseThreshold = liveCourseDetailReactive.playType === 1
      ? Math.max(0, Number(liveCourseDetailReactive.completionTime || 0))
      : Math.max(0, Math.ceil(liveCourseDetailReactive.duration * (liveRoomConfigReactive.periodPercent / 100)))

    return liveSystemVarReactive.canReset
      ? baseThreshold * answerRound.value
      : baseThreshold
  })

  const answerTriggerThreshold = computed(() => {
    const explicitTriggerSeconds = Math.max(0, Number(liveCourseDetailReactive.questionTriggerSeconds || 0))
    if (explicitTriggerSeconds > 0) {
      return explicitTriggerSeconds
    }

    return liveSystemVarReactive.isCanAnswerWhenCompleted
      ? answerCompletionThreshold.value
      : 0
  })

  const isAnswerCountAvailable = computed(() => {
    if (!hasQuestions.value) {
      return false
    }

    if (liveSystemVarReactive.canReset) {
      return true
    }

    if (liveCourseDetailReactive.answerCount === -1) {
      return false
    }

    return safeAnswerCount.value < Math.max(1, Number(liveSystemVarReactive.maxResetCount || 1))
  })

  const remainingAnswerAttempts = computed(() => {
    const maxCount = Math.max(1, Number(liveSystemVarReactive.maxResetCount || 1))
    if (liveSystemVarReactive.canReset) {
      const used = safeAnswerCount.value % maxCount
      return used === 0 ? maxCount : maxCount - used
    }

    return Math.max(0, maxCount - safeAnswerCount.value)
  })

  const hasMetAnswerWatchRequirement = computed(() => {
    if (!liveSystemVarReactive.isCanAnswerWhenCompleted) {
      return true
    }

    return isMediaCompleted.value || watchedSeconds.value >= answerCompletionThreshold.value
  })

  const hasMetAnswerTriggerRequirement = computed(() => {
    if (answerTriggerThreshold.value <= 0) {
      return true
    }

    return isMediaCompleted.value || watchedSeconds.value >= answerTriggerThreshold.value
  })

  const answerDisabledReason = computed(() => {
    if (!hasQuestions.value) {
      return '当前暂无考核题目'
    }

    if (liveRoomConfigReactive.roleType !== RoleTypeEnum.Member) {
      return '仅会员支持答题'
    }

    if (courseStatus.value === CourseStatusEnum.groupMgrDeleted) {
      return '当前直播已下架，暂不可答题'
    }

    if (courseStatus.value !== CourseStatusEnum.success) {
      return '当前状态不可答题'
    }

    if (isCourseEnded.value && !liveSystemVarReactive.allowAnswerAfterPlayEndTime) {
      return '直播已结束，暂不可答题'
    }

    if (liveCourseDetailReactive.isCorrect) {
      return '已答题正确'
    }

    if (!isCheckInAllSuccess.value) {
      return '请先完成签到后再答题'
    }

    if (!isAnswerCountAvailable.value) {
      return '当前答题次数已用完'
    }

    if (!hasMetAnswerWatchRequirement.value) {
      const remainingSeconds = Math.max(0, answerCompletionThreshold.value - watchedSeconds.value)
      return remainingSeconds > 0 ? `需再观看 ${remainingSeconds} 秒后才能提交` : '需完成观看后才能提交'
    }

    return ''
  })

  const answerOptionDisabled = computed(() => {
    return !!answerDisabledReason.value || isAnswerSubmitting.value
  })

  const answerEntryLabel = computed(() => {
    if (!hasQuestions.value) {
      return '无题目'
    }

    if (courseStatus.value === CourseStatusEnum.groupMgrDeleted) {
      return '已下架'
    }

    if (liveRoomConfigReactive.roleType !== RoleTypeEnum.Member) {
      return '不可答'
    }

    if (courseStatus.value !== CourseStatusEnum.success) {
      return '不可答'
    }

    if (isCourseEnded.value && !liveSystemVarReactive.allowAnswerAfterPlayEndTime) {
      return '已结束'
    }

    if (liveCourseDetailReactive.isCorrect) {
      return '已答对'
    }

    if (!isCheckInAllSuccess.value) {
      return '待签到'
    }

    if (!hasMetAnswerWatchRequirement.value) {
      return '待完播'
    }

    if (!isAnswerCountAvailable.value) {
      return '已达上限'
    }

    return '考核'
  })

  const isAnswerSubmitDisabled = computed(() => {
    return !!answerDisabledReason.value || isAnswerSubmitting.value
  })

  const answerCanReset = computed(() => {
    return !!liveSystemVarReactive.canReset
  })

  const answerSubmitText = computed(() => {
    if (isAnswerSubmitting.value) {
      return '提交中...'
    }

    if (liveCourseDetailReactive.isCorrect) {
      return '提交正确了，无需再次提交哦!'
    }

    if (courseStatus.value === CourseStatusEnum.groupMgrDeleted) {
      return '您要观看的直播已下架，谢谢'
    }

    if (!isAnswerCountAvailable.value) {
      return `已提交过 ${Math.max(1, Number(liveSystemVarReactive.maxResetCount || 1))} 次，无法提交了哦!`
    }

    if (isCourseEnded.value && !liveSystemVarReactive.allowAnswerAfterPlayEndTime) {
      return '考核已结束，停止提交'
    }

    return '提交'
  })

  const answerNoticeText = computed(() => {
    return answerStatusMessage.value || answerDisabledReason.value || ''
  })

  const answerAutoOpenKey = computed(() => {
    if (!liveCourseDetailReactive.id || !hasQuestions.value) {
      return ''
    }

    return `${liveCourseDetailReactive.id}:${answerRound.value}:${answerTriggerThreshold.value}`
  })

  const shouldAutoOpenAnswerPopup = computed(() => {
    if (!answerAutoOpenKey.value || lastAutoOpenKey.value === answerAutoOpenKey.value) {
      return false
    }

    if (!hasMetAnswerTriggerRequirement.value || !!answerDisabledReason.value) {
      return false
    }

    return !showAnswerPopup.value && !showAnswerResultPopup.value && !showAnswerRewardPopup.value
  })

  const answerRewardStatusTitle = computed(() => {
    if (answerRewardResult.value.continuousAnswerPoint > 0 && answerRewardResult.value.continuousAnswerDay > 0) {
      return `连续答对 ${answerRewardResult.value.continuousAnswerDay} 天`
    }

    if (
      answerRewardResult.value.answerMoney > 0
      && answerRewardResult.value.answerPoint <= 0
      && answerRewardResult.value.continuousAnswerPoint <= 0
    ) {
      return '红包奖励已到账'
    }

    if (hasAnswerRewardPayload(answerRewardResult.value)) {
      return '答题奖励已到账'
    }

    return '答题正确'
  })

  const answerRewardStatusText = computed(() => {
    const messages: string[] = []

    if (answerRewardResult.value.answerPoint > 0) {
      messages.push(`答题奖励 +${answerRewardResult.value.answerPoint} 积分`)
    }

    if (answerRewardResult.value.continuousAnswerPoint > 0 && answerRewardResult.value.continuousAnswerDay > 0) {
      messages.push(`连续答对 ${answerRewardResult.value.continuousAnswerDay} 天 +${answerRewardResult.value.continuousAnswerPoint} 积分`)
    }

    if (answerRewardResult.value.answerMoney > 0) {
      messages.push(`红包奖励 ${answerRewardResult.value.answerMoney} 元`)
    }

    return messages.join('，') || answerResultMessage.value || '答题正确'
  })

  function hasAnswerRewardPayload(payload: AnswerRewardResult) {
    return payload.answerMoney > 0
      || payload.answerPoint > 0
      || payload.continuousAnswerPoint > 0
  }

  function resetAnswerState() {
    answerValueMap.value = createInitialAnswerMap(liveCourseDetailReactive.questionList)
    showAnswerResultPopup.value = false
    showAnswerRewardPopup.value = false
    answerStatusMessage.value = ''
    answerResultMessage.value = ''
    answerResultNoticeType.value = JPopupNoticeTypeEnum.answerSuccessNoHB
    answerResultTimestamp.value = 0
    answerRewardResult.value = initAnswerRewardResult()
  }

  function logAnswerPopupState(label: string, extra: Record<string, unknown> = {}) {
    console.log(`[JTLive][AnswerPopup] ${label}`, {
      courseId: liveCourseDetailReactive.id,
      hasQuestions: hasQuestions.value,
      questionCount: liveCourseDetailReactive.questionList.length,
      showAnswerPopup: showAnswerPopup.value,
      showAnswerResultPopup: showAnswerResultPopup.value,
      showAnswerRewardPopup: showAnswerRewardPopup.value,
      answerDisabledReason: answerDisabledReason.value,
      isCheckInAllSuccess: isCheckInAllSuccess.value,
      watchedSeconds: watchedSeconds.value,
      answerTriggerThreshold: answerTriggerThreshold.value,
      answerCompletionThreshold: answerCompletionThreshold.value,
      ...extra,
    })
  }

  function openAnswerPopup(options?: { showDisabledToast?: boolean }) {
    const showDisabledToast = options?.showDisabledToast !== false
    logAnswerPopupState('open request')

    if (!hasQuestions.value) {
      logAnswerPopupState('open blocked', {
        reason: 'no_questions',
      })
      uni.showToast({
        title: '当前暂无考核题目',
        icon: 'none',
      })
      return false
    }

    if (answerDisabledReason.value) {
      // 统一在弹窗打开前拦截不可答状态，避免出现“弹框已开但提交必失败”的割裂体验。
      logAnswerPopupState('open blocked', {
        reason: answerDisabledReason.value,
      })
      if (showDisabledToast) {
        uni.showToast({
          title: answerDisabledReason.value,
          icon: 'none',
        })
      }
      return false
    }

    if (!Object.keys(answerValueMap.value).length) {
      resetAnswerState()
    }

    if (shouldAutoOpenAnswerPopup.value) {
      // 自动弹题一旦成功落地，立刻标记已消费，避免同一轮条件反复触发。
      markAnswerAutoOpenHandled()
    }

    showAnswerPopup.value = true
    logAnswerPopupState('visible set true')
    return true
  }

  function closeAnswerPopup() {
    showAnswerPopup.value = false
    logAnswerPopupState('visible set false')
  }

  function setAnswerPopupVisible(value: boolean) {
    showAnswerPopup.value = value
    logAnswerPopupState('set visible', {
      visible: value,
    })
  }

  function closeAnswerResultPopup() {
    showAnswerResultPopup.value = false
  }

  function closeAnswerRewardPopup() {
    showAnswerRewardPopup.value = false
  }

  function markAnswerAutoOpenHandled() {
    lastAutoOpenKey.value = answerAutoOpenKey.value
  }

  function setAnswerRewardPopupVisible(value: boolean) {
    showAnswerRewardPopup.value = value
  }

  function setAnswerResultPopupVisible(value: boolean) {
    showAnswerResultPopup.value = value
  }

  function openAnswerResultPopup(type: JPopupNoticeTypeEnum, timestamp = 0) {
    answerResultNoticeType.value = type
    answerResultTimestamp.value = timestamp
    showAnswerResultPopup.value = true
  }

  function updateAnswerValueMap(value: Record<string, string[]>) {
    answerValueMap.value = value
  }

  function validateAnswerValueMap() {
    const normalized: Record<string, string[]> = {}

    for (const question of liveCourseDetailReactive.questionList) {
      const current = Array.isArray(answerValueMap.value[question.questionId])
        ? answerValueMap.value[question.questionId].filter(Boolean)
        : []

      if (!current.length) {
        return null
      }

      normalized[question.questionId] = current
    }

    return normalized
  }

  async function submitAnswer() {
    if (isAnswerSubmitDisabled.value) {
      if (answerDisabledReason.value) {
        uni.showToast({
          title: answerDisabledReason.value,
          icon: 'none',
        })
      }
      return
    }

    const normalizedAnswers = validateAnswerValueMap()
    if (!normalizedAnswers) {
      uni.showToast({
        title: '还有未答选项哦!',
        icon: 'none',
      })
      return
    }

    const wxappEntityId = String(
      stateCacheStorage.get('id')
      || userStore.officialState?.id
      || '',
    )

    const params: AnswerQuestionsParams = {
      courseId: liveCourseDetailReactive.id,
      shareId: liveCourseDetailReactive.shareId,
      videoCode: '',
      videoId: liveCourseDetailReactive.videoEntityId,
      questionAnswerIds: normalizedAnswers,
      createBy: userStore.userInfo.id,
      groupMgrId: liveCourseDetailReactive.groupMgrId || userStore.userInfo.groupMgrId,
      dealerId: liveCourseDetailReactive.dealerId,
      wxappEntityId,
      playType: liveCourseDetailReactive.playType,
    }

    if (liveCourseDetailReactive.playType === 1) {
      params.completionSeconds = liveCourseDetailReactive.completionTime
    }

    isAnswerSubmitting.value = true
    showAnswerResultPopup.value = false
    showAnswerRewardPopup.value = false
    answerStatusMessage.value = ''
    answerResultMessage.value = ''
    answerRewardResult.value = initAnswerRewardResult()

    try {
      try {
        await flushWatchProgress()
      }
      catch (error) {
        console.warn('[useLiveAnswer] 答题前同步观看进度失败:', error)
      }

      const { data: resp, timestamp } = await answerQuestions(params)
      const responseTimestamp = Number(timestamp || 0)
      answerResultTimestamp.value = responseTimestamp

      if (isAfterCourseSyncReturn(resp)) {
        answerStatusMessage.value = '课程内容已更新，请重新进入后再答题'
        uni.showToast({
          title: answerStatusMessage.value,
          icon: 'none',
        })
        return
      }

      if (isHBAndPointsReturn(resp) || isNewHBRulesBanedReturn(resp)) {
        liveCourseDetailReactive.isCorrect = true
        answerResultMessage.value = '答题正确'

        const nextRewardResult = initAnswerRewardResult()
        nextRewardResult.answerTimestamp = responseTimestamp

        if (isHBAndPointsReturn(resp)) {
          nextRewardResult.answerMoney = Number(resp.answerMoney || 0)
          nextRewardResult.answerPoint = Number(resp.answerPoint || 0)
          nextRewardResult.continuousAnswerPoint = Number(resp.continuousAnswerPoint || 0)
          nextRewardResult.continuousAnswerDay = Number(resp.continuousAnswerDay || 0)
          nextRewardResult.newMemberMoney = Number(resp.newMemberMoney || 0)
        }
        else {
          nextRewardResult.answerPoint = Number(resp.answerPoint || 0)
          nextRewardResult.continuousAnswerPoint = Number(resp.continuousAnswerPoint || 0)
          nextRewardResult.continuousAnswerDay = Number(resp.continuousAnswerDay || 0)
        }

        // 如果配置了隐藏红包金额，则清零
        if (!liveSystemVarReactive.isShowHbAmount) {
          nextRewardResult.answerMoney = 0
          nextRewardResult.newMemberMoney = 0
        }

        answerRewardResult.value = nextRewardResult

        if (hasAnswerRewardPayload(nextRewardResult)) {
          showAnswerRewardPopup.value = true
        }
        else {
          openAnswerResultPopup(JPopupNoticeTypeEnum.answerSuccessNoHB, responseTimestamp)
        }
        return
      }

      if (isAlreadyGetHBTodayReturn(resp)) {
        liveCourseDetailReactive.isCorrect = true
        answerResultMessage.value = '答题正确，今日奖励已领取'
        openAnswerResultPopup(JPopupNoticeTypeEnum.alreadyGetHBToday, responseTimestamp)
        return
      }

      if (isOldHBRulesBanedReturn(resp)) {
        liveCourseDetailReactive.isCorrect = true
        answerResultMessage.value = '答题正确'
        openAnswerResultPopup(JPopupNoticeTypeEnum.answerSuccessNoHB, responseTimestamp)
        return
      }

      if (typeof resp === 'string' && resp === '恭喜答题正确') {
        liveCourseDetailReactive.isCorrect = true
        answerResultMessage.value = '答题正确'
        openAnswerResultPopup(JPopupNoticeTypeEnum.answerSuccessNoHB, responseTimestamp)
        return
      }

      if (isErrorAnswerReturn(resp)) {
        liveCourseDetailReactive.answerCount = Number(resp.answerCount || 0)
        answerResultMessage.value = '答题未通过，请继续学习'

        if (
          (resp.answerCount % Math.max(1, Number(liveSystemVarReactive.maxResetCount || 1)) === 0)
          && liveSystemVarReactive.canReset
        ) {
          answerStatusMessage.value = '本轮次数已用完，请继续观看后再进入下一轮答题'
        }

        openAnswerResultPopup(JPopupNoticeTypeEnum.answerError, responseTimestamp)
        return
      }

      answerResultMessage.value = '答题结果已提交'
      uni.showToast({
        title: answerResultMessage.value,
        icon: 'none',
      })
    }
    catch (error) {
      const message = error instanceof Error ? error.message : '答题提交失败'
      answerStatusMessage.value = message
      uni.showToast({
        title: message,
        icon: 'none',
      })
    }
    finally {
      isAnswerSubmitting.value = false
    }
  }

  watch(
    () => [liveCourseDetailReactive.id, liveCourseDetailReactive.questionList.length],
    () => {
      resetAnswerState()
      showAnswerPopup.value = false
      lastAutoOpenKey.value = ''
    },
    { immediate: true },
  )

  watch(
    () => liveCourseDetailReactive.isCorrect,
    (isCorrect) => {
      if (isCorrect) {
        closeAnswerPopup()
      }
    },
  )

  watch(
    () => liveCourseDetailReactive.answerCount,
    () => {
      if (!liveCourseDetailReactive.isCorrect && !liveSystemVarReactive.canReset) {
        answerStatusMessage.value = !isAnswerCountAvailable.value
          ? '当前答题次数已用完'
          : ''
      }
    },
  )

  watch(
    () => showAnswerPopup.value,
    (value) => {
      logAnswerPopupState('ref changed', {
        visible: value,
      })
    },
    { immediate: true },
  )

  return {
    showAnswerEntry: hasQuestions,
    answerEntryLabel,
    answerStatusMessage,
    answerNoticeText,
    answerResultMessage,
    answerResultNoticeType,
    answerResultTimestamp,
    answerRewardResult,
    answerRewardStatusTitle,
    answerRewardStatusText,
    answerQuestions: computed(() => liveCourseDetailReactive.questionList),
    answerValueMap,
    answerCanReset,
    answerOptionDisabled,
    isAnswerSubmitDisabled,
    isAnswerSubmitting,
    answerSubmitText,
    showAnswerPopup,
    showAnswerResultPopup,
    showAnswerRewardPopup,
    remainingAnswerAttempts,
    shouldAutoOpenAnswerPopup,
    openAnswerPopup,
    closeAnswerPopup,
    closeAnswerResultPopup,
    closeAnswerRewardPopup,
    markAnswerAutoOpenHandled,
    setAnswerPopupVisible,
    setAnswerResultPopupVisible,
    setAnswerRewardPopupVisible,
    updateAnswerValueMap,
    submitAnswer,
  }
}
