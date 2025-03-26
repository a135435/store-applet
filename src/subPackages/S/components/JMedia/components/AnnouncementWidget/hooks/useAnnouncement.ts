import { useExamStat } from "@/components/JMedia/hooks/useExamState"
import { CommentTypeEnum } from "@/services/api/comments"
import { getLiveAnnouncement } from "@/services/api/course"
import { isArray, isNullStringOrNullOrUnDef } from "@/utils/isUtils"
import { useComment } from "@/pages/S/Demo/components/CourseCommentWrapper/hooks/useComment"
import { useExamDetail } from "@/pages/S/Demo/hooks/useExamDeatil"
import { ref, watch } from "vue"












let getAnnouncementTimer
export function useAnnouncement(){
    const announcementRef = ref('')
    const isShowAnnouncement = ref(false)
    const {courseDetailReactive} = useExamDetail()
    const {eventsPoolListRef} = useComment()
    const {setIsShowAnnouncementRef} = useExamStat()
    function getAnnouncement() {
        if(courseDetailReactive.playType != 1 ){
            return
        }
        try {
            if (getAnnouncementTimer) {
                clearTimeout(getAnnouncementTimer)
                getAnnouncementTimer = null
            }
            getAnnouncementTimer = setTimeout(async () => {
                try {
                    const resp = await getLiveAnnouncement(courseDetailReactive.courseTplId)
                    announcementRef.value = resp.content
                    isShowAnnouncement.value = !isNullStringOrNullOrUnDef(resp.content)
                    setIsShowAnnouncementRef(isShowAnnouncement.value)
                }
                catch (e) {
    
                }
            }, 200)
        }
        catch (e) { }
    }
    function closeAnnouncement(){
        announcementRef.value = ''
        isShowAnnouncement.value = false
        setIsShowAnnouncementRef(isShowAnnouncement.value)
    }
    watch(eventsPoolListRef,(newVal)=>{
        if(isArray(newVal) && newVal.length){
            newVal.forEach((item)=>{
                if(item.type == CommentTypeEnum.liveNotice && item.isUsed !== true){
                    getAnnouncement()
                    item.isUsed = true
                }
            })
        }
    },{deep:true})
    return {
        announcementRef,
        isShowAnnouncement,
        getAnnouncement,
        closeAnnouncement
    }
}