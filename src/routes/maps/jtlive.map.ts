import { RouteName } from "../enums/routeNameEnum"

export const JTLive = {
  [RouteName.JTLiveCheck]: {
    path: "subPackages/JTLive/pages/check/index",
    style: {
      navigationBarTitleText: "加载中",
      enablePullDownRefresh: false,
    },
  },
  [RouteName.JTLive]: {
    path: "subPackages/JTLive/pages/index/index",
    style: {
      navigationStyle: "custom" as const,
      navigationBarTitleText: "直播间",
      enablePullDownRefresh: false,
      backgroundColor: "#000000",
      // 微信小程序独有配置
      // #ifdef MP-WEIXIN
      disableScroll: false,
      // #endif
    },
  },
}
