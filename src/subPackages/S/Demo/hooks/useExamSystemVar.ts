import { SystemVarEnum } from "@/enum/S/systemVar";
import { getSystemVarValueByList } from "@/services/api/S/system";
import { reactive } from "vue";



export interface ExamSystemVar{
    maxResetCount: number;
    canReset: boolean;
    ongoingUpdateTimeMin:number;
    ongoingUpdateTimeMax:number;
    isCanAnswerWhenCompleted:boolean;
    isShowExamMgrInfo:boolean,
    isShowFollowwxOffical:boolean;
    allowAnswerAfterPlayEndTime:boolean;
    limitMemberMoney:boolean;
    memberMoneyUpperLimit:number;
    isOpenMall:boolean,
    isOpenMallRelease:boolean,
    isShowHbAmount:boolean,
    // isResetLiveCycle:boolean,
    mallAppId:string,
    liveCommentSendIntervalTime:number,
    isOpenExclusive:boolean,
    streamPlaybackMode:string,
    isShowWatermark:boolean
}
const examSystemVarReactive:ExamSystemVar = reactive({
    maxResetCount:3,
    canReset:false,
    ongoingUpdateTimeMin:30,
    ongoingUpdateTimeMax:60,
    isCanAnswerWhenCompleted:true,
    isShowExamMgrInfo:true,
    isShowFollowwxOffical:true,
    allowAnswerAfterPlayEndTime:true,
    limitMemberMoney:false,
    memberMoneyUpperLimit:0,
    isOpenMall:false,
    isOpenMallRelease:false,
    isShowHbAmount:true,
    // isResetLiveCycle:false,
    mallAppId:'',
    liveCommentSendIntervalTime:10,
    isOpenExclusive:false,
    streamPlaybackMode:'0',
    isShowWatermark:false
})
export function useExamSystemVar(){
    async function getExamSystemVar(){
        try{
            const [
                maxCountResp,
                isCanRestResp,
                ongoingUpdateTimeMinResp,
                ongoingUpdateTimeMaxResp,
                isCanAnswerWhenCompletedResp,
                isShowExamMgrInfoResp,
                isShowFollowwxOfficalResp,
                allowAnswerAfterPlayEndTimeResp,
                limitMemberMoneyResp,
                memberMoneyUpperLimitResp,
                isOpenMallResp,
                isOpenMallReleaseResp,
                isShowHbAmountResp,
                // isResetLiveCycleResp,
                mallAppIdResp,
                liveCommentSendIntervalTimeResp,
                isOpenExclusiveRef,
                streamPlaybackModeResp,
                showVideoWatermarkResp
            ] = await getSystemVarValueByList([
                SystemVarEnum.ErrorAnswerMaxCount,
                SystemVarEnum.IsCanExamResetByMaxTime,
                SystemVarEnum.ongoingUpdateTimeMin,
                SystemVarEnum.ongoingUpdateTimeMax,
                SystemVarEnum.isCanAnswerWhenCompleted,
                SystemVarEnum.isShowExamMgrInfo,
                SystemVarEnum.isShowFollowwxOffical,
                SystemVarEnum.allowAnswerAfterPlayEndTime,
                SystemVarEnum.limitMemberMoney,
                SystemVarEnum.memberMoneyUpperLimit,
                SystemVarEnum.isOpenMall,
                SystemVarEnum.isMallRelease,
                SystemVarEnum.isShowHbAmount,
                // SystemVarEnum.isResetLiveCycle,
                SystemVarEnum.mallAppID,
                SystemVarEnum.liveCommentSendIntervalTime,
                SystemVarEnum.isOpenExclusiveLink,
                SystemVarEnum.streamPlaybackMode,
                SystemVarEnum.showVideoWatermark
            ])
            if(Number(maxCountResp.value)){
                examSystemVarReactive.maxResetCount = Number(maxCountResp.value)
            }
            examSystemVarReactive.canReset = isCanRestResp.value
            examSystemVarReactive.ongoingUpdateTimeMin = Number(ongoingUpdateTimeMinResp.value)
            examSystemVarReactive.ongoingUpdateTimeMax= Number(ongoingUpdateTimeMaxResp.value)
            examSystemVarReactive.isCanAnswerWhenCompleted = isCanAnswerWhenCompletedResp.value
            examSystemVarReactive.isShowExamMgrInfo = isShowExamMgrInfoResp.value
            examSystemVarReactive.isShowFollowwxOffical=isShowFollowwxOfficalResp.value
            examSystemVarReactive.allowAnswerAfterPlayEndTime = allowAnswerAfterPlayEndTimeResp.value
            examSystemVarReactive.limitMemberMoney = limitMemberMoneyResp.value
            examSystemVarReactive.memberMoneyUpperLimit = Number(memberMoneyUpperLimitResp.value)
            examSystemVarReactive.isOpenMall = isOpenMallResp.value
            examSystemVarReactive.isOpenMallRelease = isOpenMallReleaseResp.value
            examSystemVarReactive.isShowHbAmount = isShowHbAmountResp.value
            // examSystemVarReactive.isResetLiveCycle = isResetLiveCycleResp.value
            examSystemVarReactive.mallAppId = mallAppIdResp.value
            examSystemVarReactive.liveCommentSendIntervalTime = Number(liveCommentSendIntervalTimeResp.value)
            examSystemVarReactive.isOpenExclusive = isOpenExclusiveRef.value
            examSystemVarReactive.streamPlaybackMode = streamPlaybackModeResp.value
            examSystemVarReactive.isShowWatermark = showVideoWatermarkResp?.value || false
            return true
        }
        catch(e){
            console.log('获取参数异常',e);
            return false
        }
    }
    return{
        examSystemVarReactive,
        getExamSystemVar
    }
}