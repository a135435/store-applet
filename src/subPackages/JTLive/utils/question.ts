/**
 * @module utils/question
 * @description question 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * question 相关功能
 */

import type { JTLiveQuestionGroup, JTLiveQuestionItem } from '@/subPackages/JTLive/types/room'

function toSafeString(value: unknown) {
  return value == null ? '' : String(value)
}

function toSafeNumber(value: unknown) {
  const normalized = Number(value)
  return Number.isFinite(normalized) ? normalized : 0
}

export function normalizeQuestionList(list: any[]): JTLiveQuestionGroup[] {
  if (!Array.isArray(list)) {
    return []
  }

  return list.map((dto) => {
    const options = Array.isArray(dto?.questionAnswerDTOS)
      ? dto.questionAnswerDTOS
      : Array.isArray(dto?.questionList)
        ? dto.questionList
        : []
    const sortedOptions = [...options].sort((prev, next) => {
      const prevKey = toSafeString(prev?.number)
      const nextKey = toSafeString(next?.number)
      return prevKey.localeCompare(nextKey)
    })

    return {
      questionId: toSafeString(sortedOptions[0]?.questionId || dto?.questionId),
      answerCount: Math.max(1, Number(dto?.answerCount || 1)),
      questionTitle: toSafeString(dto?.questionTitle || dto?.title),
      questionList: sortedOptions.map((item) => ({
        id: toSafeString(item?.id),
        name: toSafeString(item?.name),
        number: (toSafeString(item?.number || 'A') as JTLiveQuestionItem['number']),
        questionId: toSafeString(item?.questionId || dto?.questionId),
      })),
    }
  }).filter(item => !!item.questionId && item.questionList.length > 0)
}

export function resolveQuestionTriggerSeconds(source: Record<string, any>) {
  const candidates = [
    source?.questionTriggerSeconds,
    source?.questionTime,
    source?.questionSeconds,
    source?.examTime,
    source?.qaTime,
    source?.answerTime,
  ]

  for (const candidate of candidates) {
    const seconds = toSafeNumber(candidate)
    if (seconds > 0) {
      return seconds
    }
  }

  return 0
}
