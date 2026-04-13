/**
 * 完播奖励数据。
 */
export interface CompletionRewardData {
  firstTimeViewingPoint: number
  completionPoint: number
  continuousCompletionPoint: number
  continuousCompletionDay: number
}

/**
 * 答题奖励数据。
 */
export interface AnswerRewardResult {
  answerMoney: number
  answerPoint: number
  continuousAnswerPoint: number
  continuousAnswerDay: number
  answerTimestamp: number
  /** 新会员奖励金额 */
  newMemberMoney: number
}
