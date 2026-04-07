import { RouteName } from "@/routes/enums/routeNameEnum";
import type { RoutesMap } from "@/routes/types";

export const Live: RoutesMap = {
  [RouteName.Live]: {
    path: "subPackages/Live/index",
    style: {
      navigationBarTitleText: "视频问诊",
      enablePullDownRefresh: false,
      navigationStyle: "custom" as const,
    },
  },
};
