import { RouteName } from "@/routes/enums/routeNameEnum";
import type {RoutesMap} from "@/routes/types";

export const Prescription:RoutesMap = {
    [RouteName.Prescription]:{
        "path": "pages/Prescription/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.PrescriptionPlaceOrder]:{
        "path": "pages/Prescription/placeOrder",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.PrescriptionForm]:{
        "path": "pages/Prescription/prescription",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.PrescriptionList]:{
        "path": "pages/User/prescription/index",
        "style": {
            "navigationBarTitleText": "我的处方",
            "enablePullDownRefresh": true,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.PrescriptionDetail]:{
        "path": "pages/User/prescription/prescrptionDetail",
        "style": {
            "navigationBarTitleText": "处方详情",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    }
}