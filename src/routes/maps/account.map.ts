import { RouteName } from "@/routes/enums/routeNameEnum";
import type { RoutesMap } from "../types";

export const User:RoutesMap = {
    [RouteName.User]:{
        "path": "pages/User/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.UserSettings]:{
        "path": "subPackages/User/setting/index",
        "style": {
            "navigationBarTitleText": "设置",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserVerify]:{
        "path": "subPackages/User/verify/index",
        "style": {
            "navigationBarTitleText": "身份认证",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserVerifyResult]:{
        "path": "subPackages/User/verify/result",
        "style": {
            "navigationBarTitleText": "身份认证",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserAddress]:{
        "path": "subPackages/User/address/index",
        "style": {
            "navigationBarTitleText": "收货地址",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserAddressEdit]:{
        "path": "subPackages/User/address/addAddress",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserBuyerList]:{
        "path": "subPackages/User/UserBuyerList/index",
        "style": {
            "navigationBarTitleText": "用药人列表",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserBuyerEdit]:{
        "path": "subPackages/User/UserBuyerEdit/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.ListOfMedicalConsultations]:{
        "path": "subPackages/User/ListOfMedicalConsultations/index",
        "style": {
            "navigationBarTitleText": "问诊列表",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.MedicalConsultationFormDetail]:{
        "path": "subPackages/User/ListOfMedicalConsultations/components/medicalConsultationsDetail",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.MyDoctorList]:{
        "path": "subPackages/User/MyDoctorList/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.MyAppointment]:{
        "path": "subPackages/User/ListOfMedicalConsultations/components/medicalConsultationsDetail",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.AppointmentForMedicalConsultation]:{
        "path": "subPackages/User/ListOfMedicalConsultations/components/medicalConsultationsDetail",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    }
}