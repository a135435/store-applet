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