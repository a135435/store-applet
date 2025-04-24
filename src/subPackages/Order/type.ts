/** 处方状态 */
export enum PrescriptionStatus {
    /** 待开方 */
    Wait = '1',
    /** 已开方 */
    Success = '2'
}

/** 是否处方单 */
export enum IsPrescription {
    /** 处方单   */
    Prescription = '1',
    /** 非处方单 */
    NonPrescription = '0'
}
