import { JRequest } from "@/services/index";
const enum NavigationApiEnum {
  listNavigationConfig = "/applet/navigationConfig/listNavigationConfig",
}

export function listNavigationConfig() {
  return JRequest.post({
    url: NavigationApiEnum.listNavigationConfig,
  });
}
