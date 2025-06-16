export interface medicalConsultations_list{
    // 问诊单ID
    id: string,
    // 问诊单编号
    code: string,
    // 创建时间，即问诊下单时间
    createTime: string,
    // 问诊状态。0=旧版本处方记录；1=待支付；2=待接诊；3=咨询中；4=已完成；5=已取消
    consultationStatus: number,
    // 问诊形式。1=图文问诊 2=视频问诊
    form: number,
    // 问诊类型。1=常规问诊 2=视频问诊
    type: number,
    // 预约时间
    preBookTime: string,
    // 科室名称（固化字段）
    departmentName: string,
    // 医生ID
    doctorId:string,
    // 医生头像 医师头像
    doctorImg: string,
    // 医生姓名
    doctorName: string,
    // 患者姓名
    patientName: string,
    // 患者性别
    patientSex: string,
    // 患者年龄
    patientAge: string,
    // 主诉
    chiefComplaint: string,
    // 医患会话ID
    sessionId: string,
    // 审核通过的处方ID集合
    auditFormularyIds:string[]
}

export interface medicalConsultations_detail{
    // 问诊单ID
    id:string,
    // 问诊单状态
    consultationStatus: number,
    // 问诊编号 -订单编号
    code:string,
    // 问诊费用-订单金额
    fee: number,
    // 下单时间
    createTime: string,
    // 退款金额
    refundAmount: number,
    // 取消状态
    state: number,
    // 取消原因
    cancelReason: string,
    // 取消时间
    cancelTime: string,
}