/**
 * @module utils/answerReturnAssert
 * @description answerReturnAssert 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * answerReturnAssert 相关功能
 */

import type {
  AfterCourseSyncReturn,
  AlreadyGetHBTodayReturn,
  ErrorAnswerReturn,
  HBAndPointsReturn,
  HBRulesBanedReturn,
  OnlyPointReturn,
} from '@/services/api/S/stream'

function isObject(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && !Number.isNaN(value)
}

export function isHBAndPointsReturn(resp: unknown): resp is HBAndPointsReturn {
  return isObject(resp) && (isString(resp.newMemberMoney) || isString(resp.answerMoney))
}

export function isNewHBRulesBanedReturn(resp: unknown): resp is OnlyPointReturn {
  return isObject(resp)
    && resp.newMemberMoney == null
    && resp.answerMoney == null
    && isNumber(resp.answerPoint)
    && isNumber(resp.continuousAnswerPoint)
    && isNumber(resp.continuousAnswerDay)
}

export function isAfterCourseSyncReturn(resp: unknown): resp is AfterCourseSyncReturn {
  return isObject(resp) && resp.noAnswer === true
}

export function isAlreadyGetHBTodayReturn(resp: unknown): resp is AlreadyGetHBTodayReturn {
  return resp === '210'
}

export function isOldHBRulesBanedReturn(resp: unknown): resp is HBRulesBanedReturn {
  return resp === '恭喜考核正确'
}

export function isErrorAnswerReturn(resp: unknown): resp is ErrorAnswerReturn {
  return isObject(resp) && isNumber(resp.answerCount)
}
