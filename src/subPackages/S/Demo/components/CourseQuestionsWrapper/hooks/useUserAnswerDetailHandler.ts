import type { QuestionList } from "@/pages/S/Demo/hooks/useExamDeatil";
import { reactive } from "vue";
import type { CourseQuestionsWrapperResultItem, UserAnswerDetailItem } from "../type";
import { isArray } from "@/utils/isUtils";




export function useUserAnswerDetailHandler(){
    const userAnswerStutasReactive:{
        questionList:QuestionList
        questionStatusList:Array<CourseQuestionsWrapperResultItem>
    } = reactive({
        questionList:[],
        questionStatusList:[]
    }) 

    function setUserAnswerDetail(answerDetail:Array<UserAnswerDetailItem>){
        userAnswerStutasReactive.questionStatusList = []
        userAnswerStutasReactive.questionList = answerDetail.map((dto,questionItem)=>{
            userAnswerStutasReactive.questionStatusList.push({
                selected:'',
                correct:''
            })
            return {
                questionTitle:dto.questionTitle,
                questionList:dto.questionAnswerDTOS.sort((a,b)=>{
                    if(a.number<b.number){
                        return -1;
                    }else if(a.number==b.number){
                        return 0;
                    }else{
                        return 1;
                    }
                }).map((item,itemIndex)=>{
                    if(item.isCorrect == 1){
                        if(isArray(userAnswerStutasReactive.questionStatusList[questionItem].correct)){
                            userAnswerStutasReactive.questionStatusList[questionItem].correct.push( item.number)
                        }
                        else{
                            userAnswerStutasReactive.questionStatusList[questionItem].correct = [item.number]
                        }
                    }
                    if(item.isMemberSelect == 1){
                        if(isArray( userAnswerStutasReactive.questionStatusList[questionItem].selected)){
                            userAnswerStutasReactive.questionStatusList[questionItem].selected.push(item.number)
                        }
                        else{
                            userAnswerStutasReactive.questionStatusList[questionItem].selected = [item.number]
                        }
                    }
                    return {
                        id:`${itemIndex}`,
                        number:item.number,
                        name:item.name,
                        questionId:`${itemIndex}`
                    }
                }),
                answerCount:userAnswerStutasReactive.questionStatusList[questionItem].correct.length
            }
        })
    }
    return {
        userAnswerStutasReactive,
        setUserAnswerDetail
    }

}