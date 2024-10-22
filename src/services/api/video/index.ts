import { JRequest } from "@/services/index";

/** 视频Api */
const enum storeVideoApi {
  recommend = "/applet/video/page/recommend",
  userActions = "/applet/video/add/userActions",
  favorite = "/applet/video/page/favorite",
  addFollow = "/customerFollower/addFollow",
  follow = "/applet/video/page/follow",
}

/**
 * @description 获取推荐视频
 */
export async function getRecommendVideo(_params) {
  return JRequest.post({
    url: storeVideoApi.recommend + `?openId=${_params.openId}`,
    requestConfig: {
      withToken: true,
    },
  });
}

/**
 * @description 获取关注页视频
 */
export async function getFollowVideo(_params) {
  return JRequest.post({
    url: storeVideoApi.follow + `?openId=${_params.openId}`,
  });
}

/**
 * @description 获取收藏页视频
 */
export async function getFavoriteVideo(_params) {
  return JRequest.post({
    url: storeVideoApi.favorite + `?openId=${_params.openId}`,
  });
}

/**
 * @description 视频用户行为
 */
export async function updateActions(_params) {
    return JRequest.post({
      url: storeVideoApi.userActions,
      params: {
        data: _params,
      },
    })
}

/**
 * @description 关注用户
 */
export async function addFollow(_params) {
  return JRequest.post({
    url: storeVideoApi.addFollow,
    params: _params,
  });
}