import { RouteName } from "@/routes/enums/routeNameEnum";
import type {RoutesMap} from "@/routes/types";

export const Independent:RoutesMap = {
    [RouteName.Login]:{
        "path": "pages/Login/index",
        "style": {
            "navigationBarTitleText": "用户登录",
            "enablePullDownRefresh": false
        }
    },	
}