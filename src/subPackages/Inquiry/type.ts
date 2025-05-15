export interface DoctorEntityPageDTO {
    /**
     * 医生擅长
     */
    beGoodAt?: null | string;
    /**
     * 问诊费用，单位分/次。0代表免费
     */
    consultationFee?: number | null;
    /**
     * 创建时间
     */
    createTime?: null | string;
    /**
     * 科室ID
     */
    departmentId?: number | null;
    /**
     * 科室名称
     */
    departmentName?: null | string;
    /**
     * 医师资格证书编码
     */
    doctorCode?: null | string;
    /**
     * 医师姓名
     */
    doctorName?: null | string;
    /**
     * 主键
     */
    id?: number | null;
    /**
     * 头像
     */
    img?: null | string;
    /**
     * 机构ID
     */
    institutionId?: number | null;
    /**
     * 机构名称
     */
    institutionName?: null | string;
    /**
     * 医生简介
     */
    introduction?: null | string;
    /**
     * 是否启用：0=禁用、1=启用
     * 是否启用
     */
    isActived?: number | null;
    /**
     * 是否支持图文问诊。0=关闭；1=开启
     */
    isPictureText?: number | null;
    /**
     * 是否推荐医生。0=否，1=是
     * 是否推荐
     */
    isReCommend?: number | null;
    /**
     * 手机号码
     */
    mobile?: null | string;
    /**
     * 在线状态。0=否；1=是
     */
    onlineStatus?: number | null;
    /**
     * 开方医院或平台
     * 「已废弃」
     * 开方医院或平台
     */
    platform?: null | string;
    /**
     * 开方权限。0=否；1=是
     */
    presAuth?: number | null;
    /**
     * 医师签名照片
     */
    signImg?: null | string;
    /**
     * 第三方医师编码
     */
    thirdDoctorCode?: null | string;
    /**
     * 职称。1=主任医师；2=副主任医师；3=主治医师；4=住院医师；5=医士
     */
    title?: number | null;
}

const doctorTitleEnum = {
    'director':1,
    'viceDirector':2,
    'attendingPhysician':3,
    'residentPhysician':4,
    'medicalAssistant':5,
}

export const doctorTitleMap = {
    [doctorTitleEnum.director]: '主任医师',
    [doctorTitleEnum.viceDirector]: '副主任医师',
    [doctorTitleEnum.attendingPhysician]: '主治医师',
    [doctorTitleEnum.residentPhysician]: '住院医师',
    [doctorTitleEnum.medicalAssistant]: '医士',
}

export const enum messageFlowEnum {
    in = 1,
    out = 2,
    system = 3
}
