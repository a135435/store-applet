import {computed, ref} from 'vue'
import {PrescriptionStatus} from "@/enum/prescriptionsEnum";
import preCancel from "@/static/images/user/medicalConsultation/preCancel.png";
import cancelled_1 from "@/static/images/user/medicalConsultation/cancelled_1.png";
import background_2 from "@/static/images/user/medicalConsultation/background_2.png";
import background_3 from "@/static/images/user/medicalConsultation/background_3.png";
import cancelled_icon from "@/static/images/user/medicalConsultation/cancelled_icon.png";

export default function pre() {
    // 处方单表单
    const preFrom = {
        id: '',
        status: 0,
        expireTime: "",
        webHospitalName: "",
        pdfMinioUrlPatient: "",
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
    const PrescriptionStatus_list = [
            {
                name:"待审核",
                static_color:"#378BFE",
            },
            {
                name:"可使用",
                static_color:"#FFBC47",
            },
            {
                name:"已使用",
                static_color:"#4BE092",
            },
            {
                name:"审核不通过",
                static_color:"#FF6864",
            },
            {
                name:"已失效",
                static_color:"#999999",
            },
        ]
    const Countdown = (time) => {
        time = time.replaceAll('-', '/')
        const now = new Date()
        const target = new Date(time)
        const diff = target - now
        const days = Math.floor(diff / (1000 * 60 * 60 * 24))
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
        let str = days?days+'天':''
        str += hours?hours+'小时':''
        str += minutes?minutes+'分':''
        return `(${str}后失效)`
    }
    return {
        preFrom,
        PrescriptionStatus_list,
        Countdown
    }
}