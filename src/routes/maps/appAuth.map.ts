import { RouteName } from "@/routes/enums/routeNameEnum";
import type { RoutesMap } from "@/routes/types";

export const AppAuth: RoutesMap = {
    [RouteName.AppAuth]: {
        "path": "pages/app-auth/index",
        "style": {
            "navigationBarTitleText": "微信授权登录",
            "navigationStyle": "custom"
        }
    },
}
