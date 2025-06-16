export const enum AfterSaleStatus {
    /** 非售后状态 */
    NonAfterSale = 0,
    /** 待商家受理 */
    PendingAcceptance = 1,
    /** 客户撤回申请 */
    CustomerWithdrew = 2,
    /** 商家拒绝退款 */
    MerchantRejectedRefund = 3,
    /** 待客户退货 */
    PendingCustomerReturn = 4,
    /** 待商家收货 */
    PendingMerchantReceipt = 5,
    /** 退货退款关闭 */
    ReturnRefundClosed = 6,
    /** 退款中 */
    RefundInProgress = 7,
    /** 待打款 */
    PendingPayment = 8,
    /** 退款完成 */
    RefundCompleted = 9,
    /** 商家同意取消订单 */
    MerchantApprovedCancellation = 10,
    /** 商家拒绝取消订单 */
    MerchantRejectedCancellation = 11
}

export const enum medicalConsultationStatus {
    /** 待支付 */
    PendingPayment = 1,
    /** 待接诊 */
    PendingConsultation = 2,
    /** 咨询中 */
    InConsultation = 3,
    /** 已完成 */
    Completed = 4,
    /** 已取消 */
    Cancelled = 5
}

export const enum ConsultationType {
    /**常规问诊 */
    REGULAR = 1,
    /**预约问诊 */
    APPOINTMENT = 2
}