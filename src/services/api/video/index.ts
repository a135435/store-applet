import { JRequest } from "@/services/index";

/** 视频Api */
const enum storeVideoApi {
  recommendNoLogin = "/applet/video/page/recommend",
  userActions = "/applet/video/add/userActions",
  favorite = "/applet/video/page/favorite",
  addFollow = "/customerFollower/addFollow",
  follow = "/applet/video/page/follow",
  getVideoDetails = "/applet/video/getVideoDetails",
  forNoLogin = "/applet/video/add/userActions/noLogin",
  recommend = "/applet/video/page/login/recommend",
  userHomeVideo = "/applet/video/page/userHomeVideo",
  isFollow = "/customerFollower/isFollow",
  deleteFollow = "/customerFollower/deleteFollow"

}

/**
 * @description 获取视频详情
 */
export async function getVideoDetails(_params) {
  console.log("getVideoDetails", _params.videoId);
  
  return JRequest.get({
    url: storeVideoApi.getVideoDetails + `?openId=${_params.openId}&videoId=${_params.videoId}`,
    requestConfig: {
      withToken: true,
    },
  })
}

/**
 * @description 获取推荐视频（未登录）
 */
export async function getRecommendVideoNoLogin(_params) {
  const url = storeVideoApi.recommendNoLogin + `?openId=${_params.openId}` + 
              (_params.videoIds ? `&videoIds=${_params.videoIds}` : "");
  
  return JRequest.post({
    url: url,
    requestConfig: {
      withToken: true,
    },
  });
}

/**
 * @description 获取推荐视频（登录）
 */
export async function getRecommendVideo(_params) {
  const url = storeVideoApi.recommend + `?openId=${_params.openId}` + 
              (_params.videoIds ? `&videoIds=${_params.videoIds}` : "");
  
  return JRequest.post({
    url: url,
  });
}

/**
 * @description 获取关注页视频
 */
export async function getFollowVideo(_params) {
  const url = storeVideoApi.follow + `?openId=${_params.openId}` + 
              (_params.videoIds ? `&videoIds=${_params.videoIds}` : "");
  
  return JRequest.post({
    url: url,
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

/**
 * @description 取消关注用户
 */
export async function deleteFollow(id:string) {
  return JRequest.delete({
    url: `${storeVideoApi.deleteFollow}?id=${id}`,
  });
}

/**
 * @description 用户主页视频列表(已发布的视频)
 */
export async function getUserHomeVideo(_params) {
  return JRequest.post({
    url: storeVideoApi.userHomeVideo,
    params: _params,
  });
}
/**
 * @description 关注状态
 */
export async function isFollow(publisherId:string) {
  return JRequest.get({
    url: `${storeVideoApi.isFollow}?publisherId=${publisherId}`,
  });
}