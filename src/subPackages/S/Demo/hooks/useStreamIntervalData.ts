import { reactive } from "vue";
import { useLocalTimeCalibration } from "./useLocalTimeCalibration";
import { convertToISO8601CST } from "@/utils/S/dateUtils";
import { getChunkTime } from "@/services/api/S/stream";
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import dayjs from "dayjs";


interface SteamIntervalData {
    nextRoundStartTimestamp:number
}
const {getDateAfterCalibration} = useLocalTimeCalibration()
const steamIntervalDataReative:SteamIntervalData = reactive({
    nextRoundStartTimestamp:-1
})

interface UseStreamIntervalDataParams{
    courseIntervalSec:number,
    courseStartTime:string,
    courseMediaDurationSec:number,
    timeChunks:Array<{
        st:string,et:string
    }>,
    courseId:string
}


export function useStreamIntervalData(params:UseStreamIntervalDataParams){
    const {courseStartTime,courseIntervalSec,courseMediaDurationSec,timeChunks:_ChunksTemp} = params
    const userStore = useUserStoreWithoutSetup()
    let last_Chunks:{
        st:number,
        et:number,
        index:number
    };
    let this_round_start_timestamp = 0
    const timeChunks = _ChunksTemp.map((item,index)=>{
        if(index + 1 === _ChunksTemp.length){
            if(Number(item.st)+ courseMediaDurationSec > Number(item.et)){
                item.et = `${Number(`${item.st}`)+courseMediaDurationSec+courseIntervalSec}`
            }
        }
        return item
    })



    function getThisRoundStartTimestamp(){
        this_round_start_timestamp = getDateAfterCalibration().getTime()
    }

    function isInRange(startTimestamp:string,endTimestamp:string){
        return this_round_start_timestamp>=Number(startTimestamp) && this_round_start_timestamp<=Number(endTimestamp)
    }
   
    function getChunks(){
        let i = last_Chunks?.index?last_Chunks?.index:0
        for(i;i<timeChunks.length;i++){
            const key = timeChunks[i]
            if(isInRange(`${key.st}000`,`${key.et}000`)){
                last_Chunks = {
                    st:Number(`${key.st}000`),
                    et:Number(`${key.et}000`),
                    index:i
                }
                return last_Chunks
            }
        }
    }

    function getTimeDiffByCourseStartTime(){
        const chunks = getChunks()
        if(chunks){
            const nowDate = getDateAfterCalibration()
            return (nowDate.getTime() - chunks.st)
        }
        else return -1
    }


    function isHasNextChunk(){
        return last_Chunks?.index && last_Chunks.index + 1 < timeChunks.length?true:false
    }

    function isNowTimeInStreamInterval(){
        const chunks = getChunks()
        if(chunks){
            const nowDate = getDateAfterCalibration().getTime()
            console.log(nowDate);
            console.log(chunks.et - (courseIntervalSec*1000));
            if(nowDate - (chunks.et - (courseIntervalSec*1000))>1000 && nowDate <= chunks.et){
                return true
            }
            else return false
        }
        return true
    }

    function calcNextRoundStartTimestamp(){
        if(last_Chunks?.index && last_Chunks.index + 1 < timeChunks.length){
            steamIntervalDataReative.nextRoundStartTimestamp = Number(`${timeChunks[last_Chunks.index + 1].st}000`)
        }
        else{
            steamIntervalDataReative.nextRoundStartTimestamp = -1
        }
    }

    function getStreamProgress(){
        const chunks = getChunks()
        if(chunks){
            const nowDate = getDateAfterCalibration()
            if(nowDate.getTime() < chunks.et - (courseIntervalSec*1000) ){
                const _timeDiff = getTimeDiffByCourseStartTime()
                return  Math.floor(_timeDiff / 1000)
            }
            else return 0
        }
        else return 0
    }
    function getStreamProgressByLastChunks(){
        const nowDate = getDateAfterCalibration()
        const _timeDiff = nowDate.getTime() - last_Chunks.st
        if(nowDate.getTime() < last_Chunks.et - (courseIntervalSec*1000) ){
            const _timeDiff = nowDate.getTime() - last_Chunks.st
            return  Math.floor(_timeDiff / 1000)
        }
        else return 0
    }

    function isNowDateinLastChunks(){
        const nowDate = getDateAfterCalibration().getTime()
        return nowDate >= last_Chunks.st && nowDate <= last_Chunks.et
    }


    function getThisChunkPlayedTimeSec():Promise<number>{
        return new Promise((resolve,reject)=>{
            if(last_Chunks){
                getChunkTime(
                    last_Chunks.index,
                    params.courseId,
                    userStore.userInfo.id,
                    userStore.userInfo.groupMgrId
                ).then(sec=>{
                    resolve(sec)
                }).catch((e)=>{
                    resolve(0)
                })
            }
            else{
                resolve(0)
            }
           
        }) 
    }



    function isInFirstChunk(){
        const nowDate = getDateAfterCalibration().getTime()
        return nowDate < (params.courseMediaDurationSec * 1000) + new Date(convertToISO8601CST(params.courseStartTime)).getTime()
    }
    return {
        steamIntervalDataReative,
        isNowTimeInStreamInterval,
        calcNextRoundStartTimestamp,
        getStreamProgress,
        isHasNextChunk,
        getThisRoundStartTimestamp,
        isNowDateinLastChunks,
        getStreamProgressByLastChunks,
        getThisChunkPlayedTimeSec,


        isInFirstChunk
    }

}