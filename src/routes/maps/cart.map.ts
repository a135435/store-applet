import { RouteName } from "@/routes/enums/routeNameEnum";
import type {RoutesMap} from "@/routes/types";

export const Cart:RoutesMap = {
    [RouteName.Cart]:{
        "path": "pages/Cart/index",
        "style": {
            "navigationBarTitleText": '',
            "enablePullDownRefresh": false,
            "navigationStyle": 'custom',
        }
    }
}