<template>
  <swiper
    class="video-swiper"
    circular
    @change="swiperChange"
    :current="state.current"
    :vertical="true"
    duration="800"
  >
    <swiper-item
      v-for="(item, index) in state.displaySwiperList"
      :key="item.id"
    >
      <view class="swiper-item" @click="handleClick">
        <video
          v-if="index === 0 || !state.isFirstLoad"
          :id="`video${index}`"
          :controls="controls"
          :show-fullscreen-btn="false"
          :autoplay="false"
          :loop="loop"
          :enable-progress-gesture="false"
          :show-play-btn="false"
          :show-center-play-btn="false"
          @ended="ended"
          @controlstoggle="controlstoggle"
          @play="onPlay"
          @error="emits('error')"
          class="video-player"
          :src="item.src"
        ></video>
        <!-- 暂停遮罩 -->
        <VideoPause :show="!isPlaying" />
        <!-- 视频加载中 -->
        <VideoLoading :loading="isLoading" />
        <!-- 右侧toolbar -->
        <view class="right-toolbar">
          <!-- 头像 -->
          <view class="avatar-ctn mb-40rpx">
            <image :src="defaultAvatar" class="avatar" />
            <!-- 关注 -->
            <view
              v-if="!item.isAttention"
              class="options"
              :class="{ 'options-active': !item.isAttention && follow }"
              @click.stop="handleAttention(item.id)"
            >
              <image :src="addLight" class="follow follow-no" />
              <image :src="okRed" class="follow follow-yes" />
            </view>
          </view>
          <!-- 喜欢 -->
          <view class="toolbar-ctn mb-24rpx">
            <view class="toolbar-icon" @click.stop="handleLove(item.id)">
              <image v-if="!item.isLoved" :src="love" class="toolbar-image" />
              <image v-else :src="loved" class="toolbar-image" />
            </view>
            <!-- 数量 -->
            <view class="toolbar-count">1.2万</view>
          </view>
          <!-- 评论 -->
          <view class="toolbar-ctn mb-24rpx">
            <view class="toolbar-icon" @click.stop="handleComment(item.id)">
              <image :src="comment" class="toolbar-image" />
            </view>
            <!-- 数量 -->
            <view class="toolbar-count mt-4rpx">320</view>
          </view>
          <!-- 点赞 -->
          <view class="toolbar-ctn mb-24rpx">
            <view class="toolbar-icon" @click.stop="handleStar(item.id)">
              <image v-if="!item.isCollect" :src="star" class="toolbar-image" />
              <image v-else :src="stared" class="toolbar-image" />
            </view>
            <!-- 数量 -->
            <view class="toolbar-count mt-4rpx">4962</view>
          </view>
          <!-- 分享 -->
          <view class="toolbar-ctn mb-24rpx">
            <view class="toolbar-icon" @click.stop="handleShare(item.id)">
              <image :src="share" class="toolbar-image" />
            </view>
            <!-- 数量 -->
            <view class="toolbar-count mt-4rpx">632</view>
          </view>
        </view>
        <!-- 底侧视频信息与商品链接 -->
         
      </view>
    </swiper-item>
  </swiper>
</template>

<script lang="ts" setup>
import { getCurrentInstance, watch, onMounted, onUnmounted } from "vue";
import { useVideoState } from "../../hooks";
import { useBoolean } from "@/hooks/common";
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
import VideoPause from "../video-pause.vue";
import VideoLoading from "../video-loading.vue";

interface IvideoItem {
  src: string; //视频链接
  title: string;
  id: string;
}
interface Iprops {
  videoList: Array<IvideoItem>;
  loop?: boolean; //是否循环播放一个视频
  controls?: boolean;
  autoplay?: boolean;
  autoChange?: boolean; //是否自动滚动播放
  loadMoreOffsetCount?: number; //滚动加载阈值（即播放到剩余多少个之后触发加载更多
}

/** 状态管理 */
const state = useVideoState();

/** props */
const props = withDefaults(defineProps<Iprops>(), {
  videoList: () => [],
  loop: true,
  controls: true,
  autoplay: true,
  autoChange: true,
  loadMoreOffsetCount: 2,
});

/** emits */
const emits = defineEmits<{
  (e: "play", value: Event): void;
  (e: "error"): void;
  (e: "loadMore"): void;
  (e: "change", value: { index: number; detail: any }): void;
  (e: "controlstoggle", value: any): void;
  (e: "click", value: Event): void;
  (e: "ended"): void;
}>();

/** 当前视频状态 */
const { bool: isPlaying, setBool: setBoolPlaying } = useBoolean();

/** 视频是否加载中 */
const { bool: isLoading, setBool: setBoolLoading } = useBoolean(true);

/** 点击关注 */
const { bool: follow, setBool: setBoolFollow } = useBoolean();
function handleAttention(id: string) {
  setBoolFollow(true);
  setTimeout(() => {
    const video = state.displaySwiperList.find((video) => video.id === id);
    if (video) {
      video.isAttention = true;
      setBoolFollow(false);
    }
  }, 1000);
}

/** 点击爱心 */
function handleLove(id: string) {
  const video = state.displaySwiperList.find((video) => video.id === id);
  if (video) {
    video.isLoved = !video.isLoved;
  }
}

/** 点击评论 */
function handleComment(id: string) {
  
}

/** 点赞 */
function handleStar(id: string) {
  const video = state.displaySwiperList.find((video) => video.id === id);
  if (video) {
    video.isCollect = !video.isCollect;
  }
}

/** 分享 */
function handleShare(id: string) {
}

