import { CommentTypeEnum } from "@/services/api/S/comments"
import { getLiveAnnouncement } from "@/services/api/S/stream"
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

    /**
     * 获取直播公告
     * 首屏调用 API 获取公告，作为 advertising 的补充
     */
    async function fetchAnnouncement() {
        if(courseDetailReactive.playType != 1 ){
            return
        }
        try {
            const resp = await getLiveAnnouncement(courseDetailReactive.courseTplId)
            // API 返回的公告优先于 advertising
            if(!isNullStringOrNullOrUnDef(resp?.content)){
                syncAnnouncement(resp.content)
            }
        }
        catch (e) {
            // API 失败时使用 advertising 兜底
            if(!isNullStringOrNullOrUnDef(courseDetailReactive.advertising)){
                syncAnnouncement(courseDetailReactive.advertising)
            }
        }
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
            // 延迟 200ms 获取，防止频繁请求，同时调用 API 获取公告
            getAnnouncementTimer = setTimeout(() => {
                // 先使用 advertising 兜底显示
                if(!isNullStringOrNullOrUnDef(courseDetailReactive.advertising)){
                    syncAnnouncement(courseDetailReactive.advertising)
                }
                // 然后调用 API 获取最新公告
                fetchAnnouncement()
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
        closeAnnouncement,
        fetchAnnouncement
    }
}