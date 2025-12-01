import {JRequest} from "@/services/index"
import {sPlatformUrl} from "@/utils/S/urlUtils";
import { CommentTypeEnum} from "../../../../services/api/S/comments"
export enum IMCommentApi{
    // genUserSign='/applet/live/im/genUserSign',
    genUserSign='/applet/live/im/genUserSign/v3',
    getHistoryComment = '/courseLive/im/getHistoryComment', //获取历史评论
    // getOnlineMemberNum = '/applet/live/im/getOnlineMemberNum', //获取在线用户人数
    getBannedMemberList = '/courseLive/im/getBannedMemberList', //禁言列表
    imSendComment = '/courseLive/imSendComment', //评论相关操作
    getAppInfo = '/im/getAppInfo', //获取sdkappID
    // bindUserId = '/applet/live/im/bindUserId', //绑定IM账号
}

// 定义事件枚举
export enum IMLiveEventEnum {
  SDK_READY = 'SDK_READY',
  SDK_NOT_READY = 'SDK_NOT_READY',
  /**接收到新得信息 */
  MESSAGE_RECEIVED = 'MESSAGE_RECEIVED',
  /**账号登出 */
  KICKED_OUT = 'KICKED_OUT',
  /**监听网络事件 */
  NET_STATE_CHANGE = 'NET_STATE_CHANGE',
  /**加载评论 */
  LOAD_COMMENT = 'LOAD_COMMENT', 
  /**加入群聊成功 */
  SUCCEED_GROUP = 'SUCCEED_GROUP', 
}

// 定义网络状态枚举
export enum IMNetworkStateEnum {
  /**没有网络 */
  NET_STATE_DISCONNECTED = 'NET_STATE_DISCONNECTED',
  /**网络连接成功 */
  NET_STATE_CONNECTED = 'NET_STATE_CONNECTED',
}

export const enum IMServiceStatusEnum{
    isNotReady,
    Ready
}

/** IM获取历史评论 */
export function getHistoryComment(courseTplId:string,groupId:string) {
    return JRequest.get({
      url: sPlatformUrl(IMCommentApi.getHistoryComment),
      params:{
        courseTplId,
        groupId
      }
    })
  }
/**获取IM账号密钥 */
export function genUserSign(liveType = 0){
    return JRequest.get({
      url: sPlatformUrl(IMCommentApi.genUserSign),
      params:{
        liveType
      }
    })
}
/** 获取在线用户人数 */
// export function getOnlineMemberNum (groupId:string) {
//     return JRequest.get({
//       url: sPlatformUrl(IMCommentApi.getOnlineMemberNum),
//       params:{
//         groupId
//       }
//     })
// }
type IMSendCommentType = {
  data:{
    /**群聊id */
    imGroupId:string,
    courseTplId:string,
    comment:string,
    type:CommentTypeEnum,
    // im评论id
    imCommentId?:string,
    id?:string
  }
}
/** 获取在线用户成员 */
export function imSendComment(params:IMSendCommentType) {
  return JRequest.post({
    url: sPlatformUrl(IMCommentApi.imSendComment),
    params,
    
  })
}
/** 获取SDK_APP_ID */
export function getAppInfo() {
  return JRequest.post({
    url: sPlatformUrl(IMCommentApi.getAppInfo),
  })
}

// export const PopNotificaApi = {
//   get: "popNotifica/get"
// }

// /** 获取弹窗信息 */
// export function getPopNotificaById(_params: {
//   courseTplId: string | number;
//   imGroupId: string;
// }) {
//   return JRequest.get({
//     url: sPlatformUrl(PopNotificaApi.get),
//     requestConfig: {
//       isQueryParams: true,
//     },
//     params: _params,
//   })
// };
//禁言会员列表
export function getBannedMemberList(courseTplId:string,liveType:number) {
  return JRequest.get({
    url: sPlatformUrl(IMCommentApi.getBannedMemberList),
    params:{
      courseTplId,
      liveType
    }
  });
}
//绑定IM账号
// export function bindUserId(imUserId:string,liveType:number) {
//   return JRequest.post({
//     url: sPlatformUrl(IMCommentApi.bindUserId),
//     params:{
//       imUserId,
//       liveType
//     }
//   });
// }