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
        "path": "pages/User/setting/index",
        "style": {
            "navigationBarTitleText": "设置",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserVerify]:{
        "path": "pages/User/verify/index",
        "style": {
            "navigationBarTitleText": "身份认证",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserVerifyResult]:{
        "path": "pages/User/verify/result",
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
        "path": "pages/User/address/addAddress",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserBuyerList]:{
        "path": "pages/UserBuyerList/index",
        "style": {
            "navigationBarTitleText": "用药人列表",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.UserBuyerEdit]:{
        "path": "pages/UserBuyerEdit/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
}