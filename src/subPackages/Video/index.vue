<template>
  <TabbarLayouts
    :themeVars="{
      tabsLineHeight: '80rpx',
      tabsNavBackgroundColor: 'transparent',
      tabTextColor: '#fff',
      tabActiveTextColor: '#fff',
      tabFontSize: '32rpx',
      sliderButtonWidth: '8rpx',
      sliderButtonHeight: '8rpx',
      sliderInactiveBackgroundColor: '#343434',
      sliderDisabledOpacity: '1',
    }"
  >
    <view class="video-play-wrapper">
      <van-tabs
        lazy-render
        :active="activeName"
        @change="onChange"
        @before-change="onBeforeChange"
        :use-before-change="true"
        swipeable
        color="#fff"
        line-width="40rpx"
        :style="{
          '--tabs-top': `${rectInfo.top}px`,
        }"
      >
        <van-tab title="推荐" name="recommend">
          <view class="tab-content">
            <VideoPlay
              v-if="state.recommendVideoList.length"
              ref="recommendVideoPlayRef"
              :videoList="state.recommendVideoList"
              :autoplay="activeName === 'recommend'"
              @shareInfo="updateShareInfo"
              @loadMore="loadMoreRecommendVideo"
              @change="handleChange"
              :isLoadMore="isLoadMore"
            >
              <template #right-toolbar="{ item }">
                <!-- 头像 -->
                <view class="avatar-ctn mb-40rpx">
                  <image
                    :src="item?.customerImg ? item?.customerImg : defaultAvatar"
                    class="avatar"
                    @click.stop="goToMyVideo(item)"
                  />
                  <!-- 关注 -->
                  <view
                    v-if="!item?.isFollowed && info?.id !== item?.publisherId"
                    class="options"
                    :class="{ 'options-active': !item?.isFollowed && follow }"
                    @click.stop="handleAttention(item, state.recommendVideoList)"
                  >
                    <image :src="addLight" class="follow follow-no" />
                    <image :src="okRed" class="follow follow-yes" />
                  </view>
                </view>
                <!-- 点赞 -->
                <view class="toolbar-ctn mb-24rpx">
                  <view
                    class="toolbar-icon"
                    @click.stop="handleLiked(item, state.recommendVideoList)"
                  >
                    <image
                      v-if="!item?.isLiked"
                      :src="love"
                      class="toolbar-image"
                    />
                    <image v-else :src="loved" class="toolbar-image" />
                  </view>
                  <!-- 点赞数量 -->
                  <view class="toolbar-count">
                    {{ item?.likesCount ? formatNumber(item?.likesCount) : `点赞` }}
                  </view>
                </view>
                <!-- 评论 -->
                <view class="toolbar-ctn mb-24rpx" v-if="commentConfigReactive.isButtonLimit">
                  <view
                    class="toolbar-icon"
                    @click.stop="handleComment(item)"
                  >
                    <image :src="comment" class="toolbar-image" />
                  </view>
                  <!-- 评论数量 -->
                  <view class="toolbar-count mt-4rpx">
                    {{ item?.commentsCount ? formatNumber(item?.commentsCount) : `评论` }}
                  </view>
                </view>
                <!-- 收藏 -->
                <view class="toolbar-ctn mb-24rpx">
                  <view
                    class="toolbar-icon"
                    @click.stop="handleStar(item, state.recommendVideoList)"
                  >
                    <image
                      v-if="!item.isFavorite"
                      :src="star"
                      class="toolbar-image"
                    />
                    <image v-else :src="stared" class="toolbar-image" />
                  </view>
                  <!-- 收藏数量 -->
                  <view class="toolbar-count mt-4rpx">
                    {{ item?.favoritesCount ? formatNumber(item?.favoritesCount) : `收藏` }}
                  </view>
                </view>
                <!-- 分享 -->
                <view class="toolbar-ctn mb-24rpx">
                  <view class="toolbar-icon" @click.stop="onShare(item, state.recommendVideoList)">
                    <image :src="share" class="toolbar-image" />
                    <button open-type="share"></button>
                  </view>
                  <!-- 分享数量 -->
                  <view class="toolbar-count mt-4rpx">
                    {{ item?.sharesCount ? formatNumber(item?.sharesCount) : `转发` }}
                  </view>
                </view>
              </template>
              <template #video-footer="{ item }">
                <!-- 商品信息 -->
                <view
                  v-if="item?.productVideoDTO"
                  class="video-product"
                  @click.stop="onProductDetail(item.productVideoDTO)"
                >
                  <view class="video-product-item">
                    <image
                      :src="item?.productVideoDTO?.firstImg"
                      mode="aspectFill"
                      class="video-product-img"
                    />
                    <view class="inventory" v-if="item.productVideoDTO.availStocks <= 0">无库存</view>
                  </view>
                  <view class="video-product-desc">
                    <!-- 商品名 -->
                    <text class="video-product-title">
                      {{ `【${item?.productVideoDTO?.frontName}】${item?.productVideoDTO?.name} ${item?.productVideoDTO?.specName}` }}
                    </text>
                    <!-- 价格 -->
                    <view class="video-product-price">
                      <Price
                        :productSku="{ price: item?.productVideoDTO?.price }"
                      />
                      <!-- 购买 -->
                      <text class="video-buy" @click.stop="goodsBuy(item.productVideoDTO)">购买</text>
                    </view>
                  </view>
                </view>
                <!-- 作者 -->
                <view class="video-author" @click.stop="goToMyVideo(item)">{{ `@${item?.customerName}` }}</view>
                <!-- 视频文案 -->
                <view class="video-desc">{{ item?.description }}</view>
              </template>
            </VideoPlay>
            <!-- 视频为空 -->
            <empty v-else />
            <!-- 视频加载中 -->
            <VideoLoading :loading="isLoading" />
          </view>
        </van-tab>
        <van-tab title="关注" name="follow">
          <view class="tab-content">
            <VideoPlay
              v-if="state.followVideoList.length"
              ref="followVideoPlayRef"
              :videoList="state.followVideoList"
              :autoplay="activeName === 'follow'"
              @shareInfo="updateShareInfo"
              @loadMore="loadMoreFollowVideo"
              @change="handleChange"
              :isLoadMore="isLoadMore"
            >
              <template #right-toolbar="{ item }">
                <!-- 头像 -->
                <view class="avatar-ctn mb-40rpx">
                  <image
                    :src="item?.customerImg ? item?.customerImg : defaultAvatar"
                    class="avatar"
                    @click.stop="goToMyVideo(item)"
                  />
                  <!-- 关注 -->
                  <view
                    v-if="!item?.isFollowed"
                    class="options"
                    :class="{ 'options-active': !item?.isFollowed && follow }"
                    @click.stop="handleAttention(item, state.followVideoList)"
                  >
                    <image :src="addLight" class="follow follow-no" />
                    <image :src="okRed" class="follow follow-yes" />
                  </view>
                </view>
                <!-- 点赞 -->
                <view class="toolbar-ctn mb-24rpx">
                  <view
                    class="toolbar-icon"
                    @click.stop="handleLiked(item, state.followVideoList)"
                  >
                    <image
                      v-if="!item?.isLiked"
                      :src="love"
                      class="toolbar-image"
                    />
                    <image v-else :src="loved" class="toolbar-image" />
                  </view>
                  <!-- 点赞数量 -->
                  <view class="toolbar-count">
                    {{ item?.likesCount ? formatNumber(item?.likesCount) : `点赞` }}
                  </view>
                </view>
                <!-- 评论 -->
                <view class="toolbar-ctn mb-24rpx" v-if="commentConfigReactive.isButtonLimit">
                  <view
                    class="toolbar-icon"
                    @click.stop="handleComment(item)"
                  >
                    <image :src="comment" class="toolbar-image" />
                  </view>
                  <!-- 评论数量 -->
                  <view class="toolbar-count mt-4rpx">
                    {{ item?.commentsCount ? formatNumber(item?.commentsCount) : `评论` }}
                  </view>
                </view>
                <!-- 收藏 -->
                <view class="toolbar-ctn mb-24rpx">
                  <view
                    class="toolbar-icon"
                    @click.stop="handleStar(item, state.followVideoList)" 
                  >
                    <image
                      v-if="!item.isFavorite"
                      :src="star"
                      class="toolbar-image"
                    />
                    <image v-else :src="stared" class="toolbar-image" />
                  </view>
                  <!-- 收藏数量 -->
                  <view class="toolbar-count mt-4rpx">
                    {{ item?.favoritesCount ? formatNumber(item?.favoritesCount) : `收藏` }}
                  </view>
                </view>
                <!-- 分享 -->
                <view class="toolbar-ctn mb-24rpx">
                  <view class="toolbar-icon" @click.stop="onShare(item, state.followVideoList)">
                    <image :src="share" class="toolbar-image" />
                    <button open-type="share"></button>
                  </view>
                  <!-- 分享数量 -->
                  <view class="toolbar-count mt-4rpx">
                    {{ item?.sharesCount ? formatNumber(item?.sharesCount) : `转发` }}
                  </view>
                </view>
              </template>
              <template #video-footer="{ item }">
                <!-- 商品信息 -->
                <view
                  v-if="item?.productVideoDTO"
                  class="video-product"
                  @click.stop="onProductDetail(item.productVideoDTO)"
                >
                  <view class="video-product-item">
                    <image
                      :src="item?.productVideoDTO?.firstImg"
                      mode="aspectFill"
                      class="video-product-img"
                    />
                    <view class="inventory" v-if="item.productVideoDTO.availStocks <= 0">无库存</view>
                  </view>
                  <view class="video-product-desc">
                    <!-- 商品名 -->
                    <text class="video-product-title">
                      {{ `【${item?.productVideoDTO?.frontName}】${item?.productVideoDTO?.name} ${item?.productVideoDTO?.specName}` }}
                    </text>
                    <!-- 价格 -->
                    <view class="video-product-price">
                      <Price
                        :productSku="{ price: item?.productVideoDTO?.price }"
                      />
                      <!-- 购买 -->
                      <text class="video-buy" @click.stop="goodsBuy(item.productVideoDTO)">购买</text>
                    </view>
                  </view>
                </view>
                <!-- 作者 -->
                <view class="video-author" @click.stop="goToMyVideo(item)">{{ `@${item?.customerName}` }}</view>
                <!-- 视频文案 -->
                <view class="video-desc">{{ item?.description }}</view>
              </template>
            </VideoPlay>
            <!-- 视频为空 -->
            <empty v-else type="follow" />
            <!-- 视频加载中 -->
            <VideoLoading :loading="isFollowLoading" />
          </view>
        </van-tab>
        <van-tab title="收藏" name="collection">
          <view class="tab-content">
            <view
              v-if="state.collectionList.length"
              class="collection-wrapper"
              :style="{
                paddingTop: `${rectInfo.bottom + 35}px`,
                height: `calc(100% - ${rectInfo.bottom + 35}px)`,
              }"
            >
              <posters
                :list="state.collectionList"
                @click="handleClickCollectionImg"
                @loadMore="handleCollectionLoadMore"
              />
            </view>
            <empty v-else type="collection" />
            <!-- 视频加载中 -->
            <VideoLoading :loading="isCollectionLoading" />
          </view>
        </van-tab>
        <van-tab title="我的" name="mine">
          <view class="tab-content"></view>
        </van-tab>
        <template #nav-right>
          <view style="width: 200px"></view>
        </template>
      </van-tabs>
    </view>
    <VideoComment v-model:show="commentShow" :video-msg="commentItem" @commentSuccess="handleCommentSuccess" @deleteCommentSuccess="handleDeleteCommentSuccess" />
  </TabbarLayouts>
