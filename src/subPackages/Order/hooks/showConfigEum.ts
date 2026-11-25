export const enum OrderStatusEnum{
    /**待支付 */
    Unpaid = 1,
    /**待发货 */
    WaitDeliver = 2,
    /**待收货 */
    WaitForReceiving = 3,
    /**已完成 */
    Finished = 4,
    /**已取消 */
    Cancel = 5
}

export const enum OrderTypeEnum{
    /**普通订单 */
    REGULAR = 1,
    /**代下单订单 */
    PLACE_ORDER = 2,
    /**积分订单 */
    POINTS = 3,
}

export const enum OrderPayTypeEnum{
    /**未支付 */
    Unpaid = 0,
    /**在线支付 */
    OnlinePayment = 1,
    /**物流代收 */
    LogisticsCollection = 2,
    /**支付定金 */
    PayTheDeposit = 3,
    /**纯积分支付 */
    PurePointsPayment = 4,
    /**积分+现金 */
    PointsAndCash = 5,
    /**0元购 */
    FREE_PAYMENT = 7
}

export const enum CustomerOperation{
    /**客户撤回申请 */
    WITHDRAW_APPLICATION = 20,
    /**客户申请退款 */
    APPLY_FOR_REFUND = 21,
    /**客户申请取消订单 */
    APPLY_FOR_CANCELLATION = 22,
    /**客户填写物流单号 */
    SUBMIT_SHIPPING_INFO = 23,
    /**客户退货超时 */
    RETURN_TIMEOUT = 24,
}

export const enum orderItemType{
    /**药品 */
    Drug = 1,
    /**疗法 */
    Therapy = 2,
    /**普通商品 */
    Common = 3,
}