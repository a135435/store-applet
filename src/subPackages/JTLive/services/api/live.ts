/**
 * 直播 API 接口
 *
 * @description
 * JTLive 页面当前直接使用到的轻量直播接口集合。
 * 这里保留的是播放器和房间层常用能力，复杂初始化详情仍通过
 * `services/api/S/stream` 里的共享接口获取。
 */

import { JRequest } from '@/services'
import { sPlatformUrl } from '@/utils/S/urlUtils'

/**
 * 直播 API 枚举
 */
const enum LiveApi {
  /** 普通直播进出房间 */
  enterOrExitLive = '/applet/live/enterOrExitLive',
  /** 云直播进出房间 */
  enterOrExitCloudLive = '/liveVisitorEntity/enterOrExitLive',
  /** 直播公告 */
  getAnnouncement = '/liveConfig/get',
}

/**
 * 直播信息响应
 */
export interface LiveInfo {
  /** 直播ID */
  liveId: string
  /** 课程模板ID */
  courseTplId: string
  /** IM群组ID */
  imGroupId: string
  /** 直播标题 */
  title: string
  /** 直播封面 */
  cover: string
  /** 直播状态：0=未开始，1=直播中，2=已结束 */
  status: 0 | 1 | 2
  /** 直播开始时间 */
  startTime: string
  /** 直播结束时间 */
  endTime: string
  /** 主播ID */
  streamerId: string
  /** 主播名称 */
  streamerName: string
  /** 主播头像 */
  streamerImg: string
  /** 播放地址 */
  streamUrl?: string
  /** 在线人数 */
  onlineCount?: number
  /** 观看权限：0=公开，1=会员 */
  permission?: 0 | 1
}

/**
 * 进入/退出直播间参数
 */
export interface EnterOrExitLiveParams {
  /** 课程模板ID */
  courseTplId: string
  /** 0=退出，1=进入 */
  entryOrExit: 0 | 1
  /** 是否云直播 */
  isCloudStream?: boolean
}

/**
 * 进入或退出直播间。
 *
 * @description
 * 会根据 `isCloudStream` 自动切换普通直播和云直播接口。
 */
export const enterOrExitLive = (params: EnterOrExitLiveParams) => {
  return JRequest.get<void>({
    url: sPlatformUrl(params.isCloudStream ? LiveApi.enterOrExitCloudLive : LiveApi.enterOrExitLive),
    params,
  })
}

/**
 * 获取 IM 群在线人数。
 *
 * @description
 * 这是直播间页当前展示"xx 人在线"使用的接口。
 *
 * @param groupId 群组 ID
 */
export const getOnlineMemberNum = (groupId: string) => {
  return JRequest.get<number | { onlineNumber?: number; count?: number }>({
    url: sPlatformUrl(`/applet/im/getOnlineMemberNum?groupId=${encodeURIComponent(groupId)}`),
  })
}

/**
 * 直播公告响应
 */
export interface LiveAnnouncementInfo {
  /** 公告内容 */
  content: string
}

/**
 * 获取直播公告。
 *
 * @param courseTplId 课程模板 ID
 */
export const getLiveAnnouncement = (courseTplId: string) => {
  return JRequest.post<LiveAnnouncementInfo>({
    url: sPlatformUrl(LiveApi.getAnnouncement),
    params: {
      data: {
        courseTplId,
      },
    },
  })
}