</template>

<script lang="ts" setup>
import { ref, reactive, watch } from "vue";
import { storeToRefs } from "pinia";
import { onShow, onLoad, onShareAppMessage } from "@dcloudio/uni-app";
import { routesMap } from "@/routes/maps";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { buildSharePath } from "@/utils/sharePath";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import { useRectInfo } from "@/hooks/common";
import { userInfoStore } from "@/stores/modules/user";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { useBoolean } from "@/hooks/common";
import { isArray, isObject , isDef , isEmpty } from "@/utils/isUtils";
import { formatNumber } from "./utils";
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/cache/config";
import { useRoute } from "@/hooks/useRoute";
import { 
  getOpenId, 
  getRecommendVideo, 
  getRecommendVideoNoLogin, 
  updateActions, 
  getFollowVideo, 
  addFollow, 
  getFavoriteVideo, 
  getVideoDetails, 
  updateActionsNoLogin 
} from "@/services/api";
import {querySharingInfo} from "@/services/api/product";
/** 静态资源 */
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import okRed from "@/static/images/video/ok-red.png";
import addLight from "@/static/svg/add-light.svg";
import love from "@/static/svg/love.svg";
import loved from "@/static/svg/loved.svg";
import comment from "@/static/svg/comment.svg";
import star from "@/static/svg/star.svg";
import stared from "@/static/svg/stared.svg";
import share from "@/static/svg/share.svg";
/** 相关组件 */
import TabbarLayouts from "@/layouts/tabbar.vue";
import VideoPlay from "./components/video-play/index.vue";
import empty from "./components/empty.vue";
import posters from "./components/posters.vue";
import VideoLoading from "./components/video-loading.vue";
import VideoComment from "@/components/VideoComment/index.vue"
import Price from "./components/price.vue";
/** 相关hook */
import useCommon from "@/hooks/useCommon";
import { useVideoComment } from "@/components/VideoComment/hook/useVideoComment"
import { useVideoBuy } from "./hooks/useVideoState"
import { useVideoData } from "./hooks/useVideoState"
const { videoDetailsList,followVideoId,state } = useVideoData()
const { routeRef } = useRoute();
const { jumpToUrl } = useCommon()
const { goodsBuy } = useVideoBuy()
// const storage = createCacheStorage(CacheConfig.Video);
/** 用户状态 */
const { token, openId, info } = storeToRefs(userInfoStore());
const userStore = userInfoStore();
const systemStore = useSystemStoreWithoutSetup();
const { getCommentConfigsFn,commentConfigReactive,getUserInfoFn,mineInfoRef,goToMyVideo,resetPropsParamRef } = useVideoComment()
/** tabbar */
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { rectInfo } = useRectInfo();
const recommendVideoPlayRef = ref<InstanceType<typeof VideoPlay> | null>(null);
const followVideoPlayRef = ref<InstanceType<typeof VideoPlay> | null>(null);

