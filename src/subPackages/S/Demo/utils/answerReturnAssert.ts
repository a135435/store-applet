import type{ AfterCourseSyncReturn, AlreadyGetHBTodayReturn, ErrorAnswerReturn, HBAndPointsReturn, HBRulesBanedReturn, OnlyPointReturn } from "@/services/api/S/stream";
import { isBoolean, isNullOrUnDef, isNumber, isObject, isString } from "@/utils/S/isUtils";



/**是否是有红包 */
export function isHBAndPointsReturn(resp:unknown):resp is HBAndPointsReturn{
    return isObject(resp) && (isString(resp.newMemberMoney) || isString(resp.answerMoney))
}

/**是否是红包禁用，只返回积分字段 */
export function isNewHBRulesBanedReturn(resp:unknown):resp is OnlyPointReturn{
    return isObject(resp) && (isNullOrUnDef(resp.newMemberMoney) && isNullOrUnDef(resp.answerMoney)) && (isNumber(resp.answerPoint) && isNumber(resp.continuousAnswerPoint) && isNumber(resp.continuousAnswerDay))
}

/**是否课程同步过的返回*/
export function isAfterCourseSyncReturn(resp:unknown):resp is AfterCourseSyncReturn{
    return isObject(resp) && resp.noAnswer == true
}

/**是否今天获取过红包的返回 */
export function isAlreadyGetHBTodayReturn(resp:unknown):resp is AlreadyGetHBTodayReturn{
    return isString(resp) && resp == '210'
}

/**是否旧红包禁用的返回 */
export function isOldHBRulesBanedReturn(resp:unknown):resp is HBRulesBanedReturn{
    return isString(resp) && resp == '恭喜考核正确'
}

/**是否考核错误的返回 */
export function isErrorAnswerReturn(resp:unknown):resp is ErrorAnswerReturn{
    return isObject(resp) && isNumber(resp.answerCount)
}