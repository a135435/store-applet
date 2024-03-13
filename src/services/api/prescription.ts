import {JRequest} from "@/services/index"
import type { PageVOType } from "@/pages/User/prescription/types";

const enum PrescriptionApi{
	myPage="/applet/pres/page",
    preDetail = "/applet/pres/getDetail",
    deletePre = "/applet/pres/delete"
}

interface PrescriptParams{
	data:{
        customerId?:string,
    },
    pageVO:PageVOType
}
interface presProductListResponse{
    productId: string,
    productName: string,
    productPath: string,
    specName: string,
    count: number,
    rpCount: number,
    options:Array<{option:string}>
}
export interface GetDetailSumResponse{
    "id":string,
    "platform":string, //医院名称
    "doctorName":string, //医生姓名
    "diagTime":string, //开处方时间
    "diagDesc":string, //诊断说明
    "comment":string, //补充说明
    "presFile":string, //处方文件
    "name":string, //真实姓名
    "gender":string, //性别
    "relation":string, //与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
    "maskIdNo":string, //身份证号
    "maskMobile":string, //手机号
    "isMedicalHi":number, //是否有病史：0=无，1=有
    "allergyHi":number, //是否过敏史：0=无，1=有
    "isHomeMedicalHi":number, //是否家族病史：0=无，1=有
    "isLiver":number, //肝功能：0=无，1=有
    "isKidney":number, //肾功能：0=无，1=有
    "currentPeriod":number, //当前阶段：1=无、2=备孕、3=妊娠、4=哺乳
    "status":number, //处方状态：0=未开方、1=已开方、2=已下单、9=已取消
    "doctorId":string, //医生id
    "presProductList":Array<presProductListResponse> //处方相关病症


}
export async function MyPrescript(params:PrescriptParams){
    return JRequest.post({
        url: PrescriptionApi.myPage,
        params:{
            data:{
                courseId:params.data.customerId,
            },
            pageVO:params.pageVO
            
        }
    });
}
//处方详情
export function GetPresctiptDetail(id:string){
    return JRequest.get<string>({
        url: PrescriptionApi.preDetail,
        params:{
            id
        }
    });
}
//取消处方
export function DeletePrescript(id:string){
    return JRequest.delete({
        url: `${PrescriptionApi.deletePre}?id=${id}`,
        // params:{
        //     id
        // },
    });
}
