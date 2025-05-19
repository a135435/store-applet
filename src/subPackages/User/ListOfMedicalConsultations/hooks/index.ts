import {computed, ref} from 'vue'
import due_payment_1 from "@/static/images/user/medicalConsultation/due_payment_1.png"
import due_payment_icon from "@/static/images/user/medicalConsultation/due_payment_icon.png"
import cancelled_icon from "@/static/images/user/medicalConsultation/cancelled_icon.png"
import Inquiring_icon from "@/static/images/user/medicalConsultation/Inquiring_icon.png"
import patient_admission_icon from "@/static/images/user/medicalConsultation/patient_admission_icon.png"
import completed_icon from "@/static/images/user/medicalConsultation/completed_icon.png"
import background_2 from "@/static/images/user/medicalConsultation/background_2.png"
import background_3 from "@/static/images/user/medicalConsultation/background_3.png"
import cancelled_1 from "@/static/images/user/medicalConsultation/cancelled_1.png"
import completed_1 from "@/static/images/user/medicalConsultation/completed_1.png"
// 咨询中，已完成
import consultationCompleted from "@/static/images/user/medicalConsultation/consultationCompleted.png"
// 待支付，待接诊
import pendingPatientAdmissionAndPayment from "@/static/images/user/medicalConsultation/pendingPatientAdmissionAndPayment.png"
// 已取消
import preCancel from "@/static/images/user/medicalConsultation/preCancel.png"
export default function medicalConsultations() {
    // 售后状态。0=非售后状态；1=待商家受理；2=客户撤回申请；3=商家拒绝退款；4=待客户退货；5=待商家收货；6=退货退款关闭；
    // 7=退款中；8=待打款；9=退款完成；10=商家同意取消订单；11=商家拒绝取消订单
    const afterSaleStatic = [
        "非售后状态",
        "待商家受理",
        "客户撤回申请",
        "商家拒绝退款",
        "待客户退货",
        "待商家收货",
        "退货退款关闭",
        "退款中",
        "待打款",
        "退款完成",
        "商家同意取消订单",
        "商家拒绝取消订单",
    ]
    // 问诊形式
    const form_list = ['','图文问诊']
    // 问诊列表假数据列表
    const Pharmaceutical_information_list = [
        {
            id: 1,
            createTime: "2025-5-15 12:19",
            consultationStatus: 1,
            form: 1,
            departmentName: "中医内科",
            doctorImg: patient_admission_icon,
            doctorName: "王小强",
            patientName: "嘟嘟",
            patientSex: "男",
            patientAge: "18",
            chiefComplaint: "想撅小懒蛋",
            sessionId: "6969",
            auditFormularyIds: [
                '696969'
            ]
        },{
            id: 2,
            createTime: "2025-5-15 12:29",
            consultationStatus: 2,
            form: 1,
            departmentName: "中医内科",
            doctorImg: patient_admission_icon,
            doctorName: "王小强",
            patientName: "嘟嘟",
            patientSex: "男",
            patientAge: "182",
            chiefComplaint: "想撅小懒蛋2",
            sessionId: "69692",
            auditFormularyIds: [
                '6969692'
            ]
        },{
            id: 3,
            createTime: "2025-5-15 12:39",
            consultationStatus: 3,
            form: 1,
            departmentName: "中医内科",
            doctorImg: patient_admission_icon,
            doctorName: "王小强",
            patientName: "嘟嘟",
            patientSex: "男",
            patientAge: "18",
            chiefComplaint: "想撅小懒蛋3",
            sessionId: "69693",
            auditFormularyIds: [
                '6969693',
                '6969694',
                '6969695'
            ]
        },{
            id: 4,
            createTime: "2025-5-15 12:49",
            consultationStatus: 4,
            form: 1,
            departmentName: "中医内科",
            doctorImg: patient_admission_icon,
            doctorName: "王小强",
            patientName: "嘟嘟",
            patientSex: "男",
            patientAge: "184",
            chiefComplaint: "想撅小懒蛋4",
            sessionId: "69694",
            auditFormularyIds: [
                '6969694'
            ]
        },{
            id: 5,
            createTime: "2025-5-15 12:59",
            consultationStatus: 5,
            form: 1,
            departmentName: "中医内科",
            doctorImg: patient_admission_icon,
            doctorName: "王小强",
            patientName: "嘟嘟",
            patientSex: "男",
            patientAge: "185",
            chiefComplaint: "想撅小懒蛋5",
            sessionId: "69695",
            auditFormularyIds: [
                '6969695'
            ]
        }
    ]
    // 问诊状态数据列表
    const consultationStatus_List = [
        {
            name:"旧版本处方记录",
            desc:"作废",
            background_image: pendingPatientAdmissionAndPayment,
            image_1:due_payment_1,
            image_2:background_2,
            image_3:background_3,
            image_icon:due_payment_icon,
            height:"660rpx",
            underline_color:"#378BFE",
            static_color:"#FF6864",
        },
        {
            name:"待支付",
            desc:"请及时确认订单",
            background_image: pendingPatientAdmissionAndPayment,
            image_1:due_payment_1,
            image_2:background_2,
            image_3:background_3,
            image_icon:due_payment_icon,
            height:"660rpx",
            underline_color:"#378BFE",
            static_color:"#FF6864",
        },
        {
            name:"待接诊",
            desc:"请及时确认订单",
            background_image: pendingPatientAdmissionAndPayment,
            image_1:due_payment_1,
            image_2:background_2,
            image_3:background_3,
            image_icon:patient_admission_icon,
            height:"660rpx",
            underline_color:"#378BFE",
            static_color:"#FFBC47",
        },
        {
            name:"咨询中",
            desc:"请及时确认订单",
            background_image: consultationCompleted,
            image_1:due_payment_1,
            image_2:background_2,
            image_3:background_3,
            image_icon:Inquiring_icon,
            height:"580rpx",
            underline_color:"#378BFE",
            static_color:"#4DA4FF",
        },
        {
            name:"已完成",
            desc:"订单已完成",
            background_image: consultationCompleted,
            image_1:completed_1,
            image_2:background_2,
            image_3:background_3,
            image_icon:completed_icon,
            height:"580rpx",
            underline_color:"#1FC7A6",
            static_color:"#4BE092",
        },
        {
            name:"已取消",
            desc:"订单已取消",
            background_image: preCancel,
            image_1:cancelled_1,
            image_2:background_2,
            image_3:background_3,
            image_icon:cancelled_icon,
            height:"860rpx",
            underline_color:"#FF5C1A",
            static_color:"#999999",
        },
    ]
    // 问诊详情数据
    const consultation_detail = [
        null,
        {
            status:1,
            order_amount:5900,
            order_date:'2025-5-15 12：09',
            order_code:"186986565635606",
            refund_amount:null,
            refund_status:null,
            cancel_reason:'',
            cancel_date:'',
        }, {
            status:2,
            order_amount:5910,
            order_date:'2025-5-15 12：19',
            order_code:"186986565635616",
            refund_amount:null,
            refund_status:null,
            cancel_reason:'',
            cancel_date:'',
        }, {
            status:3,
            order_amount:5920,
            order_date:'2025-5-15 12：29',
            order_code:"186986565635626",
            refund_amount:null,
            refund_status:null,
            cancel_reason:'',
            cancel_date:'',
        }, {
            status:4,
            order_amount:5930,
            order_date:'2025-5-15 12：39',
            order_code:"186986565635636",
            refund_amount:null,
            refund_status:null,
            cancel_reason:'',
            cancel_date:'',
        }, {
            status:5,
            order_amount:5940,
            order_date:'2025-5-15 12：49',
            order_code:"186986565635646",
            refund_amount:4940,
            refund_status:2,
            cancel_reason:'用户取消',
            cancel_date:'2025-1-21 12:09',
        },
    ]
    return {
        Pharmaceutical_information_list,
        consultationStatus_List,
        afterSaleStatic,
        form_list,
        consultation_detail
    }
}