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

export const enum OrderFromType {
    /**群管分享 */
    GmShare = 1,
    /**自然流量 */
    NaturalFlow,
    /**群管代下单 */
    GmPlaceOrder,
    /**T9系统订单 */
    T9Ecm
}