// /** 视频数据 */
// const state = reactive({
//   recommendVideoList: [],
//   followVideoList: [],
//   collectionList: [],
// });
const isUserLogin = ref<boolean>(false)
// 阻止对应tab切换
async function onBeforeChange(event) {
  const { name } = event.detail;
  if(name == "mine"){
    // 判断是否登录
    if (!token.value) {
      isUserLogin.value = true
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    if(!mineInfoRef.value.id){
      await getUserInfoFn()
    }else{
      goToMyVideo({
      customerName:mineInfoRef.value.nickname,
      publisherId:mineInfoRef.value.id,
      customerImg:mineInfoRef.value.img})
    }
    event.detail.callback(false)
  }
  event.detail.callback(true)
}

/** tab状态 */
const activeName = ref<"recommend" | "follow" | "collection" | "mine">("recommend");

/** tab切换 */
async function onChange(e) {
  // 设置当前激活的标签名称
  activeName.value = e.detail.name;

  // 重置分享信息
  shareInfo.value = { title: "", imageUrl: "", videoId: null };

  // 暂停所有视频播放
  recommendVideoPlayRef.value?.pause();
  followVideoPlayRef.value?.pause();

  switch (activeName.value) {
    case "recommend":
      // 播放推荐视频
      recommendVideoPlayRef.value?.play();
      break;

    case "follow":
      // 加载关注视频列表并播放
      setFollowLoading(true); // 设置加载状态
      state.followVideoList = []; // 清空关注视频列表
      await getFollowVideoList(); // 请求关注页视频列表
      followVideoPlayRef.value?.play();
      break;

    case "collection":
      // 加载收藏视频列表
      pageVO.current = 1; // 重置分页
      setCollectionLoading(true); // 设置加载状态
      await getCollectionVideoList(); // 请求收藏页视频列表
      break;

    case "mine":
      
      break;

    default:
      // 默认情况：所有视频保持暂停
      break;
  }
}
/** 点击收藏首帧图 */
function handleClickCollectionImg(id: string) {
  // console.log("点击收藏首帧图", id);
  // storage.set(state.collectionList);
  videoDetailsList.collectionVideoList = state.collectionList
  // 跳转到收藏详情页
  navigateTo({
    url: RouteName.CollectionVideoDetail,
    props: { id },
  });
}

/** 分享信息 */
const shareInfo = ref({
  title: "",
  imageUrl: "",
  videoId: null,
});
/** 更新分享信息 */
const updateShareInfo = (info) => {
  // console.log("updateShareInfo", info);
  shareInfo.value = info;
};
/** 设置页面的分享信息 */
onShareAppMessage((res) => {
  return {
    title: shareInfo.value?.title,
    path: buildSharePath(routesMap[RouteName.Video].path, {
      id: shareInfo.value?.videoId,
      sharingInfo: inviteKey.value,
    }),
    imageUrl: shareInfo.value?.imageUrl,
  };
});

/** 加载更多 */
const { bool: isLoadMore, setTrue: setLoadMoreTrue, setFalse: setLoadMoreFalse } = useBoolean();

/** 加载更多推荐 */
async function loadMoreRecommendVideo(data: { remainingVideoIds: string[] }) {
  const videoIds = data.remainingVideoIds.join(",");
  setLoadMoreTrue();
  await getRecommendVideoList({}, videoIds);
  setLoadMoreFalse();
}

/** 加载更多关注 */
async function loadMoreFollowVideo(data: { remainingVideoIds: string[] }) {
  const videoIds = data.remainingVideoIds.join(",");
  setLoadMoreTrue();
  await getFollowVideoList(videoIds);
  setLoadMoreFalse();
}

/** 加载更多收藏 */
async function handleCollectionLoadMore() {
  if (pageVO.current * pageVO.size < pageVO.total) {
    pageVO.current++;
    await getCollectionVideoList();
  }
}

/** 点击关注 */
const { bool: follow, setBool: setBoolFollow } = useBoolean();
async function handleAttention(item, videoList: Array<any>) {
  try {
    // 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }

    // 获取 openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }

    setBoolFollow(true);
    setTimeout(async () => {
      try {
        const { publisherId } = item;

        // 更新所有具有相同 publisherId 的视频项
        videoList.forEach((video) => {
          if (video.publisherId == publisherId) {
            video.isFollowed = true;
          }
        });
        setBoolFollow(false);
  
        // 关注
        await addFollow({
          data: publisherId,
        });
      } catch (error) {
        uni.showToast({
          title: error,
          icon: "none",
          mask: true,
        });
      }
    }, 1000);
  } catch (error) {
    console.log("关注失败", error);

    // 请求失败时还原状态
    videoList.forEach((video) => {
      if (video.publisherId == item?.publisherId) {
        video.isFollowed = false;
      }
    });
    setBoolFollow(false);

    uni.showToast({
      title: error || "关注失败",
      icon: "none",
      mask: true,
    });
  }
}

/** 点赞 */
const { bool: boolLike, setBool: setBoolLike } = useBoolean();
async function handleLiked(item, videoList: Array<any>) {
  let originalIsLiked;
  try {
    // 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }

    // 获取openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }

    if (boolLike.value) return;
    setBoolLike(true);

    const { id, isLiked } = item;
    originalIsLiked = isLiked; // 记录初始的 isLiked 值

    // 先在本地立即更新状态
    videoList.forEach((video) => {
      if (video.id === id) {
        video.isLiked = isLiked === 1 ? 0 : 1;
        video.likesCount = isLiked === 1 ? video.likesCount - 1 : video.likesCount + 1;
      }
    });

    // 发起异步请求
    const res = await updateActions({
      openId: openId.value,
      videoId: id,
      isLiked: isLiked === 1 ? 0 : 1,
    });

    if (!res) {
      // 如果请求失败，还原状态
      videoList.forEach((video) => {
        if (video.id === id) {
          video.isLiked = originalIsLiked;
          video.likesCount = originalIsLiked === 1 ? video.likesCount + 1 : video.likesCount - 1;
        }
      });
    }
    setBoolLike(false);
  } catch (error) {
    console.log("点赞视频失败", error);

    // 请求失败时还原状态
    videoList.forEach((video) => {
      if (video.id === item.id) {
        video.isLiked = originalIsLiked;
        video.likesCount = originalIsLiked === 1 ? video.likesCount + 1 : video.likesCount - 1;
      }
    });
    setBoolLike(false);

    uni.showToast({
      title: error,
      icon: "none",
      mask: true,
    });
  }
}

/** 评论 */
const commentShow = ref<boolean>(false)
const commentItem = ref({
  videoId:'',
  publisherId:'',
  customerName:'',
  customerImg:'',
  description:'',
})

/** 点击评论 */
function handleComment(item) {
  commentItem.value.videoId=item.id,
  commentItem.value.publisherId=item.publisherId,
  commentItem.value.customerName=item.customerName,
  commentItem.value.customerImg=item.customerImg,
  commentItem.value.description=item.description ?? '',
  commentShow.value = true
}

/** 评论成功回调 */
function handleCommentSuccess(id: string) {
  if (activeName.value === "recommend") {
    state.recommendVideoList.forEach((video) => {
      if (video.id === id) {
        video.commentsCount++;
      }
    });
  }
  if (activeName.value === "follow") {
    state.followVideoList.forEach((video) => {
      if (video.id === id) {
        video.commentsCount++;
      }
    });
  }
}

/** 评论删除成功回调 */
function handleDeleteCommentSuccess(id: string) {
  if (activeName.value === "recommend") {
    state.recommendVideoList.forEach((video) => {
      if (video.id === id) {
        video.commentsCount--;
      }
    });
  }
  if (activeName.value === "follow") {
    state.followVideoList.forEach((video) => {
      if (video.id === id) {
        video.commentsCount--;
      }
    });
  }
}

/** 收藏 */
const { bool: boolFavorite, setBool: setBoolFavorite } = useBoolean();
async function handleStar(item, videoList: Array<any>) {
  let originalIsFavorite;
  try {
    // 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    // 获取openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }

    if (boolFavorite.value) return;
    setBoolFavorite(true); // 防止重复点击

    const { id, isFavorite } = item;
    originalIsFavorite = isFavorite;

    // 先在本地立即更新状态
    videoList.forEach((video) => {
      if (video.id === id) {
        video.isFavorite = isFavorite === 1 ? 0 : 1;
        video.favoritesCount = isFavorite === 1 ? video.favoritesCount - 1 : video.favoritesCount + 1;
      }
    });

    // 发起异步请求
    const res = await updateActions({
      openId: openId.value,
      videoId: id,
      isFavorite: isFavorite === 1 ? 0 : 1,
    });

    if (!res) {
      // 如果请求失败，还原状态
      videoList.forEach((video) => {
        if (video.id === id) {
          video.isFavorite = originalIsFavorite;
          video.favoritesCount = originalIsFavorite === 1 ? video.favoritesCount + 1 : video.favoritesCount - 1;
        }
      });
    }
    setBoolFavorite(false);
  } catch (error) {
    console.log("收藏视频失败", error);

    // 请求失败时还原状态
    videoList.forEach((video) => {
      if (video.id === item.id) {
        video.isFavorite = originalIsFavorite;
        video.favoritesCount = originalIsFavorite === 1 ? video.favoritesCount + 1 : video.favoritesCount - 1;
      }
    });
    setBoolFavorite(false);

    uni.showToast({
      title: error,
      icon: "none",
      mask: true,
    });
  }
}

/** 点击分享 */
const { bool: boolShare, setBool: setBoolShare } = useBoolean();
async function onShare(item, videoList: Array<any>) {
  try {
    // 获取openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }

    if (boolShare.value) return;
    setBoolShare(true); // 防止重复点击

    // 本地立即更新分享计数
    videoList.forEach((video) => {
      if (video.id === item?.id) {
        video.sharesCount++; // 先增加分享计数
      }
    });

    // 判断是否登录
    let res = null;
    if (!token.value) {
      // 未登录
      res = await updateActionsNoLogin({
        openId: openId.value,
        videoId: item?.id,
        forward: 1,
      });
    } else {
      // 发起异步请求
      res = await updateActions({
        openId: openId.value,
        videoId: item?.id,
        forward: 1,
      });
    }

    if (!res) {
      // 如果请求失败，还原分享计数
      videoList.forEach((video) => {
        if (video.id === item?.id) {
          video.sharesCount--; // 还原分享计数
        }
      });
    }
    setBoolShare(false);
  } catch (error) {
    console.log("转发失败", error);

    // 请求失败时还原分享计数
    videoList.forEach((video) => {
      if (video.id === item?.id) {
        video.sharesCount--; // 还原分享计数
      }
    });
    setBoolShare(false);

    uni.showToast({
      title: "转发失败",
      icon: "none",
      mask: true,
    });
  }
}

/** 跳转详情 */
function onProductDetail(data){
  const props = {
		id:data.id,
		placeOrder: 0,
		isIntegral: 0
	}
	jumpToUrl('GoodsDetail', props)
}

/** 观看记录 */
async function handleChange({ detail }) {
  // console.log("handleChange", detail);
  try {
    const { id } = detail;
    if (!token.value) {
      await updateActionsNoLogin({
        openId: openId.value,
        videoId: id,
        isView: 1,
      });
    } else {
      await updateActions({
        openId: openId.value,
        videoId: id,
        isView: 1,
      });
    }
  } catch (error) {
    console.log("handleChange error", error);
  }
}

/** 视频是否加载中 */
const { bool: isLoading, setBool: setRecommendLoading } = useBoolean();
/**
 * @description 获取推荐视频列表
 */
async function getRecommendVideoList(addVideoData = {}, videoIds?: string) {
  try {
    // 获取openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }
    let res = null;
    const authStorage = createCacheStorage(CacheConfig.Token);
    const _token = authStorage.get();
    if (!_token) {
      res = await getRecommendVideoNoLogin({
        openId: openId.value,
        videoIds: videoIds ? videoIds : "",
      });
    } else {
      res = await getRecommendVideo({
        openId: openId.value,
        videoIds: videoIds ? videoIds : "",
      });
      // token 过期
      if (!res) {
        getRecommendVideoList(addVideoData, videoIds);
      }
    }
    setRecommendLoading(false);
    if (isArray(res)) {
      // 推入新的推荐视频
      if (Object.keys(addVideoData).length !== 0 && addVideoData.constructor === Object) {
        res.unshift(addVideoData);
      }
      state.recommendVideoList.push(...res);
    }
  } catch (error) {
    uni.showToast({
      title: "获取推荐页视频失败",
      icon: "none",
      mask: true,
    });
    setRecommendLoading(false);
  }
}

/** 关注视频是否加载中 */
const { bool: isFollowLoading, setBool: setFollowLoading } = useBoolean();
/**
 * @description 获取关注页视频列表
 */
async function getFollowVideoList(videoIds?: string) {
  try {
    // 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    // 获取openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }
    const res = await getFollowVideo({
      openId: openId.value,
      videoIds: videoIds ? videoIds : "",
    });
    setFollowLoading(false);
    if (isArray(res)) {
      // 推入新的关注视频
      state.followVideoList.push(...res);
    }
  } catch (error) {
    uni.showToast({
      title: "获取关注页视频失败",
      icon: "none",
      mask: true,
    });
    setFollowLoading(false);
  }
}

/** 收藏页分页 */
const pageVO = reactive<{
  current: number;
  size: number;
  total: number;
}>({
  current: 1,
  size: 30,
  total: 0,
});
/** 收藏页视频是否加载中 */
const { bool: isCollectionLoading, setBool: setCollectionLoading } = useBoolean();
/**
 * @description 获取收藏页视频列表
 */
async function getCollectionVideoList() {
  try {
    // 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    // 获取openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }
    const _params = {
      data: {
        openId: openId.value,
      },
      pageVO: {
        current: pageVO.current,
        size: pageVO.size,
      },
    };
    const { records: res, total} = await getFavoriteVideo(_params);
    setCollectionLoading(false);
    pageVO.total = Number(total);
    // 如果是第一页，直接覆盖 collectionList
    if (pageVO.current === 1  && isArray(res)) {
      state.collectionList = [...res];
    } else if (isArray(res)) {
      state.collectionList.push(...res);
    }
  } catch (error) {
    uni.showToast({
      title: "获取收藏页视频失败",
      icon: "none",
      mask: true,
    });
    setCollectionLoading(false);
  }
}

/**
 * @description 获取视频详情
 */
async function getVideoDetailById(id: string) {
  try {
    // 获取openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }
    const _params = {
      openId: openId.value,
      videoId: id,
    }
    const res = await getVideoDetails(_params);
    return res;
  } catch (error) {
    console.log("获取视频详情失败", error);
  }
}

/** 视频分享Id */
const shareVideoId = ref(null);

/** 页面加载回调 */
onLoad(
  async (options: {
    id: string; // 视频id
    sharingInfo?:string;  // 分销员key
  }) => {
    // 设置导航栏颜色
    wx.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: '#ff0000',
      animation: {
        duration: 400,
        timingFunc: 'easeIn'
      }
    });
    // console.log("页面加载", options);
    if (activeName.value === "recommend") {
    // 是否从分享进入
    let addVideoData = {};
    if (options.id) {
      const data = await getVideoDetailById(options.id);
      if (isObject(data)) {
        addVideoData = { ...data };
      } else {
        addVideoData = {
          isRemove: true,
        };
      }
    }
    if (isDef(options.sharingInfo) && !isEmpty(options.sharingInfo) ) {
      systemStore.setSharingInfoKey(options.sharingInfo);
    }
    setRecommendLoading(true);
    // 获取推荐页视频列表
    await getRecommendVideoList(addVideoData);
    // 获取评论配置
    await getCommentConfigsFn();
  }
  }
);

