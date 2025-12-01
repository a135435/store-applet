import { RouteName } from "@/routes/enums/routeNameEnum";
import type {  RoutesMap } from "@/routes/types";

export const Video:RoutesMap = {
    [RouteName.Video]:{
        path: "subPackages/Video/index",
        style: {
            "navigationBarTitleText": '',
            "enablePullDownRefresh": false,
            "navigationStyle": 'custom',
        }
    },
    [RouteName.CollectionVideoDetail]:{
        "path": "subPackages/Video/collection-details/index",
        "style": {
            "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
    [RouteName.VideoMyPage]:{
        "path": "subPackages/Video/videoMyPage/index",
        "style": {
           "navigationBarTitleText": "",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
        
    },
}