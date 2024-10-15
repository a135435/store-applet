import { RouteName } from "@/routes/enums/routeNameEnum";
import type {RoutesMap} from "@/routes/types";

export const Cart:RoutesMap = {
    [RouteName.Cart]:{
        "path": "pages/Video/index",
        "style": {
            "navigationBarTitleText": '',
            "enablePullDownRefresh": false,
            "navigationStyle": 'custom',
        }
    },
    [RouteName.CollectionVideoDetail]:{
        "path": "pages/Video/collection-details/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
}