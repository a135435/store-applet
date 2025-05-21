import {computed, ref} from 'vue'
import {PrescriptionStatus} from "@/enum/prescriptionsEnum";

export default function pharmaceuticalInformation() {
    // 给药方式列表
    const routeOfAdministration_list = ["其他", "口服", "外用", "吸入", "舌下给药", "直肠给药", "静脉注射", "肌肉注射", "皮下注射"]
    // 用药频次列表
    const frequencyOfAdministration_list = ["其他", "每日一次", "每日两次", "每日三次", "每日四次", "隔日一次", "每周一次", "每周两次", "每周三次"]
    // 剂量单位
    const dosageUnits_list = ['粒', '片']
    return {
        routeOfAdministration_list,
        frequencyOfAdministration_list,
        dosageUnits_list
    }
}