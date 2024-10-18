<template>
  <TabbarLayouts
    :themeVars="{
      tabsLineHeight: '80rpx',
      tabsNavBackgroundColor: 'transparent',
      tabTextColor: '#fff',
      tabActiveTextColor: '#fff',
      tabFontSize: '32rpx',
      sliderButtonWidth: '12rpx',
      sliderButtonHeight: '12rpx',
      sliderInactiveBackgroundColor: '#343434',
    }"
  >
    <view class="video-play-wrapper">
      <van-tabs
        lazy-render
        :active="activeName"
        @change="onChange"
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
              @loadMore="loadMore"
            />
            <!-- 视频为空 -->
            <empty v-else />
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
              @loadMore="loadMore"
            />
            <!-- 视频为空 -->
            <empty v-else type="follow" />
          </view>
        </van-tab>
        <van-tab title="收藏" name="collection">
          <view class="tab-content">
            <view 
              v-if="state.collectionList.length" 
              class="collection-wrapper" 
              :style="{ paddingTop: `${rectInfo.bottom + 35}px`, height: `calc(100% - ${rectInfo.bottom + 35}px)` }"
            >
              <posters :list="state.collectionList" @click="handleClickCollectionImg" />
            </view>
            <empty v-else type="collection" />
          </view>
        </van-tab>
        <template #nav-right>
          <view style="width: 200px"></view>
        </template>
      </van-tabs>
    </view>
  </TabbarLayouts>
</template>

<script lang="ts" setup>
import { ref, reactive } from "vue";
import { storeToRefs } from "pinia";
import { onShow, onLoad, onShareAppMessage } from "@dcloudio/uni-app";
import { routesMap } from "@/routes/maps";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import { useRectInfo } from "@/hooks/common";
import { userInfoStore } from "@/stores/modules/user";
import { navigateTo } from "@/routes/utils/navigateUtils";
/** 相关组件 */
import TabbarLayouts from "@/layouts/tabbar.vue";
import VideoPlay from "./components/video-play/index.vue";
import empty from "./components/empty.vue";
import posters from "./components/posters.vue";

/**
 *
 * @param length `uuid` 长度
 * @param radix `uuid` 基数
 * @returns `uuid`
 */
 const uuid = (length = 16, radix = 62) => {
  // 定义可用的字符集，即 0-9, A-Z, a-z
  const availableChars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.split('')
  // 定义存储随机字符串的数组
  const arr = []
  // 获取加密对象，兼容 IE11
  const cryptoObj = uni.getSystemInfoSync().platform === 'web' ? window.crypto : null
  let i = 0

  // 循环 length 次，生成随机字符，并添加到数组中
  for (i = 0; i < length; i++) {
    // 生成一个随机数
    const randomValues = new Uint32Array(1)

    if (cryptoObj) {
      cryptoObj.getRandomValues(randomValues)
    } else {
      // Fallback for environments without crypto support
      randomValues[0] = Math.floor(Math.random() * 0xffffffff)
    }

    // 根据随机数生成对应的字符，并添加到数组中
    const index = randomValues[0] % radix

    arr.push(availableChars[index])
  }

  // 将数组中的字符连接起来，返回最终的字符串
  return arr.join('')
}

/** 用户状态 */
const { token } = storeToRefs(userInfoStore())
/** tabbar */
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { rectInfo } = useRectInfo();
const recommendVideoPlayRef = ref<InstanceType<typeof VideoPlay> | null>(null);
const followVideoPlayRef = ref<InstanceType<typeof VideoPlay> | null>(null);

