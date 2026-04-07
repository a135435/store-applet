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
