/** 问诊单状态 */
export const enum InquiryStatusEnum {
    /** 待支付 */
    PENDING = 1,
    /** 待接诊 */
    WAITING = 2,
    /** 咨询中 */
    CONSULTING = 3,
    /** 已完成 */
    COMPLETED = 4,
    /** 已取消 */
    CANCELLED = 5
}

/** 自定义消息来源 */
export const enum messageFlowEnum {
    in = 1,
    out = 2,
    system = 3
}

