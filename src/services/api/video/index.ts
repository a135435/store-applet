import { JRequest } from "@/services/index";

/** 视频Api */
const enum storeVideoApi {
  recommend = "/applet/video/page/recommend",
  userActions = "/applet/video/add/userActions",
  favorite = "/applet/video/page/favorite",
  addFollow = "/customerFollower/addFollow",
  follow = "/applet/video/page/follow",
  getVideoDetails = "/applet/video/getVideoDetails",
  forNoLogin = "/applet/video/add/userActions/noLogin",
}

/**
 * @description 获取视频详情
 */
export async function getVideoDetails(_params) {
  return JRequest.get({
    url: storeVideoApi.getVideoDetails + `?openId=${_params.openId}&videoIds=${_params.videoIds}`,
    requestConfig: {
      withToken: true,
    },
  })
}

/**
 * @description 获取推荐视频
 */
export async function getRecommendVideo(_params) {
  return JRequest.post({
    url: storeVideoApi.recommend + `?openId=${_params.openId}&videoIds=${_params.videoIds}`,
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
    url: storeVideoApi.follow + `?openId=${_params.openId}&videoIds=${_params.videoIds}`,
  });
}

/**
 * @description 获取收藏页视频
 */
export async function getFavoriteVideo(_params) {
  return JRequest.post({
    url: storeVideoApi.favorite,
    params: _params,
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
 * @description 视频用户行为
 */
export async function updateActionsNoLogin(_params) {
    return JRequest.post({
      url: storeVideoApi.forNoLogin,
      params: {
        data: _params,
      },
      requestConfig: {
        withToken: true,
      }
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