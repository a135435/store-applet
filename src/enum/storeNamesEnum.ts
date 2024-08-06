export const enum StoreNamesEnum {
    userInfo = "USER_INFO",
    system='SYSTEM'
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