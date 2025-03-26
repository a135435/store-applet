export const enum CourseQuestionsWrapperTypeEnum{
    Exam=0,
    Result
}
export interface CourseQuestionsWrapperResultItem{
    selected:string[],
    correct:string[]
}


export interface UserAnswerDetailDTOSItem{
    "number": 'A'|'B'|'C'|'D',
    "name": string,
    "isCorrect": 0 | 1,
    "isMemberSelect": 0 | 1
}

export interface UserAnswerDetailItem{
    "questionTitle": string,
    "questionAnswerDTOS":Array<UserAnswerDetailDTOSItem>
}