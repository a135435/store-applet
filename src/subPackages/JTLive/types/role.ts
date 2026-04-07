/**
 * JTLive 用户角色枚举
 *
 * @description
 * 与直播详情、权限判断和评论互动直接相关。
 * 这里保留了与旧业务兼容的 `Admin = 2` 别名，避免迁移时出现分支缺口。
 */
export const enum RoleTypeEnum {
  /**会员*/
  Member = 1,
  /**客服/助教 */
  StreamMgr = 2,
  /**主播 */
  Streamer = 4,
  /**客服（兼容旧代码） */
  Admin = 2,
  /**经销商 */
  Dealer = 3,
}

/**
 * 经销商/群管审核状态
 *
 * @description
 * 主要用于处理 `noAuth` 向 `notConfirm` 的业务映射。
 */
export const enum DealerAndGroupMgrStatusEnum {
  confirming = 0,
  confirmed = 1,
  rejected = 2,
}
