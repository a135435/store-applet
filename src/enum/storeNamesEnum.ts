export const enum StoreNamesEnum {
    userInfo = "USER_INFO",
    system='SYSTEM',
    Distribution='DISTRIBUTION'
}

export const enum StoreQualityEnum {
    /**公有性质 */
    public,
    /**私有性质 */
    private,
}

export const enum StorePayMode {
    notPay,
    weChatPay,
    fuiouPay
}
export const enum StoreFyPayMode{
    currentApp = 1,
    fyApp = 2
}

/**商城类型 */
export const enum StoreTypeEnum{
    /**普通商城 */
    common = 1,
    /**医药商城 */
    medicine
}
/**当前订单类型 */
export const enum NowOrderType{
    /**其他订单 */
    StoreOrder = 'store',
    /**直播间订单 */
    LiveStreamOrder = 'sg',
}

/** 是否分销二维码进入场景 */
export const enum DistributionScene{
    /**非分销二维码进入 */
    unDistribution='0',
    /**是分销二维码进入 */
    isDistribution='1'
}

/** 积分渠道 */
export const enum PointChannel{
    /**商城 */
    mall = 0,
    /**社群 */
    group = 1,
    /**门店 */
    store = 2,
}