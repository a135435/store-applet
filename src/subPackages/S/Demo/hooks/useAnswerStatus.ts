import { reactive } from "vue";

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
    //视频初始化 -1初始化 1初始化成功 2初次锚点成功
    isInit:number,
    //客服是否被解除
    isGroupMgrDeleted:boolean,
    //提交答题时间
    answerTimestamp?:number,
    //初次播放时间
    videoPlayStartTime?:string,
    //超过金额
    isOverMoneyLimit?:boolean
    //是否打开答题金额限制
    isEnableMoneyLimit?:boolean
}

const examAnswerStatusReactive:ExamAnswerStatus = reactive({
    isMediaEnd:false,
    isAlreadyAnswer:false,
    isCanAnswer:false,
    isRepeatPlay:false,
    newMemberMoney:'',
    answerMoney:'',
    answerMaxCount:3,
    isCanReset:false,
    isInit:-1,
    isGroupMgrDeleted:false,
    isEnableMoneyLimit:false,
    isOverMoneyLimit:false
})

export function useAnswerStatus(){
    function setExamAnswerStatusVal<T extends keyof ExamAnswerStatus>(key:T,value:ExamAnswerStatus[T]){
        examAnswerStatusReactive[key] = value
    }

    return {
        examAnswerStatusReactive,
        setExamAnswerStatusVal
    }
}