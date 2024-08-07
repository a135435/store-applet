export const enum systemConfigEnum {
    orderShipping="sto_order_shipping_notification",            // 订单发货
    afterSales="sto_after_sales_status_notification",           // 售后状态
    orderReturn="sto_returns_notification",                     // 退货
    refundSuccessful="sto_refund_successful_notification",      // 退款成功
    refundFailure="sto_refund_failure_notification"             // 退款失败
}

export const enum SystemParamKeyEnum{
    IntegralStore = "sto_point_enable"
}

export const enum systemPDFKeyEnum{
    Agreement = "sto_user_agreement",
    Policy = "sto_privacy_policy",
    Consent = "sto_informed_consent"
}