export const enum VerifyTypeEnum {
    success = "SUCCESS",
    error="ERROR"
}

export const enum AddressTypeEnum {
    edit = "EDIT",
    add = "ADD",
    orderAdd = "ORDER_ADD"
}

export const enum PathEnum {
    user = "USER",
    recipe = "RECIPE"
}

export const enum UserType{
    /** 会员 */
    Member=1,
    /** 群管 */
    GroupMgr=2
}

export const enum IsDistributor{
    /** 不是分销员 */
    No=0,
    /** 是分销员 */
    Yes=1
}

export const enum SwiperPositionEnum {
    /** 小程序首页首屏 */
    Home=1,
    /** 积分商城首页 */
    Integral,
    /** 问诊首页 */
    Inquiry
}