import { JRequest } from "@/services/index";
import { sPlatformUrl } from "@/utils/S/urlUtils";
export const enum WxappApi {
  getDefaultWxapp = "/mall/getDefaultWxapp",
  getBindWxapps = "/mall/getBindWxapps",
  getLiveCourseList = "/mall/getLiveCourseList",
  getLivLink = "/mall/getLivLink",
}

export async function getDefaultWxapp(unionId: string) {
  return JRequest.get({
    url: sPlatformUrl(`${WxappApi.getDefaultWxapp}?unionId=${unionId}`),
  });
}
export async function getBindWxapps(unionId: string) {
  return JRequest.get({
    url: sPlatformUrl(`${WxappApi.getBindWxapps}?unionId=${unionId}`),
  });
}

export async function getLiveCourseList(params = {}) {
  return JRequest.post({
    url: sPlatformUrl(`${WxappApi.getLiveCourseList}`),
    params,
  });
}

export async function getLivLink(params = {}) {
  return JRequest.get({
    url: sPlatformUrl(`${WxappApi.getBindWxapps}`),
    params,
  });
}