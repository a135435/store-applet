import type {AdministrationMethod, DosageFrequency, DosageUnit} from "@/enum/prescriptionsEnum";

export interface presRpListDTO {
    //记录ID
    id: string,
    // 商品ID
    productId:string,
    //商品通用名
    productName: string,
    //规格ID
    specId:string,
    //规格名称
    specName: string,
    //给药方式
    routeOfAdministration: AdministrationMethod,
    //自定义给药方式，即其他给药方式
    routeOfAdministrationOther: string,
    //用药频次
    frequencyOfAdministration: DosageFrequency,
    //自定义用药频次，即其他用药频次
    frequencyOfAdministrationOther: string,
    //剂量
    dosage: number,
    //剂量单位
    dosageUnits: DosageUnit,
    //购买数量
    count: number
}