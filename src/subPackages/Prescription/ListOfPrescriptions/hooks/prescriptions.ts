import {computed, ref} from 'vue'
import {PrescriptionStatus} from "@/enum/prescriptionsEnum";

export default function pre() {
    // 处方单表单
    const preFrom = {
        id: '',
        status: 0,
        expireTime: "",
        webHospitalName: "",
        pdfMinioUrl: "",
        patientName: "",
        patientSex: "",
        patientAge: "",
        departmentName: "",
        diagTime: "",
        clinicalDiagnosis: "嘟嘟,小懒蛋,嘟嘟,小懒蛋,嘟嘟,小懒蛋,嘟嘟,小懒蛋,嘟嘟,小懒蛋",
        doctorSignImg: "",
        pharmacistSignImg: "",
        presRpList: [
            {
                id: '',
                productId:"",
                productName: "",
                specId:"",
                specName: "",
                routeOfAdministration: 0,
                routeOfAdministrationOther: "",
                frequencyOfAdministration: 0,
                frequencyOfAdministrationOther: "",
                dosage: 0,
                dosageUnits: 0,
                count: 0
            }
        ]
    }
    // 处方状态列表
    const PrescriptionStatus_list = ["待审核", "可使用", "已使用", "审核不通过", "已失效",]
    return {
        preFrom,
        PrescriptionStatus_list,
    }
}