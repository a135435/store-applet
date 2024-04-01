import { RouteName } from "@/routes/enums/routeNameEnum";

export const Order = {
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
}