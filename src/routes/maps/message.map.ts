import { RouteName } from "@/routes/enums/routeNameEnum";
import type { RoutesMap } from "../types";

export const Message:RoutesMap = {
    [RouteName.Message]:{
        "path": "pages/Message/index",
        "style": {
            "navigationBarTitleText": "消息",
            "enablePullDownRefresh": false,
            "navigationBarBackgroundColor":"#fffffe",
            "backgroundColor": "#0e0d0d",
        }
    },
}