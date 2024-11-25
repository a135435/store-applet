<template>
  <DefaultLayouts>
    <view class="other-account-details">
      <image class="account-bg" :src="accountBG" mode="scaleToFill" />
      <!-- 返回 -->
      <view
        class="nav-bar-wrapper"
        :style="{
          height: `${rectInfo.height}px`,
          top: `${rectInfo.top}px`,
          paddingLeft: '34rpx',
        }"
      >
        <view class="nav-bar" @click="goBack">
          <van-icon name="arrow-left" />
        </view>
      </view>
      <!-- 作者信息 -->
      <view class="account-info" :style="{ paddingTop: `${rectInfo.bottom}px` }">
        <!-- 头像信息 -->
        <image class="avatar" :src="defaultAvatar" mode="scaleToFill" />
        <view class="info-wrapper">
          <view class="name">作者名称</view>
          <view class="follow-btn">
            <image :src="addLight" class="follow-icon" />
            <text>关注</text>
          </view>
        </view>
      </view>
      <!-- 视频作品 -->
       <view class="video-wrapper">
        <!-- 标题 -->
        <view class="title">作品列表</view>
        <view class="accountt-video-wrapper">
          <Posters v-if="myVideoList.length" 
              :list="myVideoList"
              @click="handleVideo"
              @loadMore="handleVideoLoadMore">
          </Posters>
          <empty v-else type="recommend" />
          <!-- 视频加载中 -->
          <VideoLoading :loading="isCollectionLoading" />
        </view>
       </view>
    </view>
  </DefaultLayouts>
</template>
  
<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue";
import { storeToRefs } from "pinia";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { useRectInfo } from "@/hooks/common";
import { navigateTo, navigateBack } from "@/routes/utils/navigateUtils";
import { getUserHomeVideo } from "@/services/api";
import { useBoolean } from "@/hooks/common";
import { isArray, isObject } from "@/utils/isUtils";
/** 静态资源 */
import accountBG from "@/static/images/video/accountBg.png";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import addLight from "@/static/svg/add-light.svg";
/** 相关组件 */
import DefaultLayouts from "@/layouts/default.vue";
import Posters from "../components/posters.vue";
import VideoLoading from "../components/video-loading.vue";
 /** 用户状态 */
import { userInfoStore } from "@/stores/modules/user";
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/cache/config";
const { token, openId, userInfo } = storeToRefs(userInfoStore());
const userStore = userInfoStore(); 
const storage = createCacheStorage(CacheConfig.Video);
const { rectInfo } = useRectInfo();
const myVideoList = ref([])

const pageVO = reactive<{
  current: number;
  size: number;
  total: number;
}>({
  current: 1,
  size: 30,
  total: 0,
});
/** 点击首帧图 */
function handleVideo(id: string) {
  console.log("点击视频", id);
  // 跳转到收藏详情页
  navigateTo({
    url: RouteName.CollectionVideoDetail,
    props: { id },
  });
}
/** 收藏页视频是否加载中 */
const { bool: isCollectionLoading, setBool: setCollectionLoading } = useBoolean();
/**
 * @description 获取收藏页视频列表
 */
async function getUserHomeVideoList() {
  try {
    // 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    const _params = {
      data: {
        customerId: openId.value,
      },
      pageVO: {
        current: pageVO.current,
        size: pageVO.size,
      },
    };
    const { records: res, total} = await getUserHomeVideo(_params);
    setCollectionLoading(false);
    pageVO.total = Number(total);
    // 如果是第一页
    if (pageVO.current === 1  && isArray(res)) {
      myVideoList.value = [...res];
    } else if (isArray(res)) {
      myVideoList.value.push(...res);
    }
    storage.set(myVideoList.value);
  } catch (error) {
    uni.showToast({
      title: "获取主页视频失败",
      icon: "none",
      mask: true,
    });
    setCollectionLoading(false);
  }
}
/** 加载更多收藏 */
async function handleVideoLoadMore() {
  if (pageVO.current * pageVO.size < pageVO.total) {
    pageVO.current++;
    await getUserHomeVideoList();
  }
}
onLoad((e)=>{
  console.log(e);
  
  getUserHomeVideoList()
})
/** 返回 */
function goBack() {
  storage.remove()
  navigateBack();
}
</script>

<style lang="scss" scoped>
.other-account-details {
  width: 100vw;
  height: 100vh;
  position: relative;
  .account-bg {
    width: 100%;
    height: 680rpx;
    position: absolute;
    left: 0;
    top: 0;
    z-index: -1;
  }
  .nav-bar-wrapper {
    position: fixed;
    left: 0;
    width: 100vw;
    z-index: 999;

    .nav-bar {
      width: 18rpx;
      height: 34rpx;
      font-size: 42rpx;
    }
  }
  .account-info {
    width: 100%;
    height: 176rpx;
    padding: 14rpx 32rpx 32rpx 32rpx;
    display: flex;
    .avatar {
      width: 176rpx;
      height: 176rpx;
      border-radius: 50%;
      overflow: hidden;
      margin-right: 32rpx;
    }
    .info-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      .name {
        font-weight: 500;
        font-size: 40rpx;
        color: #333333;
        margin-bottom: 30rpx;
      }
      .follow-btn {
        width: 144rpx;
        height: 56rpx;
        background: #4da4ff;
        border-radius: 16rpx;
        display: flex;
        justify-content: center;
        align-items: center;
        font-weight: 500;
        font-size: 24rpx;
        color: #ffffff;
        .follow-icon {
          width: 32rpx;
          height: 32rpx;
        }
      }
    }
  }
  .video-wrapper {
    width: 100%;
    background-color: #fff;
    border-radius: 16rpx 16rpx 0rpx 0rpx;
    .title {
      width: 100%;
      height: 92rpx;
      font-weight: 500;
      font-size: 28rpx;
      color: #333333;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .accountt-video-wrapper {
      width: 100%;
      height: calc(100vh - 488rpx - env(safe-area-inset-bottom));
      background-color: #fff;
    }
  }
}
</style>
  