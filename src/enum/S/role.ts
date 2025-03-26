/**登录用户的角色类型 */
export const enum RoleTypeEnum {
  /**会员*/
  Member = 1,
  /**客服 */
  Admin = 2,
  /**经销商 */
  Dealer = 3,
}

export const enum DealerAndGroupMgrStatusEnum {
  confirming = 0,
  confirmed = 1,
  rejected = 2,
}
