<template>
  <TabbarLayouts
    :themeVars="{
      tabsLineHeight: '80rpx',
      tabsNavBackgroundColor: 'transparent',
      tabTextColor: '#fff',
      tabActiveTextColor: '#fff',
      tabFontSize: '32rpx',
    }"
  >
    <view class="video-play-wrapper">
      <van-tabs
        :active="activeName"
        @change="onChange"
        swipeable
        color="#fff"
        line-width="40rpx"
        :style="{
          '--tabs-top': `${rectInfo.top}px`,
          '--tabs-margin-top': `-${rectInfo.statusBarHeight}px`,
        }"
      >
        <van-tab title="推荐" name="recommend">
          <view class="tab-content">
            <VideoPlay :videoList="state.videoList" />
          </view>
        </van-tab>
        <van-tab title="关注" name="follow">
          <view class="tab-content">
            <VideoPlay :videoList="[]" />
          </view>
        </van-tab>
        <van-tab title="收藏" name="collection">
          <view class="tab-content"> 1</view>
        </van-tab>
        <template #nav-right>
          <view style="width: 200px;"></view>
        </template>
      </van-tabs>
    </view>
  </TabbarLayouts>
</template>

<script lang="ts" setup>
import { ref, reactive } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { routesMap } from "@/routes/maps";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import { useRectInfo } from "@/hooks/common";
/** 相关组件 */
import TabbarLayouts from "@/layouts/tabbar.vue";
import VideoPlay from "./components/video-play/index.vue";

/** tabbar */
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { rectInfo } = useRectInfo();

/** 视频数据 */
const state = reactive({
  videoList: [
    {
      src: "https://sf1-cdn-tos.huoshanstatic.com/obj/media-fe/xgplayer_doc_video/mp4/xgplayer-demo-360p.mp4",
      id: "2",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209105011F0zPoYzHry.mp4",
      id: "3",
      title: "亲近大自然",
      isAttention: true,
      isLoved: false,
      isCollect: false,
    },
    {
      src: "https://stream7.iqilu.com/10339/upload_transcode/202002/09/20200209104902N3v5Vpxuvb.mp4",
      id: "4",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://media.w3.org/2010/05/sintel/trailer.mp4",
      id: "5",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://www.douyin.com/aweme/v1/play/?video_id=v0200fg10000cqd77sfog65gatpq9nm0",
      id: "6",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "http://www.w3school.com.cn/example/html5/mov_bbb.mp4",
      id: "7",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20240925/98740a39fa874bfa4944b9c1a426a30f.mp4",
      id: "8",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/e1a07160996fb760a0103f7afabd6331.mp4",
      id: "9",
      title: "亲近大自然",
      isAttention: false,
      isLoved: false,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/eed8e0fe38fa73070a8979dba4fda172.mp4",
      id: "10",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
    {
      src: "https://sg-test-oss.jiuwei.cloud/sgs/video/20241011/2b13d9854eee999e5f17998479634c9c.mp4",
      id: "11",
      title: "亲近大自然",
      isAttention: false,
      isLoved: true,
      isCollect: true,
    },
  ],
});

/** tab状态 */
const activeName = ref<"recommend" | "follow" | "collection">("recommend");

/** tab切换 */
function onChange(e) {
  activeName.value = e.detail.name;
}

/** 页面显示 */
onShow(() => {
  setSelectedTabKey(routesMap[RouteName.Cart].path);
  setTabbarDisplay(true);
});
</script>

<style lang="scss" scoped>
@import '@/components/Tabbar/style.scss';
:deep(.van-tab--active) {
  font-size: 44rpx;
}
:deep(.van-sticky) {
  top: var(--tabs-top);
}
:deep(.van-tabs__content) {
  margin-top: var(--tabs-margin-top);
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