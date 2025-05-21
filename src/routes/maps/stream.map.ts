import { RouteName } from "@/routes/enums/routeNameEnum";
import type {RoutesMap} from "@/routes/types";

export const Stream:RoutesMap = {
    [RouteName.Stream]:{
        "path": "pages/Stream/index",
        "style": {
            "navigationBarTitleText": "",
            "navigationStyle": 'custom',
        }
    },
}