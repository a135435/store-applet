import {JRequest} from "@/services/index"
// 处方接口
const enum PrescriptionApiEnum{
    add="/applet/pres/add",
    check="/applet/pres/checkAndFindProductPresOptions"
}

export interface PrescriptionAddParams {
    data: PrescriptionAddData;
    [property: string]: any;
}

export interface PrescriptionAddData {
    /**
     * 是否过敏史：0=无，1=有
     */
    allergyHi?: number;
    /**
     * 购物项ID(数组格式)
     */
    cartItemIdList: number[];
    /**
     * 当前阶段：1=无、2=备孕、3=妊娠、4=哺乳
     */
    currentPeriod?: number;
    /**
     * 用药人身份证
     */
    idNo: string;
    /**
     * 是否家族病史：0=无，1=有
     */
    isHomeMedicalHi?: number;
    /**
     * 肾功能：0=无，1=有
     */
    isKidney?: number;
    /**
     * 肝功能：0=无，1=有
     */
    isLiver?: number;
    /**
     * 是否有病史：0=无，1=有
     */
    isMedicalHi?: number;
    /**
     * 用药人手机号
     */
    mobile: string;
    /**
     * 用药人真实姓名
     */
    name: string;
    /**
     * 客户病症(数组格式)
     */
    presProductList: PresProductList[];
    /**
     * 与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
     */
    relation: number;
    [property: string]: any;
}
export interface PresProductList {
    /**
     * 数量
     */
    count: number;
    /**
     * 病症描述集合(数组格式，每个商品、每种病症为一条记录)
     */
    options: Option[];
    /**
     * 商品ID
     */
    productId: number;
    /**
     * 规格ID
     */
    specId: number;
    [property: string]: any;
}
export interface Option {
    /**
     * 病症描述
     */
    option: string;
    /**
     * 病症选项ID
     */
    optionId: number;
    [property: string]: any;
}
export interface PrescriptionCheck {
    data?: {
        /**
         * 商品ID集合，数组格式
         */
        productIdList: number[];
        [property: string]: any;
    };
    [property: string]: any;
}
export async function PrescriptionAdd(params:PrescriptionAddParams){
    return JRequest.post({
        url:PrescriptionApiEnum.add,
        params,
        requestConfig:{
            withToken:false
        },
    })
}
export async function PrescriptionCheck(params:PrescriptionCheck){
    return JRequest.post({
        url:PrescriptionApiEnum.check,
        params,
        requestConfig:{
            withToken:false
        },
    })
}