import { RouteName } from "@/routes/enums/routeNameEnum";
import type { RoutesMap } from "@/routes/types";

export const AppPay: RoutesMap = {
    [RouteName.AppPay]: {
        "path": "pages/app-pay/index",
        "style": {
            "navigationBarTitleText": "订单支付",
            "navigationStyle": "custom"
        }
    },
}
