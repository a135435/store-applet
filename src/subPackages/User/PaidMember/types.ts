/** 是否付费会员状态 0=未付费;1=已付费 */
export const enum IsPaidMemberStatusEnum{
    /** 未付费 */
    NotPaid = 0,
    /** 已付费 */
    Paid = 1
}

/** 付费会员支付状态 0=待审核;1=待支付;2=已支付;3=退款中;4=已退款;5=退款失败;6=取消订单 */
export const enum PaidMemberPayStatusEnum{
    /** 待审核 */
    WaitAudit = 0,
    /** 待支付 */
    WaitPay = 1,
    /** 已支付 */
    Paid = 2,
    /** 退款中 */
    Refunding = 3,
    /** 已退款 */
    Refund = 4,
    /** 退款失败 */
    RefundFail = 5,
    /** 取消订单 */
    CancelOrder = 6
}