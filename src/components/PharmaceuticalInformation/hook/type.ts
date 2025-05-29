import type {AdministrationMethod, DosageFrequency, DosageUnit} from "@/enum/prescriptionsEnum";

export interface presRpListDTO {
    //记录ID
    id: string,
    // 处方ID
    presId:string,
    // 商品ID
    productId:string,
    //商品通用名
    productName: string,
    //规格ID
    specId:string,
    //规格名称
    specName: string,
    //给药方式
    route: AdministrationMethod,
    //自定义给药方式，即其他给药方式
    custRoute: string,
    //用药频次
    freq: DosageFrequency,
    //自定义用药频次，即其他用药频次
    custFreq: string,
    //剂量
    dosage: number,
    //剂量单位
    units: number,
    //购买数量
    count: number
}