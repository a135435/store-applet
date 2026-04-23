/**
 * 优惠券类型
 */
export const enum CouponType {
  /** 通用商品券 */
  GENERAL_GOODS = 1,
}

/**
 * 优惠方式
 */
export const enum DiscountType {
  /** 满减 */
  FIXED_AMOUNT = 1,
}

/**
 * 商品适用范围
 */
export const enum ProductScope {
  /** 全部商品可用 */
  ALL_PRODUCTS = 1,
}

/**
 * 优惠券状态
 */
export const enum CouponStatus {
  ALL_VALID = 0,
  NOT_STARTED = 1,
  IN_PROGRESS = 2,
  EXPIRED = 3,
  CLOSED = 4,
}

/** 优惠券类型名称映射 */
export const CouponTypeLabel: Record<number, string> = {
  [CouponType.GENERAL_GOODS]: '通用券',
}

/** 优惠方式名称映射 */
export const DiscountTypeLabel: Record<number, string> = {
  [DiscountType.FIXED_AMOUNT]: '满减',
}

/**
 * 直播优惠券数据。
 *
 * 这里只保留 JTLive 实际消费到的字段，避免继续依赖录播分包的重型类型。
 */
export interface JTLiveCouponItem {
  id?: string | number
  pushId?: string | number
  couponPushId?: string | number
  courseTplCouponId?: string | number
  couponId?: string
  couponName?: string
  couponType?: CouponType | number | string
  discountType?: DiscountType | number | string
  discountAmount?: string | number
  useThreshold?: string | number
  courseName?: string
  courseTplId?: string | number
  playType?: number
  playEnd?: string
  pushQuantity?: string | number
  pushStatus?: string | number
  status?: string | number
  startDate?: string
  endDate?: string
  validityType?: number
  validityDays?: number
  receivedNum?: string | number
  receivedQuantity?: string | number
  todayReceivedNum?: string | number
  isReceived?: string | boolean | number
}

/**
 * 红包奖励数据。
 */
export interface JTLiveRedPacketItem {
  isAvailability: 0 | 1
  hbType: number
  hbReceiveTime: number
  money: number
  point: number
  completePoint: number
  completeDay: number
  tplLevelId: string
  /** 是否已发放/已领取 */
  isReceived: boolean
}

export const enum JTLivePointsNoticeType {
  FirstTimeViewing = 'FIRST_TIME_VIEWING',
  Completion = 'COMPLETION',
  ContinuousCompletion = 'CONTINUOUS_COMPLETION',
}

/**
 * 积分提示项。
 */
export interface JTLivePointsNoticeItem {
  type: JTLivePointsNoticeType
  label: string
  description: string
  points: number
}

export const enum JTLiveLotteryStatus {
  NotParticipate = 'NOT_PARTICIPATE',
  ParticipateSuccess = 'PARTICIPATE_SUCCESS',
  WinPrize = 'WIN_PRIZE',
  NotWinPrize = 'NOT_WIN_PRIZE',
  SubmitInfo = 'SUBMIT_INFO',
  Finished = 'FINISH_PARTICIPATE',
}

export const enum JTLiveLotteryWheelStatus {
  NotStart = 'NOT_START',
  Running = 'RUNNING',
  NeedToFinish = 'NEED_TO_FINISH',
  Finish = 'FINISH',
}

export interface JTLiveLotteryPrizeField {
  id?: string | number
  title?: string
  message?: string
  desc?: string
  type?: string | number
  isRequired?: boolean | number
  sort?: string | number
}

export interface JTLiveLotteryPrizeItem {
  id?: string | number
  name?: string
  image?: string
  text?: string
}

export interface JTLiveLotteryInfo {
  id?: string | number
  liveCourseId?: string
  livePrizeId?: string
  livePrizeName?: string
  imUserId?: string
  memberId?: string
  duration?: number
  isShowWin?: number
  messageList?: JTLiveLotteryPrizeField[]
  prizes?: JTLiveLotteryPrizeItem[]
}

export interface JTLiveLotteryResult {
  id?: string | number
  prizeName?: string
  nickname?: string
}

export interface JTLiveLotteryWinner {
  id?: string | number
  nickname?: string
  prizeName?: string
}

export const enum JTLiveWelfareStatus {
  NotParticipate = 'NOT_PARTICIPATE',
  ParticipateSuccess = 'PARTICIPATE_SUCCESS',
  WinPrize = 'WIN_PRIZE',
  NotWinPrize = 'NOT_WIN_PRIZE',
  SubmitInfo = 'SUBMIT_INFO',
  Finished = 'FINISHED',
}

export interface JTLiveWelfareField {
  id?: string | number
  title?: string
  desc?: string
  type?: string | number
  isRequired?: boolean | number
  sort?: string | number
}

export interface JTLiveWelfareInfo {
  id?: string | number
  lotteryId?: string
  name?: string
  pic?: string
  comment?: string
  drawTime?: string | number
  duration?: number
  participants?: number
  number?: number
  isParticipate?: boolean
  isShowParticipants?: number
  status?: number
  tips?: string
  liveLotteryInfoList?: JTLiveWelfareField[]
}

export interface JTLiveWelfareWinner {
  id?: string | number
  userId?: string
  nickname?: string
  userName?: string
  avatar?: string
  prizeName?: string
}
