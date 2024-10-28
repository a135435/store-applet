export const enum visitDataTypeEnum {
    /** 全平台数据 */
    Member=0,
    /** 经销商数据 */
    Dealer=1,
    /** 群管数据 */
    GroupMgr=2,
}

export const enum auditStateEnum {
    /** 等待审核 */
    AuditAwai=0,
    /** 审核通过 */
    AuditPass=1,
    /** 审核不通过 */
    AuditNoPass=2,
    /** 免审核 */
    SkipPass=3,
}