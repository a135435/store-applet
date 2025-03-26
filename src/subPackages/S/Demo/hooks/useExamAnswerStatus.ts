import { computed, reactive } from "vue";

export interface ExamAnswerStatus{
    //视频是否完播
    isMediaEnd: boolean;
    //是否已经答题，包含答错超过次数或者正确
    isAlreadyAnswer: boolean;
    //是否可以答题
    isCanAnswer: boolean;
    //是否重复播放
    isRepeatPlay: boolean;
    //答错超过最大次数后是否允许重置答题状态
    isCanReset:boolean;
    //新会员奖励金额
    newMemberMoney: string;
    //该次答题金额
    answerMoney: string;
    //该轮答错最大次数
    answerMaxCount:number;
}

export function useExamAnswerStatus(){
    const examAnswerStatusReactive:ExamAnswerStatus = reactive({
        isMediaEnd:false,
        isAlreadyAnswer:false,
        isCanAnswer:false,
        isRepeatPlay:false,
        newMemberMoney:'',
        answerMoney:'',
        answerMaxCount:3,
        isCanReset:false
    })

   


    return {
        examAnswerStatusReactive
    }

}