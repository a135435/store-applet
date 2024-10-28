import {JRequest} from "@/services"
import type { visitDataTypeEnum,auditStateEnum } from "@/enum/videoCommentEnum"

/** 视频评论 */
const enum VideoCommentEnum{
    videoCommentPage = "/applet/videoComment/page",
    videoCommentPageNologin = "/applet/videoComment/page/noLogin",
    videoCommentAdd = "/applet/videoComment/add",
    videoCommentDelete = "/applet/videoComment/delete",
    videoCommentLike = "/applet/videoCommentLike/like",
    getCommentConfigs = "/applet/globalConfigs/getCommentConfigs",
    getCommentConfigsNoLogin = "/applet/globalConfigs/getCommentConfigs/noLogin",

}

interface videoCommentPageType {
    data:{
        /** 数据权限 */
        visitDataType?:visitDataTypeEnum, 
        /** 昵称 */
        nickName?:string,
        /** 审核状态 */
        auditState?:auditStateEnum,
        /** 视频ID */
        videoId:string
        /** 用户ID */
        userId?:string

    },
    pageVO:{
        current:number,
        size:number,
    }
}
/** 视频评论分页 */
export async function videoCommentPage(params:videoCommentPageType){
	return JRequest.post({
		url:VideoCommentEnum.videoCommentPage,
		params
	})
}
/** 视频评论分页未登录 */
export async function videoCommentPageNologin(params:videoCommentPageType){
	return JRequest.post({
		url:VideoCommentEnum.videoCommentPageNologin,
		params
	})
}
interface videoCommentAddType {
    data:{
        /** 评论 <=128字符 */
        comment:string,
        /** 视频ID */
        videoId:string
        /** 用户ID */
        userId?:string
        /** 是否作者 */
        isAuthor:0|1
    },
}
/** 视频评论新增 */
export async function videoCommentAdd(params:videoCommentAddType){
	return JRequest.post({
		url:VideoCommentEnum.videoCommentAdd,
		params
	})
}
/** 视频评论删除 */
export async function videoCommentDelete(videoId:string,id:string){
	return JRequest.delete({
		url:`${VideoCommentEnum.videoCommentDelete}?id=${id}&&videoId=${videoId}`,
	})
}

export interface videoCommentLikeType {
    data:{
        /** 点赞 */
        likeAction:0|1 | number
        /** 视频ID */
        videoId:string
        /** 评论ID */
        commentId:string
    },
}
/** 视频评论点赞 */
export async function videoCommentLike(params:videoCommentLikeType){
	return JRequest.post({
		url:VideoCommentEnum.videoCommentLike,
		params,
	})
}

/** 获取用户评论配置 */
export async function getCommentConfigs(){
	return JRequest.get({
		url:VideoCommentEnum.getCommentConfigs,
	})
}
/** 获取用户评论配置未登录 */
export async function getCommentConfigsNoLogin(){
	return JRequest.get({
		url:VideoCommentEnum.getCommentConfigsNoLogin,
	})
}