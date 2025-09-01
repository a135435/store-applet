import type {presRpListDTO} from "@/components/PharmaceuticalInformation/hook/type"
import type {PrescriptionStatus} from "@/enum/orderTypesEnum";
import { PrescriptionDrugType } from "@/enum/prescriptionsEnum"

export interface preObj{
    //处方ID
    id: string,
    //处方状态
    status: PrescriptionStatus,
    //处方失效时间
    expireTime: string,
    //互联网医院名称（固化字段）
    webHospitalName: string,
    //处方笺minio地址：后端已转成CDN地址返回
    pdfMinioUrlPatient: string,
    //患者姓名
    patientName: string,
    //患者性别
    patientSex: string,
    //患者年龄
    patientAge: string,
    //科室名称
    departmentName: string,
    //医生开处方时间
    diagTime: string,
    //临床诊断
    clinicalDiagnosis: string,
    //医生签名照片（固化字段）
    doctorSignImg: string,
    //药师签名照片（固化字段）
    pharmacistSignImg: string,
    // 取药记录
    presRpList: presRpListDTO[],
    /** 处方单药品类型 */
    type:PrescriptionDrugType,
    /** 原RP取药记录数 */
    rpSize:number
}

export  interface  preCard{
    //处方ID
    id: string,
    //处方状态
    status: PrescriptionStatus,
    // 就诊医生
    doctorName: string,
    //患者姓名
    patientName: string,
    //患者性别
    patientSex: string,
    //患者年龄
    patientAge: number,
    //科室名称
    departmentName: string,
    //医生开处方时间
    diagTime: string,
    //临床诊断
    clinicalDiagnosis: string,
    // 取药记录
    presRpList: presRpListDTO[]
}