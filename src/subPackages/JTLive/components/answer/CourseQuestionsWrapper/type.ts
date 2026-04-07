/**
 * @module components/answer/CourseQuestionsWrapper/type
 * @description type 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * type 相关功能
 */

export const enum CourseQuestionsWrapperTypeEnum {
  Exam = 0,
  Result,
}

export interface CourseQuestionsWrapperResultItem {
  selected: string[]
  correct: string[]
}

export interface UserAnswerDetailDTOSItem {
  number: 'A' | 'B' | 'C' | 'D'
  name: string
  isCorrect: 0 | 1
  isMemberSelect: 0 | 1
}

export interface UserAnswerDetailItem {
  questionTitle: string
  questionAnswerDTOS: UserAnswerDetailDTOSItem[]
}
