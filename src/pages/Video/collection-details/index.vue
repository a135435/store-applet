<template>
  <DefaultLayouts 
    :themeVars="{
      sliderButtonWidth: '12rpx',
      sliderButtonHeight: '12rpx',
      sliderInactiveBackgroundColor: '#343434',
    }">
    <!-- 返回 -->
    <view class="nav-bar-wrapper" :style="{ height: `${rectInfo.height}px`, top: `${rectInfo.top}px`, paddingLeft: '34rpx' }">
      <view class="nav-bar" @click="goBack">
				<van-icon name="arrow-left" />
      </view>
    </view>
    <!-- 视频 -->
    <view class="video-wrapper">
      <VideoPlay
        ref="collectionVideoPlayRef"
        type="live"
        :videoList="state.collectionVideoList"
        @shareInfo="updateShareInfo"
      />
    </view>
  </DefaultLayouts>
</template>

<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue";
import { onShow, onLoad, onShareAppMessage } from "@dcloudio/uni-app";
import { useRectInfo } from "@/hooks/common";
import { navigateTo, navigateBack } from "@/routes/utils/navigateUtils";
/** 相关组件 */
import DefaultLayouts from "@/layouts/default.vue";
import VideoPlay from "../components/video-play/index.vue";

const { rectInfo } = useRectInfo();

/** 视频数据 */
const state = reactive({
  collectionVideoList: [
    {
      src: "https://sf1-cdn-tos.huoshanstatic.com/obj/media-fe/xgplayer_doc_video/mp4/xgplayer-demo-360p.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "1uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "2",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
      isRemove: true,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209105011F0zPoYzHry.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "2uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "3",
      title: "亲近大自然",
      isAttention: true,
      isLoved: false,
      isCollect: false,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209104902N3v5Vpxuvb.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "3uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "4",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://media.w3.org/2010/05/sintel/trailer.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "4uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "5",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://www.douyin.com/aweme/v1/play/?video_id=v0200fg10000cqd77sfog65gatpq9nm0",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "6",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "http://www.w3school.com.cn/example/html5/mov_bbb.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "7",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20240925/98740a39fa874bfa4944b9c1a426a30f.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "8",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/e1a07160996fb760a0103f7afabd6331.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "9",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/eed8e0fe38fa73070a8979dba4fda172.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "10",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/2b13d9854eee999e5f17998479634c9c.mp4",
      imgSrc:
        "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: "uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）",
      id: "11",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
  ],
});

/** 返回 */
function goBack() {
  navigateBack();
}

/** 分享信息 */
const shareInfo = ref({
  title: "",
  imageUrl: "",
  videoId: null,
});
/** 更新分享信息 */
const updateShareInfo = (info) => {
  console.log("updateShareInfo", info);
  shareInfo.value = info;
};
/** 设置页面的分享信息 */
onShareAppMessage((e) => {
  let shareobj = {
    title: shareInfo.value?.title,
    path: `pages/Video/index?id=${shareInfo.value?.videoId}`,
    imageUrl: shareInfo.value?.imageUrl,
  };
  return shareobj;
});
</script>

<style lang="scss" scoped>
:deep(.van-slider) {
  border-radius: 0;
}
.nav-bar-wrapper {
  position: fixed;
  left: 0;
  width: 100vw;
  z-index: 999;
  .nav-bar {
    width: 18rpx;
    height: 34rpx;
    color: rgba(255,255,255,0.9);
    font-size: 42rpx;
  }
}
.video-wrapper {
  width: 100vw;
  height: 100vh;
  // height: calc(100vh - env(safe-area-inset-bottom));
  background-color: #000;
}
</style>