/** 视频数据 */
const state = reactive({
  recommendVideoList: [
    {
      src: "https://sf1-cdn-tos.huoshanstatic.com/obj/media-fe/xgplayer_doc_video/mp4/xgplayer-demo-360p.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '1uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "2",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
      isRemove: true,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209105011F0zPoYzHry.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '2uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "3",
      title: "亲近大自然",
      isAttention: true,
      isLoved: false,
      isCollect: false,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209104902N3v5Vpxuvb.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '3uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "4",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://media.w3.org/2010/05/sintel/trailer.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '4uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "5",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://www.douyin.com/aweme/v1/play/?video_id=v0200fg10000cqd77sfog65gatpq9nm0",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: 'uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "6",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "http://www.w3school.com.cn/example/html5/mov_bbb.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: 'uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "7",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20240925/98740a39fa874bfa4944b9c1a426a30f.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: 'uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "8",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/e1a07160996fb760a0103f7afabd6331.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: 'uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "9",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/eed8e0fe38fa73070a8979dba4fda172.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: 'uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "10",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/2b13d9854eee999e5f17998479634c9c.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: 'uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "11",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
  ],
  followVideoList: [
    {
      src: "https://www.douyin.com/aweme/v1/play/?video_id=v0200fg10000cqd77sfog65gatpq9nm0",
      imgSrc: "https://img.shetu66.com/2022/11/20/1668955869611281.jpg",
      desc: '1Vant Weapp 开放了大量的外部样式类供开发者使用，具体的样式类名称可查阅对应组件的“外部样式类”部分',
      id: "2",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209105011F0zPoYzHry.mp4",
      imgSrc: "https://pic.616pic.com/ys_bnew_img/00/46/77/NyFGoAHYVJ.jpg",
      desc: '2uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "3",
      title: "亲近大自然",
      isAttention: true,
      isLoved: false,
      isCollect: false,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209104902N3v5Vpxuvb.mp4",
      imgSrc: "https://www.keaitupian.cn/cjpic/frombd/1/253/4171318188/940402462.jpg",
      desc: '3uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "4",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://media.w3.org/2010/05/sintel/trailer.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '4uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "5",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sf1-cdn-tos.huoshanstatic.com/obj/media-fe/xgplayer_doc_video/mp4/xgplayer-demo-360p.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '5uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "6",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "http://www.w3school.com.cn/example/html5/mov_bbb.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '6uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "7",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20240925/98740a39fa874bfa4944b9c1a426a30f.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '7uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "8",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/e1a07160996fb760a0103f7afabd6331.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '8uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "9",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/eed8e0fe38fa73070a8979dba4fda172.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '9uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "10",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/2b13d9854eee999e5f17998479634c9c.mp4",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg",
      desc: '10uniapp小程序中onShareAppMessage实现带参数的分享及全局分享（根据不同页面返回不同的转发信息）',
      id: "11",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
  ],
  collectionList: [
    {
      id: "1",
      imgSrc: "https://img-baofun.zhhainiao.com/pcwallpaper_ugc_mobile/preview_jpg/9db132806cd6c8d3221ffab0927c1e2e.jpg"
    },
    {
      id: "2",
      imgSrc: "https://bpic.588ku.com/element_pic/22/12/22/4ff6777f7a618b757db8c7e44101e8f8.jpg"
    },
    {
      id: "3",
      imgSrc: "https://c-ssl.duitang.com/uploads/blog/202011/20/20201120203024_8bbe8.jpg"
    },
    {
      id: "4",
      imgSrc: "https://img.shetu66.com/2023/07/20/1689823997739696.png"
    },
    {
      id: "5",
      imgSrc: "https://n.sinaimg.cn/sinakd20117/160/w1024h1536/20220923/eee6-fd097e6b4fb144fe17e8115519200bd0.jpg"
    },
    {
      id: "6",
      imgSrc: "https://n.sinaimg.cn/sinakd20117/160/w1024h1536/20220923/eee6-fd097e6b4fb144fe17e8115519200bd0.jpg"
    },
    {
      id: "7",
      imgSrc: "https://n.sinaimg.cn/sinakd20117/160/w1024h1536/20220923/eee6-fd097e6b4fb144fe17e8115519200bd0.jpg"
    },
    {
      id: "8",
      imgSrc: "https://n.sinaimg.cn/sinakd20117/160/w1024h1536/20220923/eee6-fd097e6b4fb144fe17e8115519200bd0.jpg"
    },
  ],
  pushList: [
    {
      src: "http://vfx.mtime.cn/Video/2021/07/10/mp4/210710122716702150.mp4",
      imgSrc: "https://img.shetu66.com/2022/11/20/1668955869611281.jpg",
      desc: '1大量的外部样式类供开发者使用，具体的样式类名称可查阅对应组件的“外部样式类”部分',
      id: uuid(),
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "http://vfx.mtime.cn/Video/2021/07/10/mp4/210710095541348171.mp4",
      imgSrc: "https://img.shetu66.com/2022/11/20/1668955869611281.jpg",
      desc: '1大量的外部样式类供开发者使用，具体的样式类名称可查阅对应组件的“外部样式类”部分',
      id: uuid(),
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "http://vfx.mtime.cn/Video/2021/07/10/mp4/210710094507540173.mp4",
      imgSrc: "https://img.shetu66.com/2022/11/20/1668955869611281.jpg",
      desc: '1大量的外部样式类供开发者使用，具体的样式类名称可查阅对应组件的“外部样式类”部分',
      id: uuid(),
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
  ]
});

/** tab状态 */
const activeName = ref<"recommend" | "follow" | "collection">("recommend");

/** tab切换 */
function onChange(e) {
  activeName.value = e.detail.name;
  shareInfo.value = { title: '', imageUrl: '', videoId: null };
  if (activeName.value === "recommend") {
    followVideoPlayRef.value?.pauseVideo();
    recommendVideoPlayRef.value?.playVideo();
  } else if (activeName.value === "follow") {
    recommendVideoPlayRef.value?.pauseVideo();
    followVideoPlayRef.value?.playVideo();
  } else if (activeName.value === "collection") {
    recommendVideoPlayRef.value?.pauseVideo();
    followVideoPlayRef.value?.pauseVideo();
  }
}

/** 点击收藏首帧图 */
function handleClickCollectionImg(id: string) {
  console.log("点击收藏首帧图", id);
  // 跳转到收藏详情页
  navigateTo({
    url: RouteName.CollectionVideoDetail,
    props: { id }
  })
}

/** 分享信息 */
const shareInfo = ref({ 
  title: '', 
  imageUrl: '',
  videoId: null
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
	}
	return shareobj;
});

/** 加载更多 */
function loadMore() {
  console.log("loadMore");
  state.followVideoList.push(...state.pushList);
}

/** 页面加载回调 */
onLoad((options: {
  id: string; // 视频id
}) => {
  console.log("options", options);
  // 判断是否为分享进入
  if (options.id) {
    // 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login
      });
      return;
    }
  }
});

/** 页面显示 */
onShow(() => {
  setSelectedTabKey(routesMap[RouteName.Cart].path);
  setTabbarDisplay(true);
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
</style>