/** 页面显示 */
onShow(async () => {
  setSelectedTabKey(routesMap[RouteName.Video].path);
  setTabbarDisplay(true);
  // 登录返回跳转主页
  if(!token.value) isUserLogin.value = false
  if(isUserLogin.value){
    isUserLogin.value = false
    if(!mineInfoRef.value.id){
      try {
        uni.showLoading({
          title: "加载中...",
          mask: true,
        });
        await getUserInfoFn()
        uni.hideLoading();
      } catch (error) {
        uni.hideLoading();
      }
    }
    goToMyVideo({
      customerName:mineInfoRef.value.nickname,
      publisherId:mineInfoRef.value.id,
      customerImg:mineInfoRef.value.img})
  }
  getInviteKey();
});
const inviteKey = ref('')
const getInviteKey = ()=>{
  if (!token.value) return
    querySharingInfo().then((res)=>{
        inviteKey.value = res;
    }).catch((err)=>{
        uni.showToast({
            title: `获取分享key失败${err}`,
            icon: 'none'
        })
    })
}

/** 监听 */
watch(routeRef, async (newVal, oldVal) => {
  // console.log("监听路由变化", newVal, oldVal);
  if (oldVal?.url !== null && oldVal?.url == routesMap[RouteName.Login].path) {
    // 判断是否登录
    if (!token.value) {
      activeName.value = "recommend";
    }
    if (state.followVideoList.length === 0 && activeName.value === "follow") {
      await getFollowVideoList();
    }
    if (activeName.value === "collection") {
      setCollectionLoading(true);
      pageVO.current = 1;
      await getCollectionVideoList();
    }
  }
  if (oldVal?.url !== null && oldVal?.url == routesMap[RouteName.VideoMyPage].path) {
    // 重置二级跳转数据
    resetPropsParamRef()
    if(activeName.value === "follow" && followVideoId.value?.length !== 0) {
      // 存在取消关注 刷新列表
      followVideoId.value = []
      setFollowLoading(true); // 设置加载状态
      state.followVideoList = []; // 清空关注视频列表
      await getFollowVideoList();
    }
  }
});
</script>

