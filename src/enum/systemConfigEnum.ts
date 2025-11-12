export const enum systemConfigEnum {
    /** 订单发货 */
    orderShipping="sto_order_shipping_notification",
    /** 售后状态 */
    afterSales="sto_after_sales_status_notification",
    /** 退货 */
    orderReturn="sto_returns_notification",
    /** 退款成功 */
    refundSuccessful="sto_refund_successful_notification",
    /** 退款失败 */
    refundFailure="sto_refund_failure_notification",
    /** 医生接诊消息模板 */
    doctorConsultationMsg="sto_doctor_consultation_msg_template",
    /** 处方支付通知模板 */
    presPaymentNotification="sto_pres_payment_notification_template"
}

export const enum SystemParamKeyEnum{
    IntegralStore = "sto_point_enable"
}

export const enum SystemPDFKeyEnum{
    Agreement = "sto_user_agreement",
    Policy = "sto_privacy_policy",
    Consent = "sto_informed_consent"
}

export const enum IntegralStoreConfigEnum{
    /** 积分规则 */
    rule = "sto_point_rule_status",
    /** 积分明细 */
    pointsRecord = "sto_point_detail_status",
    /** 兑换记录 */
    exchangeRecord = "sto_point_exchange_record_status"
}

/**
 * @description 轮播图跳转目标
 */
export const enum BannerTargetType {
    /** 默认无 */
    DEFAULT = 0,
    /** 小程序商品详情 */
    MINI_PROGRAM_GOODS_DETAIL = 1,  
    /** 文章详情 */
    ARTICLE_DETAIL = 2, 
    /** 外部链接 */
    EXTERNAL_LINK = 3,
}