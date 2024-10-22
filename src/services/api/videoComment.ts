import {JRequest} from "@/services"
import type { visitDataTypeEnum,auditStateEnum } from "@/enum/videoCommentEnum"

/** 视频评论 */
const enum VideoCommentEnum{
    videoCommentPage = "/applet/videoComment/page",
    videoCommentAdd = "/applet/videoComment/add",
    videoCommentDelete = "/applet/videoComment/delete",
    videoCommentLike = "/applet/videoCommentLike/like",
    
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
export async function videoCommentDelete(id:string,videoId:string){
	return JRequest.delete({
		url:VideoCommentEnum.videoCommentDelete,
		params:{
            id,videoId
        }
	})
}

/** 视频评论点赞 */
export async function videoCommentLike(likeAction:0|1,videoId:string,commentId:string){
	return JRequest.delete({
		url:VideoCommentEnum.videoCommentLike,
		params:{
            likeAction,videoId,commentId
        }
	})
}