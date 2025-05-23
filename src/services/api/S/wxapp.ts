import { JRequest } from "@/services/index";
import { sPlatformUrlWithStoreToken } from "@/utils/S/urlUtils";
export const enum WxappApi {
  getDefaultWxapp = "/mall/getDefaultWxapp",
  getBindWxapps = "/mall/getBindWxapps",
  getLiveCourseList = "/mall/getLiveCourseList",
  getLivLink = "/mall/getLivLink",
  generateTokenForMall = "/appletToken/generateTokenForMall",
}

export async function getDefaultWxapp(unionId: string) {
  return JRequest.post({
    url: sPlatformUrlWithStoreToken(`${WxappApi.getDefaultWxapp}`),
    params: {
      data: {
        unionId,
      },
    },
  });
}
export async function getBindWxapps(unionId: string) {
  return JRequest.post({
    url: sPlatformUrlWithStoreToken(`${WxappApi.getBindWxapps}`),
    params: {
      data: {
        unionId,
      },
    },
  });
}

export async function getLiveCourseList(params = {}) {
  return JRequest.post({
    url: sPlatformUrlWithStoreToken(`${WxappApi.getLiveCourseList}`),
    params,
  });
}

export async function getLivLink(params = {}) {
  return JRequest.post({
    url: sPlatformUrlWithStoreToken(`${WxappApi.getLivLink}`),
    params,
  });
}

export async function generateTokenForMall(params = {}) {
  return JRequest.post({
    url: sPlatformUrlWithStoreToken(`${WxappApi.generateTokenForMall}`),
    params,
  });
}
