
/**
 * @module services/api/S/comments
 * @description 直播评论 API 接口
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 提供直播间评论相关的 API 接口，包括：
 * - 评论获取：获取历史评论和实时评论
 * - 评论发送：发送用户评论消息
 * - 评论统计：获取评论数量和最新评论时间
 *
 * @features
 * - 多类型评论：普通评论、禁言、踢出、商品推送等
 * - IM 同步：评论通过 IM SDK 实时推送
 * - 历史加载：支持搜索时间点加载历史评论
 */

import {JRequest} from "@/services/index"
import {sPlatformUrl} from "@/utils/S/urlUtils";

/** 评论 API 路径枚举 */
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

/**
 * 获取当前评论数量（最新评论时间）
 * @param courseId - 课程ID
 * @returns 最新评论时间戳
 */
export function getCurrentCommentsSize(courseId:string){
    return JRequest.post<string | null>({
        url: sPlatformUrl(`${CommentApi.newGetCurrentCommentsSize}?courseId=${courseId}`),
        // params:{}
    });
}



/** 获取评论请求参数 */
export interface GetCommentParams{
    courseId:string
}

/** 发送评论请求参数 */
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
/** 获取评论响应项（继承发送参数，含更新时间和删除状态） */
export interface GetCommentResponseItem extends SendCommentParams{
    updateTime:string,
    isDeleted:0|1
}

/**
 * 获取课程评论列表
 * @param params - 课程ID
 * @returns 评论列表
 */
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

/**
 * 获取直播评论列表（按时间点搜索）
 * @param params - 搜索参数
 * @param params.courseId - 课程ID（可选）
 * @param params.courseTplId - 课程模板ID（可选）
 * @param params.searchMils - 搜索时间点（毫秒）
 * @returns 评论列表
 */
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


/**
 * 评论消息类型枚举
 * @description
 * 定义直播间 IM 消息的类型，包括：
 * - 用户交互：评论、删除、禁言、踢出
 * - 场控操作：全员禁言、解除禁言
 * - 商品推送：商品排序、推荐商品
 * - 系统通知：直播公告、录制生成、优惠券
 * - 连麦交互：邀请/同意/拒绝/取消连麦
 */
export const enum CommentTypeEnum{
    /** 用户评论 */
    comment=1,
    /** 删除评论 */
    delete=2,
    /** 禁言用户 */
    block=3,
    /** 删除评论并禁言 */
    deleteAndBlock=4,
    /** 全员禁言并清空聊天 */
    muteAll = 5,
    /** 解除用户禁言 */
    relieveMute = 6,
    /** 踢出直播间 */
    kickOff = 7,
    /** 重复IP踢出直播间 */
    repeatIpKickOut = 10,
    /** 商品排序变动 */
    productSortChange = 20,
    /** 推荐商品变动 */
    recommendProductChange = 21,
    /** 直播公告 */
    liveNotice = 11,
    /** 解除全员禁言 */
    relieveMuteAll = 12,
    /** 邀请连麦 */
    inviteLink = 13,
    /** 拒接连麦 */
    notLink = 14,
    /** 同意连麦（别名） */
    rejectLink = 14,
    /** 同意连麦 */
    agreeLink = 15,
    /** 取消连麦 */
    cancelLink = 16,
    /** 弹窗消息 */
    popup = 17,
    /** 初始化存储信息 */
    initStorage = 18,
    /** 息屏亮屏通知（IM 自定义消息） */
    verifyUseridNotify="verify_userid_notify",
    /** IM 重登录通知 */
    imLoginNotify="im_login_notify",
    /** 直播录制生成通知 */
    LiveRecordGenerate="live_record_generate_notify",
    /** 直播优惠券推送 */
    liveCoupon = 45
}

/**
 * 发送评论角色枚举
 * @description 定义直播间发言者角色类型
 */
export const enum CommentUserEnum{
    /** 主播 */
    Streamer=100,
    /** 助教 */
    StreamMgr=200,
}

/**
 * 发送课程评论
 * @param params - 评论参数
 * @returns 发送结果
 */
export function sendCourseComment(params:SendCommentParams){
    return JRequest.post<string>({
        url: sPlatformUrl(CommentApi.sendComment),
        params:{
            data:params
        }
    });
}
