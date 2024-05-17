export const enum PayTypeEnum {
    OnlinePay=1,
    LogisticsPay,
    EarnestPay
}
export interface OrderPayTypeDTO {
    /**
     * 物流代收金额，单位分
     */
    cashOnDelivery?: number | null;
    /**
     * 商品总金额，单位分
     */
    goodsAmount?: number | null;
    /**
     * 主键
     */
    id?: number | null;
    /**
     * 订单总金额，单位分
     */
    money?: number | null;
    /**
     * 在线支付金额，单位分
     */
    onlinePayment?: number | null;
    /**
     * 订单编号
     */
    orderCode?: null | string;
    /**
     * 支付方式。0=未支付；1=在线支付；2=物流代收；3=支付定金；
     */
    payType?: number | null;
    /**
     * 运费，单位分
     */
    shippingFee?: number | null;
    /**
     * 修改时间
     */
    updateTime?: null | string;
}