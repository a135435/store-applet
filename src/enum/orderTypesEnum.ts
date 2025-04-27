/** 处方单状态 */
export enum PrescriptionStatus {
    /** 非处方单 */
    NonPrescription,
    /** 待开方 */
    Pending,
    /** 已开方 */
    Issued,
    /** 开方失败 */
    Failed,
}

/** 订单商品属性 */
export enum OrderGoodsAttribute {
    /** 普通商品 */
    Normal = 10,
    /** OTC药品 */
    OTC = 11,
    /** 处方药品 */
    Prescription = 12,
    /** 疗法药品 */
    Therapy = 13,
}

