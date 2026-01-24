
import {JRequest} from "@/services/index"
import {sPlatformUrl} from "@/utils/S/urlUtils";
export enum CommentApi{
    getCurrentCommentsSize='/applet/live/getCurrentCommentSize',
    newGetCurrentCommentsSize='/applet/live/getLatestCommentTime',
    getComment='/applet/live/getLiveComment',
    getLiveComment='/applet/live/getLiveCourseComment',
    sendComment='/applet/live/sendLiveComment'
}


// export function getCurrentCommentsSize(courseId:string){
//     return JRequest.post<string>({
//         url: `${CommentApi.getCurrentCommentsSize}?courseId=${courseId}`,
//         // params:{}
//     });
// }

export function getCurrentCommentsSize(courseId:string){
    return JRequest.post<string | null>({
        url: sPlatformUrl(`${CommentApi.newGetCurrentCommentsSize}?courseId=${courseId}`),
        // params:{}
    });
}



export interface GetCommentParams{
    courseId:string
}

// export interface SendCommentParams{
//     "comment": string,
//     "commentTime": string,
//     "type": CommentTypeEnum,
//     "courseId": string,
//     "groupMgrId": string,
//     playStartTime:string,
//     playEndTime:string,
//     memberId:string,
//     nickName:string,
//     img:string
// }

export interface SendCommentParams{
    id?:string,
    "comment": string,
    createTime?:string,
    "type": CommentTypeEnum,
    "courseId": string,
    "groupMgrId": string,
    playStartTime:string,
    playEndTime:string,
    memberId:string,
    nickName:string,
    imCommentId?:string,
    atContent?:string,
    atReceiver?:string,
    img:string
}
export interface GetCommentResponseItem extends SendCommentParams{
    updateTime:string,
    isDeleted:0|1
}

export function getCourseComment(params:GetCommentParams){
    // alert(JSON.stringify({
    //     data:params
    // }));
    return JRequest.post<Array<GetCommentResponseItem>>({
        url: sPlatformUrl(CommentApi.getComment),
        params:{
            data:params
        }
    });
}

export function getLiveComment(params:{
    courseId?:string,
    courseTplId?:string,
    searchMills:number
}){
    // alert(JSON.stringify({
    //     data:params
    // }));
    return JRequest.get<Array<GetCommentResponseItem>>({
        url: sPlatformUrl(CommentApi.getLiveComment),
        params        
    });
}


export const enum CommentTypeEnum{
    /**评论 */
    comment=1,
    /**删除 */
    delete=2,
    /**禁言 */
    block=3,
    /**删除并禁言 */
    deleteAndBlock=4,
    /**全员禁言并清空聊天 */
    muteAll = 5,
    /**解除禁言 */
    relieveMute = 6,
    /**踢出直播间 */
    kickOff = 7,
    /**商品变动 */
    productSortChange = 20,
    /**推荐商品变动 */
    recommendProductChange = 21,
    /** 直播公告*/
    liveNotice = 11,
    /**解除全员禁言 */
    relieveMuteAll = 12,
    /**邀请连麦 */
    inviteLink = 13,
    /**拒接连麦 */
    notLink = 14,
    rejectLink = 14,
    /**同意连麦 */
    agreeLink = 15,
    /**取消连麦 */
    cancelLink = 16,
    /**弹窗 */
    popup = 17,
    /**初始化存储信息 */
    initStorage = 18,
    /**息屏亮屏 */
    verifyUseridNotify="verify_userid_notify",
    // 重新绑定
    imLoginNotify="im_login_notify",
    /**直播优惠券 */
    liveCoupon = 45
}

/**发评论的角色 */
export const enum CommentUserEnum{
    /**主播 */
    Streamer=100,
    /**助教 */
    StreamMgr=200,
}

export function sendCourseComment(params:SendCommentParams){
    return JRequest.post<string>({
        url: sPlatformUrl(CommentApi.sendComment),
        params:{
            data:params
        }
    });
}
