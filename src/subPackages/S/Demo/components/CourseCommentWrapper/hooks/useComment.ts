import { RoleTypeEnum } from "@/enum/S/role"
import { useMessages } from "@/hooks/S/useMessage"
import { sendCourseComment, CommentTypeEnum, type GetCommentResponseItem, type SendCommentParams, getCurrentCommentsSize, getCourseComment, getLiveComment } from "@/services/api/S/comments"
import { useUserStore } from "@/stores/S/user"
import { getRandomValByRange, randomSleep } from "@/utils/S/commonUtils"
import { getAdjustedTime } from "@/utils/S/dateUtils"
import { CoursePlayType, useExamDetail, type CourseDetail, type ExamRoomConfig } from "@/hooks/S/useExamDeatil"
import { useLocalTimeCalibration } from "@/subPackages/S/Demo/hooks/useLocalTimeCalibration"
import { CourseStatusEnum, RoomStyleEnum } from "@/subPackages/S/Demo/type"
import { reactive, ref } from "vue"
import { useIntervalTimeDetail } from "./useIntervalTimeDetail"
import { IMLiveInstance } from "./useIMComment"
import {
    acquireExclusiveIMSession,
    createIMSessionOwnerId,
    releaseExclusiveIMSession,
} from "@/utils/im-session-registry"
const { getDateAfterCalibration } = useLocalTimeCalibration()

const isUserBlockedRef = ref(false)
let imLiveInstance = null
/** 下线登出 */
let _initTimer
let getCommentTimer = null
let pushCommentPoolTimer = null
const commentSessionOwnerId = createIMSessionOwnerId('SComment')
let commentSessionQueue: Promise<void> = Promise.resolve()
let activeCommentSessionKey = ''

const commentsPoolReactive:{
    list:Array<GetCommentResponseItem>,
    maxLength:number,
    courseId:string
} = reactive({
    list:[],
    maxLength:20,
    courseId:''
})


const eventsPoolListRef = ref([])


let rawCommentsList = []
let lastPullTimestamp = 0

function enqueueCommentSessionTask<T>(task: () => Promise<T>): Promise<T> {
    const nextTask = commentSessionQueue.then(task, task)
    commentSessionQueue = nextTask.then(() => undefined, () => undefined)
    return nextTask
}

function buildCommentSessionKey(courseDetail: CourseDetail): string {
    return [
        courseDetail.id || '',
        courseDetail.courseTplId || '',
        courseDetail.imGroupId || '',
        courseDetail.playEndTime || '',
        courseDetail.isCloudStream ? '1' : '0',
    ].join('|')
}

