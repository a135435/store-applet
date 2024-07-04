import { RouteName } from "@/routes/enums/routeNameEnum";
import type {RoutesMap} from "@/routes/types";

export const IntegralHome:RoutesMap = {
    [RouteName.IntegralHome]:{
        "path": "pages/IntegralHome/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
}