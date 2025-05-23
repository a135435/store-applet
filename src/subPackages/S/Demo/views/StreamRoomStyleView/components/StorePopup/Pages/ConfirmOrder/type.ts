export const enum GoodsType{
    /**otc药品 */
    OTC_DRUG = 1,
    /**疗法 */
    THERAPY,
    /**普通商品 */
    COMMON_GOODS,
}

export const enum GoodsExistIntegralEnum{
    /**不存在积分商品 */
    NotExist,
    /**存在积分商品 */
    Exist,
}

export const enum PayTypeEnum {
    /**在线支付 */
    OnlinePay=1,
    /**物流代收 */
    LogisticsPay,
    /**定价支付 */
    EarnestPay,
    /**积分支付 */
    PointPay,
    /**定金和积分支付 */
    PointAndOnlinePay
}

export const enum PayStatusEnum {
    SUCCESS = "SUCCESS",
    ERROR = "ERROR",
    NOTPAY = "NOTPAY",
    CLOSED = "CLOSED",
    REFUND = "REFUND",
    NOT_SURE = "NOT_SURE"
}