export function useComment(){
    const userStore = useUserStore()
    const {createMessageSuccess,createMessageError} = useMessages()
    const {commentFrequencyInfoRef,getCommentFrequency} = useIntervalTimeDetail()

    const {courseDetailReactive,examRoomConfigReactive} = useExamDetail()

    if(examRoomConfigReactive.roomStyle == RoomStyleEnum.course){
        commentsPoolReactive.maxLength = 100
    }

    function createCommentRequestParams({id,type,comment}:{id?:string,type:CommentTypeEnum,comment:string}):SendCommentParams{
        const params:any = {
            comment,
            type,
            courseId:courseDetailReactive.id,
            playStartTime:courseDetailReactive.playStartTime,
            playEndTime:courseDetailReactive.playEndTime,
            groupMgrId: userStore.userInfo.type==RoleTypeEnum.Member?courseDetailReactive.groupMgrId:userStore.userInfo.id,
            memberId:userStore.userInfo.id
        }
        if(courseDetailReactive.playType === CoursePlayType.Stream){
            params['courseTplId'] = courseDetailReactive.courseTplId
        }
        if(type == CommentTypeEnum.comment){
            params.nickName = userStore.userInfo.name
            params.img = userStore.userInfo.avatarImg
        }
        if(id){
            const commentItem = commentsPoolReactive.list.find(item=>item.id == id)
            if(commentItem){
                // params.memberId = commentItem.memberId
                params.nickName = commentItem.nickName
                params.img = commentItem.img
                if(type == CommentTypeEnum.delete){
                    params.comment = id
                }
                else if(type == CommentTypeEnum.block){
                    params.comment = commentItem.memberId
                }
                else if(type == CommentTypeEnum.deleteAndBlock){
                    params.comment = `${id}_${commentItem.memberId}`
                } 
            }
        }
        return params
    }
    
    async function sendComment(params:SendCommentParams){
        try{
            // const res = await sendCourseComment(params)
            // createMessageSuccess(res)
            await imSendComment(params)
        }
        catch(e){
            console.log('发送评论异常',e);
            if(e == '你已被禁言' || e == '全员禁言中'){
                createMessageError(e)
                isUserBlockedRef.value = true
            }
        }
    }
    
    function deleteCommentByCommentInfo(id:string,createTime:string){
        const index = commentsPoolReactive.list.findIndex(item=>{
            return item.id == id
        })
        if(index != -1){
            commentsPoolReactive.list.splice(index,1)
        }
    }

    async function handleCommentSend({type,comment,id}:{type:CommentTypeEnum, comment?:string,id?:string}){
        const params = createCommentRequestParams({type,comment,id})
        try{
            await sendComment(params)
            if(params.type == CommentTypeEnum.delete || params.type == CommentTypeEnum.deleteAndBlock){
                deleteCommentByCommentInfo(id,params.createTime)
            }
        }
        catch(e){
            console.log('发送评论失败',e);
        }
    }
    function startGetCommentTimer(){
        stopGetCommentTimer();
        getCommentTimer = setTimeout(()=>{
            getComment()
    },getRandomValByRange(commentFrequencyInfoRef.value.commentPullMin,commentFrequencyInfoRef.value.commentPullMax))
    }

    function stopGetCommentTimer(){
        if(getCommentTimer){
            clearTimeout(getCommentTimer)
            getCommentTimer = null
        }
    }
    function starPushCommentPool(){
        stopPushCommentPool()
        stopGetCommentTimer()
        pushCommentPoolTimer = setInterval(()=>{
            if(rawCommentsList.length){
                const comment = rawCommentsList.shift()
                const _index = commentsPoolReactive.list.findIndex(_item=>_item.id == comment.id)
                if(_index == -1){
                    if(commentsPoolReactive.list.length < commentsPoolReactive.maxLength){
                        commentsPoolReactive.list.push(comment)
                    }
                    else{
                        const _temp = commentsPoolReactive.list
                        _temp.splice(0,1)
                        _temp.push(comment)
                        commentsPoolReactive.list = _temp
                    }
                }
               
            }
            else{
                stopPushCommentPool()
                startGetCommentTimer()
            }
        },100)
    }
    function stopPushCommentPool(){
        if(pushCommentPoolTimer){
            clearInterval(pushCommentPoolTimer)
            pushCommentPoolTimer = null
        }
    }
    async function destroyCommentSessionCore(options:{ releaseSession?: boolean, resetBlockedState?: boolean } = {}){
        const { releaseSession = true, resetBlockedState = true } = options
        stopGetCommentTimer()
        stopPushCommentPool()
        if(_initTimer){
            clearTimeout(_initTimer)
            _initTimer = null
        }

        const currentInstance = imLiveInstance
        imLiveInstance = null
        activeCommentSessionKey = ''

        try{
            if(currentInstance){
                await currentInstance.logout()
            }
        }
        catch(e){
            console.log('退出评论IM异常',e);
        }
        finally{
            if(releaseSession){
                await releaseExclusiveIMSession(commentSessionOwnerId)
            }
            commentsPoolReactive.list = []
            commentsPoolReactive.courseId = ''
            eventsPoolListRef.value = []
            rawCommentsList = []
            lastPullTimestamp = 0
            if(resetBlockedState){
                isUserBlockedRef.value = false
            }
        }
    }

    async function destroyCommentSession(options?:{ releaseSession?: boolean, resetBlockedState?: boolean }){
        await enqueueCommentSessionTask(() => destroyCommentSessionCore(options))
    }
    async function initComment() {
        try{
            // const createTime = await getCurrentCommentsSize(courseDetailReactive.id)
            // isNullOrUnDef(createTime)?null:createTime
            await sendTextComment('')
            if(_initTimer){
                clearTimeout(_initTimer)
            }
            // await getComment(createTime)     
            _initTimer = setTimeout(async()=>{
                try{
                    await getComment()       
                }
                catch(e){
                }
            // },getRandomValByRange(8000,13000))
            },getRandomValByRange(1000,2000))  
           
        }
        catch(e){
            console.log('初始化评论功能失败');
        }
    }
    async function getComment(){
        try {
            // if(nextSize === 0){
            //     initPullTimestamp = getAdjustedTime(getDateAfterCalibration())
            // }
            const _pullTimestamp = getAdjustedTime(getDateAfterCalibration(),commentFrequencyInfoRef.value.commentFrequency)
            if (_pullTimestamp != lastPullTimestamp) {
                const params = {
                    // courseId: courseDetailReactive.id,
                    // searchMills:initPullTimestamp + nextSize * 10000
                    searchMills: _pullTimestamp
                }
                
                if (courseDetailReactive.playType === CoursePlayType.Stream) {
                    params['courseTplId'] = courseDetailReactive.courseTplId
                }
                else{
                    params['courseId'] = courseDetailReactive.id
                }
                const res = await getLiveComment(params)
                lastPullTimestamp = _pullTimestamp
                // nextSize = nextSize + 1
                if (res.length) {
                    const _temp = res.filter(item => item.type == CommentTypeEnum.comment && !item.isDeleted && item.comment)
                    res.forEach(item => {
                        if(item.type == CommentTypeEnum.block && item.comment == userStore.userInfo.id ){
                            isUserBlockedRef.value = true
                        }
                        else if(item.type == CommentTypeEnum.deleteAndBlock){
                            const _idLIst = item.comment.split('_')
                            if(_idLIst.length && _idLIst[1] && _idLIst[1]  == userStore.userInfo.id){
                                isUserBlockedRef.value = true
                            }
                        }
                        else if(item.type == CommentTypeEnum.relieveMute && item.comment == userStore.userInfo.id){
                            isUserBlockedRef.value = false
                        }
                        // if ((item.type == CommentTypeEnum.block || item.type == CommentTypeEnum.deleteAndBlock) && item.memberId == userStore.userInfo.id) {
                        //     isUserBlockedRef.value = true
                        // }
                        else if (item.type == CommentTypeEnum.muteAll) {
                            if(item.comment != '1'){
                                stopGetCommentTimer()
                                stopPushCommentPool()
                                commentsPoolReactive.list = []
                                isUserBlockedRef.value = true
                                return
                            }
                            else{
                                isUserBlockedRef.value = false
                                initComment()
                            }
                          
                        }
                        else if(item.type == CommentTypeEnum.kickOff && item.comment == userStore.userInfo.id){
                            courseDetailReactive.status = CourseStatusEnum.kickoff
                            stopGetCommentTimer()
                            stopPushCommentPool()
                            void destroyCommentSession({ resetBlockedState: false })
                            isUserBlockedRef.value = true
                        }
                        else if(item.type !== CommentTypeEnum.comment){
                            const _index = eventsPoolListRef.value.findIndex(poolItem=>poolItem.id == item.id )
                            if(_index == -1){
                                eventsPoolListRef.value.push(item)
                            }
                        }
                       
                    })
                    const deleteCommentList = res.filter(item => (item.type == CommentTypeEnum.delete || item.type == CommentTypeEnum.deleteAndBlock))
                    deleteCommentList.forEach(item => {
                        const index = _temp.findIndex(_item => {
                            return _item.id == item.comment
                        })
                        if (index != -1) {
                            _temp.splice(index, 1)
                        }
                        deleteCommentByCommentInfo(item.comment, item.createTime)
                    })
                    rawCommentsList = _temp
                    starPushCommentPool()
                }
                else {
                    startGetCommentTimer()
                }
            }
            else{
                startGetCommentTimer()
            }

        }
        catch (e) {
            console.log('获取当前评论失败');
            startGetCommentTimer()
        }
    }
    /**
     * 发送信息以及操作删除 禁言功能
     * @param res 接受回调信息
     */
    async function imSendComment(params){
        //发送评论
        if(params.type == CommentTypeEnum.comment){
            try {
                await imLiveInstance.sendComment(params)
            } catch (error) {
                // createMessageError(error)
            }
        }//操作
        else{
            try {
                await imLiveInstance.operateIMSendComment(params)
                if(params.type == CommentTypeEnum.delete && params.type == CommentTypeEnum.deleteAndBlock ){
                    deleteIMCommentByCommentInfo(params)
                }
            } catch (error) {
                createMessageError(error)
            }
        }
    }
    /**
     * getIMComment
     * @param res 接受回调信息
     */
    async function getIMComment(res){
        try {
                if(res.length) {
                    const _temp = res.filter(item => item.type == CommentTypeEnum.comment && item.comment)
                    res.forEach(async item => {
                        if(item.type == CommentTypeEnum.block && item.comment == userStore.userInfo.id ){
                            isUserBlockedRef.value = true
                        }
                        else if(item.type == CommentTypeEnum.deleteAndBlock){
                            if(item.memberId == userStore.userInfo.id){
                                isUserBlockedRef.value = true
                                deleteIMCommentByCommentInfo(item)
                            }
                        }
                        else if(item.type == CommentTypeEnum.relieveMute && item.comment == userStore.userInfo.id){
                            isUserBlockedRef.value = false
                        }
                        else if (item.type == CommentTypeEnum.muteAll) {
                            isUserBlockedRef.value = true
                        }
                        else if (item.type == CommentTypeEnum.relieveMuteAll) {
                            // const resp =  await imLiveInstance.getMuteStatusByUserIdList()
                            // const exists = resp.some(user => user.id === userStore.userInfo.id);
                            // if (!exists) {
                            //     isUserBlockedRef.value = false
                            // }
                        }
                        else if(item.type == CommentTypeEnum.kickOff && item.comment == userStore.userInfo.id){
                            void destroyCommentSession({ resetBlockedState: false })
                            courseDetailReactive.status = CourseStatusEnum.kickoff
                            isUserBlockedRef.value = true
                        }
                        else if(item.type == CommentTypeEnum.delete){
                            deleteIMCommentByCommentInfo(item)
                        }
                        else if(item.type !== CommentTypeEnum.comment){
                            const _index = eventsPoolListRef.value.findIndex(poolItem=>poolItem.id == item.id )
                            if(_index == -1){
                                eventsPoolListRef.value.push(item)
                            }
                        }
                    })
                    if(_temp.length){
                        _temp.forEach(comment=>{
                            const _index = commentsPoolReactive.list.findIndex(_item=>_item.id == comment.id)
                            if(_index == -1){
                                if (commentsPoolReactive.list.length < commentsPoolReactive.maxLength) {
                                    commentsPoolReactive.list.push(comment)
                                }
                                else{
                                    const _newTemp = commentsPoolReactive.list
                                    _newTemp.shift()
                                    _newTemp.push(comment)
                                    commentsPoolReactive.list = _newTemp
                                }
                            }
                        })
                    }
                }
        }
        catch (e) {
            console.log('回调处理失败',e);
        }
    }
    function deleteIMCommentByCommentInfo(deleDate){
        const index = commentsPoolReactive.list.findIndex(item=>{
            if(item.imCommentId){
                return item.imCommentId == deleDate.imCommentId
            }else{
                return item.id == deleDate.imCommentId
            }
        })
        if(index != -1){
            commentsPoolReactive.list.splice(index,1)
        }
    }
    
    async function sendTextComment(comment:string){
        try{
            const params = createCommentRequestParams({type:CommentTypeEnum.comment,comment})
            await sendComment(params)
        }
        catch(e){
            console.log('发送评论异常',e);
          
        }
    }


    /** 创建评论服务
     * id: 课程id
    */
    async function createCommentEvent(){
        await enqueueCommentSessionTask(async () => {
            const flag = (userStore.userInfo.type == RoleTypeEnum.Member && courseDetailReactive.status == CourseStatusEnum.success) || userStore.userInfo.type != RoleTypeEnum.Member
            const shouldEnableComment = (examRoomConfigReactive.enableComment || courseDetailReactive.playType == 1)
            const nextSessionKey = buildCommentSessionKey(courseDetailReactive)
            const shouldCreateSession = Boolean(courseDetailReactive.id)
                && shouldEnableComment
                && !courseDetailReactive.isNotReady
                && flag
                && (
                    !imLiveInstance
                    || courseDetailReactive.id != commentsPoolReactive.courseId
                    || activeCommentSessionKey !== nextSessionKey
                )

            if(!shouldCreateSession){
                return
            }

            try{
                await randomSleep(1000,2000)
                await getCommentFrequency()
            }
            catch(e){}

            // 课程、群组或播放窗口变更时，先完整退出旧评论 IM，再重建新会话。
            await destroyCommentSessionCore()
            await acquireExclusiveIMSession({
                ownerId: commentSessionOwnerId,
                scope: `S:${courseDetailReactive.courseTplId || courseDetailReactive.id}`,
                release: async () => {
                    await destroyCommentSessionCore({ releaseSession: false })
                },
            })

            try{
                imLiveInstance = new IMLiveInstance(
                    courseDetailReactive.courseTplId,
                    courseDetailReactive.imGroupId,
                    courseDetailReactive.playEndTime,
                    courseDetailReactive.isCloudStream?1:0,
                    getIMComment,
                )
                activeCommentSessionKey = nextSessionKey
            }
            catch(error){
                await releaseExclusiveIMSession(commentSessionOwnerId)
                throw error
            }

            if(courseDetailReactive.isMute){
                createMessageError("当前禁言中")
                isUserBlockedRef.value = true
            }
            commentsPoolReactive.list = []
            commentsPoolReactive.courseId = courseDetailReactive.id
            eventsPoolListRef.value = []
            rawCommentsList = []
        })
    }
    return {
        isUserBlockedRef,
        commentsPoolReactive,
        handleCommentSend,
        eventsPoolListRef,
        createCommentEvent,
        destroyCommentSession,
        // initComment
    }















}
