// 优惠券类型枚举
export enum CouponType {
  // 通用商品券
  GENERAL_GOODS = 1,
}

// 优惠方式枚举
export enum DiscountType {
  // 满减
  FIXED_AMOUNT = 1,
}

// 适用商品范围枚举
export enum ProductScope {
  // 全部商品可用
  ALL_PRODUCTS = 1,
}

// 优惠券类型映射
export const CouponTypeMap = {
  [CouponType.GENERAL_GOODS]: "通用券",
};

// 优惠方式映射
export const DiscountTypeMap = {
  [DiscountType.FIXED_AMOUNT]: "满减",
};

// 适用商品范围映射
export const ProductScopeMap = {
  [ProductScope.ALL_PRODUCTS]: "全部商品可用",
};

/** 优惠券状态枚举 */
export enum CouponStatus {
  // 全部有效状态
  ALL_VALID = "",
  // 未开始
  NOT_STARTED = 1,
  // 进行中
  IN_PROGRESS = 2,
  // 已结束
  EXPIRED = 3,
  // 停止发放
  CLOSED = 4,
}

/** 优惠券状态选项 */
export const allCouponStatusOptions = [
  {label: "未开始", value: CouponStatus.NOT_STARTED},
  {label: "进行中", value: CouponStatus.IN_PROGRESS},
  {label: "已结束", value: CouponStatus.EXPIRED},
  {label: "停止发放", value: CouponStatus.CLOSED},
];

/** 优惠券状态映射 */
export const CouponStatusMap = {
  [CouponStatus.NOT_STARTED]: "未开始",
  [CouponStatus.IN_PROGRESS]: "进行中",
  [CouponStatus.EXPIRED]: "已过期",
  [CouponStatus.CLOSED]: "已关闭",
};

/** 任务送券数量类型枚举 */
export enum pushQuantityRuleTypeEnum {
  /** 送完为止 */
  SEND_ALL = 0,
  /** 数量限制 */
  LIMIT = 1,
}

/**
 * IM消息中返回的优惠券数据类型
 */
export interface IMCouponMessage {
  /** 规则id */
  pushId: string | number;
  /** 优惠券id */
  couponId: string;
  /** 优惠券名称 */
  couponName: string;
  /** 优惠券类型 */
  couponType: CouponType;
  /** 优惠金额 */
  discountAmount: string;
  /** 优惠方式：1-优惠金额（默认） */
  discountType: DiscountType;
  /** 使用门槛，最大99999(单位：分) */
  useThreshold: number;
  /** 送券倒计时，单位为秒 */
  pushCountdown: number;
  /** 领取后弹窗关闭倒计时，单位为秒 */
  closeCountdown: number;
  /** 领取状态(本地自定义字段)*/
  couponStatus?: string;
}

/**
 * 优惠券任务VO - 优惠券对应的任务
 */
export interface CouponTaskVO {
  /** 任务id(自定义) */
  taskId: number | string;
  /** 关联课程模式：0=录播，1=直播 */
  playType?: number;
  /** 录播优惠券领取时间点 */
  rewardTime?: string;
  /** 发放数量 */
  pushQuantity?: number;
  /** 送券倒计时，单位为秒 */
  pushCountdown?: number;
  /** 领取后弹窗关闭倒计时，单位为秒 */
  closeCountdown?: number;
  /** 任务名称 */
  taskName?: string;
  /** 任务状态：0=未开始，1=进行中，2=已完成，3=已暂停 */
  taskStatus?: number;
  /** 任务送券数量类型 */
  pushQuantityRule?: pushQuantityRuleTypeEnum;
  /** 送券倒计时时间单位 */
  sendCountdownUnit: string;
  /** 领取后弹窗关闭倒计时单位 */
  closeCountdownUnit: string;
  /** 结束时间 */
  endDate: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/**
 * 优惠券推送数据VO
 */
export interface CouponDataVO {
  /*** 主键ID*/
  id?: number;
  /** 优惠券ID */
  couponId?: string;
  /** 优惠券名称 */
  couponName?: string;
  /** 优惠金额 */
  discountAmount: string;
  /** 优惠券类型：1-通用商品券（默认） */
  couponType?: CouponType;
  /** 优惠方式：1-优惠金额（默认） */
  discountType?: DiscountType;
  /** 适用商品范围：1-全部商品可用（默认） */
  productScope?: ProductScope;
  /** 适用商品范围：1-全部商品可用（默认） */
  applyScope: ProductScope;
  /** 使用门槛，最大99999(单位：分) */
  useThreshold?: number;
  /** 课程ID */
  courseId?: number;
  /** 课程名称 */
  courseName?: string;
  /** 课程库ID */
  courseTplId?: number;
  /** 课程库优惠券关联表ID */
  courseTplCouponId?: number;
  /** 送券倒计时，单位为秒 */
  pushCountdown?: number;
  /** 领取后弹窗关闭倒计时，单位为秒 */
  closeCountdown?: number;
  /** 发放数量 */
  pushQuantity?: number;
  /** 领取数量 */
  receivedQuantity?: number;
  /** 直播模式优惠券推送状态：0=停止推送，1=推送中 */
  pushStatus?: number;
  /** 优惠券状态 */
  status?: CouponStatus;
  /** 关联课程模式：0=录播，1=直播 */
  playType?: number;
  /** 时间信息*/
  /** 录播优惠券领取时间点 */
  rewardTime?: string;
  /** 课程播放结束时间 */
  playEnd?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 每日发放限额 */
  dailyIssueLimit?: number;
  /**已使用*/
  usedNum?: number;
  /** 未领取 */
  unreceivedNum?: number;
  /** 领取状态(本地自定义字段)*/
  couponStatus?: string;
  /** 有效期开始时间 */
  startDate:string;
  /** 有效期结束 */
  endDate: string;
  /** 今日已领取数量*/
  todayReceivedNum?: number | string;
  /** 领取数量*/
  receivedNum?: number;
  /** 当前用户是否领取过该优惠券*/
  isReceived: string;
  /** 有效期类型*/
  validityType: number;
  /** 有效天数 */
  validityDays: number;

  /** 排序字段 */
  orderBy?: string;
  /** 是否升序 */
  isAsc?: boolean;

  /** 子列表 - 优惠券对应的任务列表 */
  pushChildList?: CouponTaskVO[];
  /** 子列表 - 优惠券对应的任务列表(新建课程时) */
  couponPushList?: CouponTaskVO[];
}
