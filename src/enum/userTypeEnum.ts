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

export const enum isBindPhysType{
    /** 未绑定 */
    UNBOUND= 0,
    /** 已绑定 */
    BOUND=1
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
    Integral=2,
    /** 问诊首页顶部 */
    Inquiry=3,
    /** 问诊首页中部 */
    InquiryCenter=5
}

export const enum OnlineStatusEnum {
    /** 前台运行状态 */
    Online = 'Online',
    /** 后台运行状态 */
    PushOnline = 'PushOnline',
    /** 未登录状态 */
    Offline = 'Offline',
}

export const enum UserTypeEnum {
    /** 小程序用户 */
    MiniProgramUser = 0,
    /** 医生 */
    Doctor  = 1,
}

// 注册状态
export const enum RegistrationStatusEnum {
    /** 已删除 */
    Deleted = 0,
    /** 正常使用 */
    Active = 1
}

// 会话状态
export const enum SessionStatusEnum {
    /** 否 */
    NotInSession = 0,
    /** 是 */
    InSession = 1
}

// 消息内容类型
export const enum LastContentTypeEnum {
    /** 文本消息 */
    TEXT = 'TEXT',
    /** 图片消息 */
    IMG = 'IMG',
    /** 问诊卡片 */
    PRES_CARD = 'PRES_CARD',
    /** 处方卡片 */
    FORMULARY_CARD = 'FORMULARY_CARD',
    /** 系统消息 */
    SYS = 'SYS',
}
// 职称
export const enum titleTypeEnum {
    /** 主任医师 */
    ChiefPhysician = 1,
    /** 副主任医师 */
    DeputyChiefPhysician = 2,
    /** 主治医师 */
    AttendingPhysician = 3,
    /** 住院医师 */
    ResidentPhysician = 4,
    /** 医士 */
    MedicalAssistant = 5
}

/** 优惠券使用状态 */
export const enum CouponUseStatusEnum {
    /** 未使用 */
    NotUsed = 1,
    /** 已使用 */
    Used = 2,
    /** 已过期 */
    Expired = 3
}