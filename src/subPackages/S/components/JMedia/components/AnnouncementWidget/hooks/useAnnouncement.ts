import { CommentTypeEnum } from "@/services/api/S/comments"
import { isArray, isNullStringOrNullOrUnDef } from "@/utils/isUtils"
import { useExamDetail } from "@/hooks/S/useExamDeatil"
import { useExamStat } from "@/subPackages/S/components/JMedia/hooks/useExamState"
import { useComment } from "@/subPackages/S/Demo/components/CourseCommentWrapper/hooks/useComment"
import { ref, watch } from "vue"












let getAnnouncementTimer
export function useAnnouncement(){
    const announcementRef = ref('')
    const isShowAnnouncement = ref(false)
    const {courseDetailReactive} = useExamDetail()
    const {eventsPoolListRef} = useComment()
    const {setIsShowAnnouncementRef} = useExamStat()

    // 公告优先消费评论事件里的 liveNotice，首屏兜底使用课程详情里的 advertising。
    function syncAnnouncement(content?: string){
        announcementRef.value = content || ''
        isShowAnnouncement.value = !isNullStringOrNullOrUnDef(content)
        setIsShowAnnouncementRef(isShowAnnouncement.value)
    }

    function getAnnouncement() {
        if(courseDetailReactive.playType != 1 ){
            return
        }
        try {
            if (getAnnouncementTimer) {
                clearTimeout(getAnnouncementTimer)
                getAnnouncementTimer = null
            }
            getAnnouncementTimer = setTimeout(() => {
                syncAnnouncement(courseDetailReactive.advertising)
            }, 200)
        }
        catch (e) { }
    }
    function closeAnnouncement(){
        syncAnnouncement('')
    }
    watch(eventsPoolListRef,(newVal)=>{
        if(isArray(newVal) && newVal.length){
            newVal.forEach((item)=>{
                if(item.type == CommentTypeEnum.liveNotice && item.isUsed !== true){
                    syncAnnouncement(item.comment)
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
