import { ref } from "vue"


const isVideoEndOnThisTurn = ref(false)
const nowVideoTimeRef = ref(0)
const isShowAnnouncementRef = ref(false)
const videoInitProgressRef = ref({
    isInit:false,
    progress:0
})


export function useExamStat(){
    function setVideoEndOnThisTurn(val:boolean){
        isVideoEndOnThisTurn.value = val
    }
    function setNowVideoTimeRef(val:number){
        nowVideoTimeRef.value = Math.floor(val)
    }
    function setIsShowAnnouncementRef(val:boolean){
        isShowAnnouncementRef.value = val
    }
    function setVideoInitProgressRef(isInit:boolean,progress:number){
        videoInitProgressRef.value = {
            isInit,
            progress
        }
    }
    function resetExamState(){
        isVideoEndOnThisTurn.value = false
        nowVideoTimeRef.value = 0
        isShowAnnouncementRef.value = false
        videoInitProgressRef.value = {
            isInit:false,
            progress:0
        }
    }

    return {
        isVideoEndOnThisTurn,
        nowVideoTimeRef,
        isShowAnnouncementRef,
        videoInitProgressRef,
        setVideoEndOnThisTurn,
        setNowVideoTimeRef,
        setIsShowAnnouncementRef,
        setVideoInitProgressRef,
        resetExamState
    }
}