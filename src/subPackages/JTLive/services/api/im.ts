/**
 * @module services/api/im
 * @description IM 相关 API（JTLive 独立版本）
 * @date 2026-04-02
 * @copyFrom src/subPackages/S/services/api/IM.ts
 */

import { JRequest } from '@/services/index'
import { sPlatformUrl } from '@/utils/S/urlUtils'
import type { CommentTypeEnum } from '@/services/api/S/comments'

// 重导出 IM 类型（统一从 modules/im/types/sdk.ts 导入）
export { IMLiveEventEnum, IMNetworkStateEnum, IMServiceStatusEnum } from '@/subPackages/JTLive/modules/im/types/sdk'

/**
 * IM 评论 API 枚举
 */
export enum IMCommentApi {
  /** 生成用户签名 - v3 版本 */
  genUserSign = '/applet/live/im/genUserSign/v3',
  /** 获取历史评论 */
  getHistoryComment = '/courseLive/im/getHistoryComment',
  /** 获取禁言列表 */
  getBannedMemberList = '/courseLive/im/getBannedMemberList',
  /** 发送评论 */
  imSendComment = '/courseLive/imSendComment',
  /** 获取 SDK AppID */
  getAppInfo = '/im/getAppInfo',
}

/**
 * 获取 IM 历史评论
 * @param courseTplId 课程模板 ID
 * @param groupId 群组 ID
 */
export function getHistoryComment(courseTplId: string, groupId: string) {
  return JRequest.get({
    url: sPlatformUrl(IMCommentApi.getHistoryComment),
    params: {
      courseTplId,
      groupId,
    },
  })
}

/**
 * 获取 IM 账号密钥
 * @param liveType 直播类型
 */
export function genUserSign(liveType = 0) {
  return JRequest.get({
    url: sPlatformUrl(IMCommentApi.genUserSign),
    params: {
      liveType,
    },
  })
}

/**
 * IM 发送评论参数
 */
interface IMSendCommentType {
  data: {
    /** 群聊 ID */
    imGroupId: string
    courseTplId: string
    comment: string
    type: CommentTypeEnum
    /** IM 评论 ID */
    imCommentId?: string
    id?: string
  }
}

/**
 * IM 发送评论
 */
export function imSendComment(params: IMSendCommentType) {
  return JRequest.post({
    url: sPlatformUrl(IMCommentApi.imSendComment),
    params,
  })
}

/**
 * 获取 SDK_APP_ID
 */
export function getAppInfo() {
  return JRequest.post({
    url: sPlatformUrl(IMCommentApi.getAppInfo),
  })
}

/**
 * 获取禁言会员列表
 * @param courseTplId 课程模板 ID
 * @param liveType 直播类型
 */
export function getBannedMemberList(courseTplId: string, liveType: number) {
  return JRequest.get({
    url: sPlatformUrl(IMCommentApi.getBannedMemberList),
    params: {
      courseTplId,
      liveType,
    },
  })
}
