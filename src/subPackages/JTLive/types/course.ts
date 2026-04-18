/**
 * @module types/course
 * @description
 * JTLive 课程态 / 房间样式的基础枚举。
 * 这些值会直接参与初始化分支判断，必须与后端返回值和接入文档保持一致。
 * @date 2026-04-02
 * @copyFrom src/subPackages/S/Demo/type.ts
 */

/**
 * 房间样式枚举
 *
 * @description
 * 用于切换页面主布局。
 * 当前 JTLive 主要走 `stream` 直播流样式，`course` 仍保留给兼容分支。
 */
export const enum RoomStyleEnum {
  /** 未就绪 */
  NotReady = -1,
  /** 课程模式 */
  course = 1,
  /** 直播流模式 */
  stream,
}

/**
 * 课程状态枚举
 *
 * @description
 * 同时包含：
 * - 后端直接返回的业务状态
 * - 前端根据时间、链接有效期补充推导的 FE 状态
 *
 * 初始化流程里会优先按这些状态落到业务页，而不是统一走异常页。
 */
export const enum CourseStatusEnum {
  /** 初始化状态 */
  idle = -1,
  /** 状态正常 */
  success = 0,
  /** 拉黑 */
  block = 1,
  /** 无权限 */
  noAuth = 2,
  /** 视频过期 */
  expriration = 3,
  /** 链接失效 */
  linkFail = 4,
  /** 未找到相关课程 */
  notFound = 5,
  /** 非会员不能答题 */
  notMember = 6,
  /** 课程未开始 */
  courseNotStreaming = 7,
  /** 客服解除注册 */
  groupMgrDeleted = 8,
  /** 踢出房间 */
  kickoff = 9,
  /** 不在可见范围之内 */
  notAvaiable = 10,
  /** 会员注册通道已关闭 */
  closeRegister = 15,
  /** 代码判断是否过期 */
  FEExpriration = 1001,
  /** 未确认 */
  notConfirm = 11,
  /** 课程还没开始 */
  FECountDown = 18,
}

// ==================== 状态守卫工具函数 ====================

/**
 * 可播放状态集合
 *
 * 这些状态下播放器可以正常渲染和运行：
 * - success: 课程正常进行
 * - courseNotStreaming: 直播未开始（等待开播，展示倒计时）
 */
const PLAYABLE_STATUSES: ReadonlySet<CourseStatusEnum> = new Set([
  CourseStatusEnum.success,
  CourseStatusEnum.courseNotStreaming,
])

/**
 * 判断课程状态是否可播放
 *
 * 可播放状态允许初始化播放器和IM。
 * 非 success 状态（如 courseNotStreaming）不请求商品、优惠券等业务数据。
 */
export function isPlayableCourseStatus(status: CourseStatusEnum): boolean {
  return PLAYABLE_STATUSES.has(status)
}

/**
 * 判断是否允许请求业务数据
 *
 * 仅 success 状态时允许请求商品、优惠券、完播奖励等业务数据。
 * courseNotStreaming（未开播）不请求这些数据。
 */
export function canRequestBusinessData(status: CourseStatusEnum): boolean {
  return status === CourseStatusEnum.success
}

/**
 * 统一的业务数据请求守卫
 *
 * 封装了「idle 豁免 + 业务数据请求判定」的完整判断逻辑，
 * 避免在每个 hook 中重复相同的守卫代码。
 *
 * @param courseStatus - 可选的 Ref<CourseStatusEnum>，未传入时不拦截
 * @returns 是否允许请求业务数据
 */
export function isBusinessDataAllowed(courseStatus?: { value: CourseStatusEnum }): boolean {
  if (!courseStatus) return true
  // idle 表示初始化中，不拦截
  if (courseStatus.value === CourseStatusEnum.idle) return true
  return canRequestBusinessData(courseStatus.value)
}
