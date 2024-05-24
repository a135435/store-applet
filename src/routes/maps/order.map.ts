import { RouteName } from "@/routes/enums/routeNameEnum";
import type {RoutesMap} from "@/routes/types";

export const Order:RoutesMap = {
    [RouteName.Order]:{
        "path": "pages/Order/index",
        "style": {
            "navigationBarTitleText": "我的订单",
            "enablePullDownRefresh": false
        }
    },
    [RouteName.OrderDetail]:{
        "path": "pages/Order/Details/OrderDetails",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.OrderConfirm]:{
        "path": "pages/Order/confirmOrder/index",
        "style": {
            "navigationBarTitleText": "确认订单",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.Pay]:{
        "path": "pages/Pay/index",
        "style": {
            "navigationBarTitleText": "收银台",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.OrderAgent]:{
        "path": "pages/OrderAgent/index",
        "style": {
            "navigationBarTitleText": "代下单",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.OrderSupplementary]:{
        "path": "pages/OrderSupplementary/index",
        "style": {
            "navigationBarTitleText": "补充订单信息",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
    [RouteName.OrderAgentResult]:{
        "path": "pages/OrderAgentResult/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor": "#fff"
        }
    },
}