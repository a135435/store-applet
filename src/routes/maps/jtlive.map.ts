/*
 * @Date: 2026-04-07 16:29:05
 * @Author: yuancheng
 * @LastEditors: yuancheng
 * @LastEditTime: 2026-05-22 16:31:00
 */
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
      navigationBarTextStyle: "white",
      enablePullDownRefresh: false,
      backgroundColor: "#000000",
      // 微信小程序独有配置
      // #ifdef MP-WEIXIN
      disableScroll: false,
      // #endif
    },
  },
}