<style lang="scss" scoped>
@import "@/components/Tabbar/style.scss";

:deep(.van-tab--active) {
  font-size: 44rpx;
}

:deep(.van-sticky) {
  top: var(--tabs-top);
}

:deep(.van-tabs__content) {
  width: 100vw;
  height: 100vh;
  position: absolute;
  top: 0;
  left: 0;
}

:deep(.van-slider) {
  border-radius: 0;
}

.video-play-wrapper {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

.tab-content {
  width: 100%;
  // height: 100vh;
  height: calc(100vh - $tabber-height);
  box-sizing: border-box;
  background-color: #000000;
}
.avatar-ctn {
  position: relative;
  .avatar {
    width: 72rpx;
    height: 72rpx;
    border: 4rpx solid #4da4ff;
    border-radius: 50%;
  }
  .options {
    position: absolute;
    border-radius: 50%;
    margin: auto;
    left: 0;
    right: 0;
    bottom: -10rpx;
    width: 32rpx;
    height: 32rpx;
    display: flex;
    justify-content: center;
    align-items: center;
    transition: all 1s;
    .follow {
      position: absolute;
      width: 32rpx;
      height: 32rpx;
      transition: all 1s;
    }
    .follow-yes {
      width: 26rpx;
      height: 26rpx;
      opacity: 0;
      transform: rotate(-180deg);
    }
  }
  .options-active {
    background-color: #fff;
    .follow-no {
      opacity: 0;
      transform: rotate(180deg);
    }

    .follow-yes {
      opacity: 1;
      transform: rotate(0deg);
    }
  }
}
.toolbar-ctn {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  .toolbar-icon {
    width: 64rpx;
    height: 64rpx;
    position: relative;
    .toolbar-image {
      width: 64rpx;
      height: 64rpx;
    }
    button {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      z-index: 1;
    }
  }
  .toolbar-count {
    font-weight: 500;
    font-size: 20rpx;
    color: #ffffff;
  }
}
.mb-24rpx {
  margin-bottom: 24rpx;
}
.mb-40rpx {
  margin-bottom: 40rpx;
}
.video-product {
  width: 496rpx;
  height: 160rpx;
  box-sizing: border-box;
  padding: 16rpx;
  background: #ffffff;
  border-radius: 16rpx;
  margin-bottom: 16rpx;
  display: flex;
  .video-product-item{
    width: 128rpx;
    height: 128rpx;
    position: relative;
    border-radius: 8rpx;
    .video-product-img {
      width: 100%;
      height: 100%;
      border-radius: 8rpx;
    }
    .inventory{
      position: absolute;
      left: 50%;
      top: 50%;
      margin-top: -50rpx;
      margin-left: -50rpx;
      width: 100rpx;
      height: 100rpx;
      border-radius: 50rpx;
      line-height: 100rpx;
      text-align: center;
      font-size: 22rpx;
      color: #ffffff;
      background: #FF6866;
    }
  }
  .video-product-desc {
    flex: 1;
    margin-left: 8rpx;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    .video-product-title {
      width: 100%;
      font-weight: 400;
      font-size: 24rpx;
      color: #333333;
      word-break: break-all;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .video-product-price {
      display: flex;
      justify-content: space-between;
      align-items: center;
      .video-buy{
        display: inline-block;
        color: #ffffff;
        width: 112rpx;
        height: 48rpx;
        line-height: 48rpx;
        border-radius: 8rpx;
        font-size: 28rpx;
        background: #FF3B2f;
        text-align: center;
      }
    }
  }
}
.video-author {
  font-weight: 500;
  font-size: 32rpx;
  color: #ffffff;
  margin-bottom: 8rpx;
}
.video-desc {
  width: 100%;
  font-weight: 400;
  font-size: 28rpx;
  color: #ffffff;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
