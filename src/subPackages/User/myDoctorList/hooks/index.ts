import {computed, ref} from 'vue'
import medicalDoctor from "@/static/images/user/medicalConsultation/medicalDoctor.png"
export default function doctor() {
    // 医生假数据列表
    const doctorList = [
        {
            img:medicalDoctor,
            nickname:'繁华',
            institutionName:'第72集团军医师',
            title:'副主任医师',
            desc:'皮肤类疾病的诊断、治疗，皮肤类疾病的中医诊疗皮肤类疾病的皮肤类疾病的诊断、治疗，皮肤类疾病的中医诊疗皮肤类疾病的',
        },
        {
            img:medicalDoctor,
            nickname:'繁华1',
            institutionName:'第72集团军医师',
            title:'副主任医师',
            desc:'皮肤类疾病的诊断、治疗，皮肤类疾病的中医诊疗皮肤类疾病的皮肤类疾病的诊断、治疗，皮肤类疾病的中医诊疗皮肤类疾病的',
        },
        {
            img:medicalDoctor,
            nickname:'繁华2',
            institutionName:'第72集团军医师',
            title:'副主任医师',
            desc:'皮肤类疾病的诊断、治疗，皮肤类疾病的中医诊疗皮肤类疾病的皮肤类疾病的诊断、治疗，皮肤类疾病的中医诊疗皮肤类疾病的',
        },
        {
            img:medicalDoctor,
            nickname:'繁华3',
            institutionName:'第72集团军医师',
            title:'副主任医师',
            desc:'皮肤类疾病的诊断、治疗，皮肤类疾病的中医诊疗皮肤类疾病的',
        },
    ]
    return {
        doctorList
    }
}