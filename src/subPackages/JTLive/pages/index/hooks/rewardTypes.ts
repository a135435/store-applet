/**
 * @module pages/index/hooks/rewardTypes
 * @description 红包/积分/完播奖励 - 共享类型定义与枚举
 */

/** 红包类型枚举（替代魔法数字） */
export const enum HbType {
  /** 完播奖励 - 触发 videoCompletion(EVERYDAY_COMPLETION) */
  COMPLETION = 1,
  /** 普通红包 - 触发 receiveTimeHbRequestPost */
  NORMAL = 2,
  /** 首次观看 - 触发 videoCompletion(NEW_REGISTER) */
  FIRST_WATCH = 3,
}

/** hbCountdown API 响应中的单条奖励项（后端原始格式） */
export interface HbTimeInfoRaw {
  hbType?: number
  tplLevelId?: string | number
  isAvailability?: number | boolean | string
  money?: number | string
  point?: number | string
  completePoint?: number | string
  completeDay?: number | string
  hbReceiveTime?: number | string
  isReceived?: boolean | number | string
}

/** 规范化后的奖励项 */
export interface RewardItem {
  hbType: HbType
  tplLevelId: string
  isAvailability: 0 | 1
  money: number
  point: number
  completePoint: number
  completeDay: number
  hbReceiveTime: number
  isReceived: boolean
}

/** 轨道项：在原始列表基础上附带索引和唯一键 */
export interface RewardTrackItem {
  readonly raw: RewardItem
  readonly sourceIndex: number
  readonly key: string
}

/** 弹窗展示类型 */
export const enum RewardPopupType {
  /** 仅红包 */
  RED_PACKET = 'redPacket',
  /** 仅积分 */
  POINTS = 'points',
  /** 红包 + 积分合并展示 */
  COMBINED = 'combined',
  /** 完播奖励详细展示（videoCompletion 返回的多项积分） */
  COMPLETION_DETAIL = 'completionDetail',
}

/** 领取请求结果 */
export interface RewardClaimResult {
  success: boolean
  /** videoCompletion(EVERYDAY_COMPLETION) 返回的详细积分 */
  completionRewardData?: {
    firstTimeViewingPoint: number
    completionPoint: number
    continuousCompletionPoint: number
    continuousCompletionDay: number
  }
  errorMessage?: string
}

/** 轨道类型标记 */
export const enum TrackType {
  POINTS = 'points',
  RED_PACKET = 'redPacket',
}
