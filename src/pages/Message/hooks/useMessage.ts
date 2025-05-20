import {computed, ref} from 'vue'
import type {imUserDTODate} from "@/pages/Message/hooks/type";

const messageList = ref<any>([])

const imUserDTO = ref<imUserDTODate>(<imUserDTODate>{
    id: "",
    createTime: "",
    updateTime: "",
    imUserId: "",
    userId: "",
    userType: 0,
    onlineStatus: 'PushOnline',
    platforms: "",
    isInConversation: 0,
    conversationBeginTime: "",
    conversationEndTime: "",
    registrationState: 1,
    registrationTime: "",
})
export default function message() {
    // 消息分类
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
                productName: "",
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
    return {
        preFrom,

    }
}