/**
 * @description 当开始/继续播放时触发play事件
 */
const onPlay = (e: Event) => {
  console.log("onPlay");
  setBoolLoading(false);
  setBoolPlaying(true);
  emits("play", e);
};

/**
 * @description swiper滑动时候
 */
function swiperChange(event) {
  console.log("swiperChange");

  const { current } = event.detail;
  state.isFirstLoad = false;
  const originListLength = state.originList.length; // 源数据长度
  // 向后滚动
  if (state.displayIndex - current == 2 || state.displayIndex - current == -1) {
    state.originIndex =
      state.originIndex + 1 == originListLength ? 0 : state.originIndex + 1;
    state.displayIndex =
      state.displayIndex + 1 == 3 ? 0 : state.displayIndex + 1;
    state.oid = state.originIndex - 1;
    initSwiperData(state.originIndex);
  }
  // 如果两者的差为-2或者1则是向前滑动
  else if (
    state.displayIndex - current == -2 ||
    state.displayIndex - current == 1
  ) {
    state.originIndex =
      state.originIndex - 1 == -1
        ? originListLength - 1
        : state.originIndex - 1;
    state.displayIndex =
      state.displayIndex - 1 == -1 ? 2 : state.displayIndex - 1;
    state.oid = state.originIndex + 1;
    initSwiperData(state.originIndex);
  }
  state.toggleShow = true;
}

/**
 * @description 当播放到末尾时触发 ended 事件
 */
function ended() {
  setBoolPlaying(false);
  emits("ended");
}

/**
 * @description 切换 controls 显示隐藏时触发
 */
function controlstoggle(e: any) {
  state.showControls = e.detail.show;
  emits("controlstoggle", e);
}

/**
 * @description 点击视频时触发
 */
function handleClick(e: Event) {
  state.toggleShow = !state.toggleShow;
  // 当前视频实例
  const currentVideo = state.videoContexts[state.displayIndex];

  if (isPlaying.value) {
    currentVideo.pause();
    setBoolPlaying(false);
  } else {
    currentVideo.play();
    setBoolPlaying(true);
  }
  emits("click", e);
}

const initVideoContexts = () => {
  state.videoContexts = [
    uni.createVideoContext("video0", getCurrentInstance()),
    uni.createVideoContext("video1", getCurrentInstance()),
    uni.createVideoContext("video2", getCurrentInstance()),
  ];
};

/**
 * 初始一个显示的swiper数据
 * @originIndex  从源数据的哪个开始显示默认0，如从其他页面跳转进来，要显示第n个，这个参数就是他的下标
 */
function initSwiperData(originIndex = state.originIndex) {
  const originListLength = state.originList.length; // 源数据长度
  const displayList = [];
  displayList[state.displayIndex] = state.originList[originIndex];
  displayList[state.displayIndex - 1 == -1 ? 2 : state.displayIndex - 1] =
    state.originList[
      originIndex - 1 == -1 ? originListLength - 1 : originIndex - 1
    ];
  displayList[state.displayIndex + 1 == 3 ? 0 : state.displayIndex + 1] =
    state.originList[originIndex + 1 == originListLength ? 0 : originIndex + 1];
  state.displaySwiperList = displayList;

  if (state.oid >= state.originList.length) {
    state.oid = 0;
  }
  if (state.oid < 0) {
    state.oid = state.originList.length - 1;
  }
  // 暂停所有视频
  state.videoContexts.map((item: any) => item?.stop());
  setTimeout(() => {
    // 当前视频
    if (props.autoplay) {
      state.videoContexts[state.displayIndex].play();
    }
  }, 600);
  // 数据改变
  emits("change", {
    index: originIndex,
    detail: state.originList[originIndex],
  });
  // 加载更多
  var pCount = state.originList.length - props.loadMoreOffsetCount;
  if (originIndex == pCount) {
    emits("loadMore");
  }
}

let loadTimer: any = null;

// 在组件挂载时，延迟加载所有视频，优化首屏性能
onMounted(() => {
  loadTimer = setTimeout(() => {
    state.isFirstLoad = false; // 标记不再是首次加载
    clearTimeout(loadTimer);
  }, 3000); // 延迟3秒后加载
});

// 组件卸载时清除定时器
onUnmounted(() => {
  clearTimeout(loadTimer);
});

/** 监听 */
watch(
  () => props.videoList,
  () => {
    if (props.videoList?.length) {
      state.originList = props.videoList;
      if (state.isFirstLoad || !state.videoContexts?.length) {
        initSwiperData();
        initVideoContexts();
      }
    }
  },
  {
    immediate: true,
  }
);
</script>

<style lang="scss" scoped>
.video-swiper {
  width: 100%;
  height: 100%;
}
.swiper-item {
  width: 100%;
  height: 100%;
  position: relative;
  .right-toolbar {
    position: absolute;
    right: 0;
    bottom: 0;
    z-index: 10;
    margin-right: 32rpx;
    margin-bottom: 64rpx;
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
  }
}
.video-player {
  width: 100%;
  height: 100%;
  transition: height 0.3s;
}
.toolbar-ctn {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  .toolbar-icon {
    width: 64rpx;
    height: 64rpx;
    .toolbar-image {
      width: 64rpx;
      height: 64rpx;
    }
  }
  .toolbar-count {
    font-weight: 500;
    font-size: 20rpx;
    color: #FFFFFF;
  }
}
.mb-40rpx {
  margin-bottom: 40rpx;
}
.mb-24rpx {
  margin-bottom: 24rpx;
}
.mt-4rpx {
  margin-top: 4rpx;
}
</style>
