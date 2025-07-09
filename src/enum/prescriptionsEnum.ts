// 处方状态枚举
export const enum PrescriptionStatus {
    /** 待审核 */
    PendingReview = 0,
    /** 可使用 */
    Available = 1,
    /** 已使用 */
    Used = 2,
    /** 审核不通过 */
    ReviewRejected = 3,
    /** 已失效 */
    Expired = 4
}

// 给药方式枚举
export const enum AdministrationMethod {
    /** 其他 */
    Other = 0,
    /** 口服 */
    Oral = 1,
    /** 外用 */
    External = 2,
    /** 吸入 */
    Inhalation = 3,
    /** 舌下给药 */
    Sublingual = 4,
    /** 直肠给药 */
    Rectal = 5,
    /** 静脉注射 */
    Intravenous = 6,
    /** 肌肉注射 */
    Intramuscular = 7,
    /** 皮下注射 */
    Subcutaneous = 8
}

// 用药频次枚举
export const enum DosageFrequency {
    /** 其他 */
    Other = 0,
    /** 每日一次 */
    OnceDaily = 1,
    /** 每日两次 */
    TwiceDaily = 2,
    /** 每日三次 */
    ThriceDaily = 3,
    /** 每日四次 */
    FourTimesDaily = 4,
    /** 隔日一次 */
    EveryOtherDay = 5,
    /** 每周一次 */
    OnceWeekly = 6,
    /** 每周两次 */
    TwiceWeekly = 7,
    /** 每周三次 */
    ThriceWeekly = 8
}

/** 处方单药品类型 */
export const enum PrescriptionDrugType {
    /** 西药处方 */
    WesternMedicine = 2,
    /** 中药处方 */
    ChineseMedicine = 1,
}