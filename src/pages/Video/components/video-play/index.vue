<template>
  <view class="video-wrapper">
    <swiper
      class="video-swiper"
      :circular="isCircular"
      @change="swiperChange"
      :current="state.current"
      :vertical="true"
      duration="800"
    >
      <swiper-item
        v-for="(item, index) in state.displaySwiperList"
        :key="item.id"
      >
        <view
          v-if="!item?.isRemove"
          class="swiper-item"
          :data-id="item.id"
          @click="handleClick"
          @touchstart="handleTouchStart"
          @touchmove="handleTouchMove"
          @touchend="handleTouchEnd"
        >
          <video
            v-if="index === 0 || !state.isFirstLoad"
            :id="`video${index}`"
            :controls="controls"
            :object-fit="item.objectFit"
            :duration="item.duration"
            :show-fullscreen-btn="false"
            :autoplay="false"
            :loop="loop"
            :enable-progress-gesture="false"
            :show-play-btn="false"
            :show-center-play-btn="false"
            @timeupdate="timeupdate"
            @ended="ended"
            @controlstoggle="controlstoggle"
            @play="onPlay"
            @loadedmetadata="loadVideoData($event, item)"
            @error="emits('error')"
            class="video-player"
            :src="item.src"
          ></video>
          <!-- 暂停遮罩 -->
          <VideoPause :show="!isPlaying" />
          <!-- 视频加载中 -->
          <VideoLoading :loading="isLoading" />
          <!-- 右侧toolbar -->
          <view
            class="right-toolbar"
            :class="{
              'swiper-item-active':
                isSlideUpAndDown && item.id == currentTouchId,
              'default-right-toolbar': props.type === 'video',
              'full-screen': props.type === 'live',
            }"
          >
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
                <image
                  v-if="!item.isCollect"
                  :src="star"
                  class="toolbar-image"
                />
                <image v-else :src="stared" class="toolbar-image" />
              </view>
              <!-- 数量 -->
              <view class="toolbar-count mt-4rpx">4962</view>
            </view>
            <!-- 分享 -->
            <view
              class="toolbar-ctn"
              :class="{ 'mb-24rpx': props.type === 'video' }"
            >
              <view class="toolbar-icon" @click.stop="">
                <image :src="share" class="toolbar-image" />
                <button open-type="share"></button>
              </view>
              <!-- 数量 -->
              <view class="toolbar-count mt-4rpx">632</view>
            </view>
          </view>
          <!-- 底侧视频信息与商品链接 -->
          <view
            class="video-footer"
            :class="{
              'swiper-item-active':
                isSlideUpAndDown && item.id == currentTouchId,
              'default-footer': props.type === 'video',
              'full-screen': props.type === 'live',
            }"
          >
            <!-- 商品信息 -->
            <view class="video-product" @click.stop="">
              <image
                src="https://ts1.cn.mm.bing.net/th/id/R-C.9140b64c5a462d4da122d075ce8a03b4?rik=qDXxQAlGSyVLwg&riu=http%3a%2f%2fwww.genyidesign.com%2fuploads%2fallimg%2f220605%2f1-220605221449.jpg&ehk=cjx13rFvRpkIpuZp6Q%2bun%2ftTgW0Qyhy2iiRsdXExJn8%3d&risl=&pid=ImgRaw&r=0"
                mode="aspectFill"
                class="video-product-img"
              />
              <view class="video-product-desc">
                <!-- 商品名 -->
                <text class="video-product-title">{{
                  `【步长制药】999三九感冒灵颗粒感冒灵冲剂感冒药9袋三九感冒灵颗粒感冒灵冲剂感冒药9袋`
                }}</text>
                <!-- 价格 -->
                <view class="video-product-price">
                  <Price :productSku="{ price: 1230 }" />
                  <!-- 购买 -->
                  <van-button
                    type="danger"
                    size="small"
                    custom-style="width: 112rpx;height: 40rpx;background: #ff3b2f;border-radius: 8rpx;"
                    @click.stop="onBuy"
                    >购买</van-button
                  >
                </view>
              </view>
            </view>
            <!-- 作者 -->
            <view class="video-author">@视频一号</view>
            <!-- 视频文案 -->
            <view class="video-desc">{{ item.desc }}</view>
          </view>
        </view>
        <!-- 作品下架 -->
        <view v-else class="swiper-item">
          <empty type="remove" />
        </view>
      </swiper-item>
    </swiper>
    <!-- 自定义视频进度条 -->
    <view
      class="video-slideBox"
      :class="{
        'slideBox-default': props.type === 'video',
        'slideBox-live': props.type === 'live',
      }"
      @click.stop=""
      @touchmove.stop=""
    >
      <van-slider
        :value="state.value"
        bar-height="8rpx"
        active-color="#ffffff"
        @change="onChange"
        @drag="onDrag"
      />
    </view>
  </view>
</template>

<script lang="ts" setup>
import {
  ref,
  getCurrentInstance,
  watch,
  onMounted,
  onUnmounted,
  computed,
} from "vue";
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
import Price from "../price.vue";
import empty from "../empty.vue";

interface IvideoItem {
  src: string; //视频链接
  title: string;
  id: string;
  objectFit?: string; // 视频填充方式 contain：包含，fill：填充，cover：覆盖
  duration?: number; // 视频时长  
}
interface Iprops {
  videoList: Array<IvideoItem>; // 视频列表数组
  loop?: boolean; // 是否循环播放视频
  controls?: boolean; // 是否显示视频控制按钮
  autoplay?: boolean; // 是否自动播放视频
  autoChange?: boolean; // 是否自动滚动播放下一个视频
  loadMoreOffsetCount?: number; // 滚动加载的阈值，播放到剩余多少个视频时触发加载更多
  type: "video" | "live"; // 视频类型
}

/** 状态管理 */
const state = useVideoState();

/** props */
const props = withDefaults(defineProps<Iprops>(), {
  videoList: () => [],
  loop: true,
  controls: false,
  autoplay: true,
  autoChange: false,
  loadMoreOffsetCount: 2,
  type: "video",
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
  (
    e: "shareInfo",
    value: { title: string; imageUrl: string; videoId: string }
  ): void;
}>();

/** 触摸开始时的Y坐标 */
const startY = ref(0);
const currentTouchId = ref(null);
const { bool: isSlideUpAndDown, setBool: setBoolSlideUpAndDown } = useBoolean();

/** 当前视频状态 */
const { bool: isPlaying, setBool: setBoolPlaying } = useBoolean();

/** 视频是否加载中 */
const { bool: isLoading, setBool: setBoolLoading } = useBoolean(true);

/** 轮播图是否采用衔接 */
const isCircular = computed(() => state.originIndex !== 0);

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
function handleComment(id: string) {}

/** 点赞 */
function handleStar(id: string) {
  const video = state.displaySwiperList.find((video) => video.id === id);
  if (video) {
    video.isCollect = !video.isCollect;
  }
}

/** 更新分享 */
function updateShare() {
  console.log("当前State", state);
  const currentVideoInfo = state.displaySwiperList[state.displayIndex];

  if (currentVideoInfo) {
    const title = currentVideoInfo.desc
      ? currentVideoInfo.desc.length > 32
        ? currentVideoInfo.desc.slice(0, 32) + "..."
        : currentVideoInfo.desc
      : "无视频描述";

    emits("shareInfo", {
      title: title,
      imageUrl: currentVideoInfo.imgSrc,
      videoId: currentVideoInfo.id,
    });
  }
}

/** 点击购买 */
function onBuy() {
  console.log("onBuy");
}

/** 手指触摸动作开始 */
const handleTouchStart = (event) => {
  console.log("handleTouchStart", event);
  startY.value = event.touches[0].clientY;
  currentTouchId.value = event.currentTarget.dataset?.id;
};

/** 手指触摸后移动 */
const handleTouchMove = (event) => {
  const currentY = event.touches[0].clientY;
  const distance = currentY - startY.value;

  // 在这里执行滑动过程中的事件
  if (distance > 0) {
    setBoolSlideUpAndDown(true);
  } else {
    setBoolSlideUpAndDown(true);
  }
};

/** 手指触摸动作结束 */
function handleTouchEnd(event) {
  startY.value = 0;
  setBoolSlideUpAndDown(false);
}

/**
 * @description swiper滑动时候
 */
function swiperChange(event) {
  // console.log("swiperChange", event);
  const { current } = event.detail;
  state.isFirstLoad = false;
  const originListLength = state.originList.length; // 源数据长度

  // console.log("state.originIndex", state.originIndex);
  // console.log("current", current);

  // 向后滚动的逻辑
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
 * @description 进度值改变后触发
 */
function onChange(e) {
  console.log("进度值改变后触发", e);
  state.isSliderIng = false;
  const progress = e.detail; // 进度值
  const t = (progress / 100) * state.currentVideoDuration;

  // 当前视频实例
  const currentVideo = state.videoContexts[state.displayIndex];
  currentVideo?.seek(t);
}

/**
 * @description
 */
function onDrag(e) {
  console.log("拖拽中", e);
  state.isSliderIng = true;
}

/**
 * @description 播放进度变化时触发
 */
function timeupdate(e) {
  console.log("播放进度变化时触发", e);
  const currentTime = e.detail.currentTime;
  const duration = e.detail.duration;

  // 更新滑块进度
  if (!state.isPlayend && !state.isSliderIng && duration > 0) {
    state.value = (currentTime / duration) * 100;
  }
  // 设置当前时间
  state.nowPlayTime = currentTime;
  if (state.currentVideoDuration === 0 && duration > 0) {
    state.currentVideoDuration = duration;
  }
}

/**
 * 视频源数据加载时触发
 * @param $event
 * @param item
 */
const loadVideoData = ($event: any, item: IvideoItem) => {
  console.log("视频源数据加载时触发", $event, item);
  // 记录视频时长
  item.duration = $event.detail.duration;
  // 如果存在过不修改
  if (item.objectFit) {
    return;
  }
  // 自动计算设置视频平铺模式,
  if ($event.detail.width < $event.detail.height) {
    // 竖屏全覆盖平铺
    item.objectFit = "cover";
  } else {
    // 横屏，居中
    item.objectFit = "contain";
  }
}

/**
 * @description 当开始/继续播放时触发play事件
 */
const onPlay = (e: Event) => {
  console.log("当开始/继续播放时触发play事件", e);
  state.isPlayend = false; // 重置播放结束状态
  setBoolLoading(false);
  setBoolPlaying(true);

  // 更新当前视频的分享信息，确保分享时是正确的视频
  updateShare();

  emits("play", e);
};

/**
 * @description 视频播放结束后的处理逻辑，自动切换下一个视频
 */
function ended() {
  // 重置进度条为0
  state.value = 0;
  if (!props.loop) {
    // 只有在非loop时才重置
    state.isPlayend = true;
    state.value = 0;
    setBoolPlaying(false);

    if (props.autoChange) {
      if (state.displayIndex < 2) {
        state.current = state.displayIndex + 1;
      } else {
        state.current = 0;
      }
    }
  }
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
  togglePlay();
  emits("click", e);
}

/**
 * @description 视频播放切换
 */
function togglePlay() {
  // 当前视频实例
  const currentVideo = state.videoContexts[state.displayIndex];
  if (isPlaying.value) {
    currentVideo?.pause();
    setBoolPlaying(false);
  } else {
    currentVideo?.play();
    setBoolPlaying(true);
  }
}

/**
 * @description 视频播放
 */
function play() {
  const currentVideo = state.videoContexts[state.displayIndex];
  currentVideo?.play();
  setBoolPlaying(true);
}

/**
 * @description 视频暂停
 */
function pause() {
  const currentVideo = state.videoContexts[state.displayIndex];
  currentVideo?.pause();
  setBoolPlaying(false);
}

/**
 * @description 播放进度改变
 */
const playSeeked = (value: number) => {
  const currentVideo = state.videoContexts[state.displayIndex];
  currentVideo?.seek(value);
};

/** 初始化视频上下文，创建多个视频实例用于控制播放 */
const initVideoContexts = () => {
  state.videoContexts = [
    uni.createVideoContext("video0", getCurrentInstance()),
    uni.createVideoContext("video1", getCurrentInstance()),
    uni.createVideoContext("video2", getCurrentInstance()),
  ];
};

/**
 * @description 初始一个显示的swiper数据
 * @originIndex  从源数据的哪个开始显示默认0，如从其他页面跳转进来，要显示第n个，这个参数就是他的下标
 */
function initSwiperData(originIndex = state.originIndex) {
  const originListLength = state.originList.length; // 源数据长度
  const displayList = [];

  // 设置当前显示的视频以及前后视频的索引，形成循环
  displayList[state.displayIndex] = state.originList[originIndex];
  displayList[state.displayIndex - 1 == -1 ? 2 : state.displayIndex - 1] =
    state.originList[
      originIndex - 1 == -1 ? originListLength - 1 : originIndex - 1
    ];
  displayList[state.displayIndex + 1 == 3 ? 0 : state.displayIndex + 1] =
    state.originList[originIndex + 1 == originListLength ? 0 : originIndex + 1];
  state.displaySwiperList = displayList;

  // 确保oid在源数据长度范围内，防止越界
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
      state.videoContexts[state.displayIndex]?.play();
    }
  }, 300);

  // 触发change事件，通知数据变更
  emits("change", {
    index: originIndex,
    detail: state.originList[originIndex],
  });

  // 当滑动到倒数几个视频时，触发加载更多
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

defineExpose({
  togglePlay,
  playSeeked,
  pause,
  play
});
</script>

<style lang="scss" scoped>
.video-wrapper {
  width: 100%;
  height: 100%;
  position: relative;
  box-sizing: border-box;
  overflow: hidden;
}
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
    transition: opacity 0.2s;
    margin-right: 32rpx;
    box-sizing: border-box;
    // margin-bottom: 64rpx;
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
  .video-footer {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    box-sizing: border-box;
    // margin-bottom: 32rpx;
    margin-left: 24rpx;
    margin-right: 200rpx;
    z-index: 10;
    transition: opacity 0.2s;
    .video-product {
      width: 416rpx;
      height: 144rpx;
      box-sizing: border-box;
      padding: 8rpx;
      background: #ffffff;
      border-radius: 16rpx;
      margin-bottom: 16rpx;
      display: flex;
      .video-product-img {
        width: 128rpx;
        height: 128rpx;
        border-radius: 8rpx;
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
          font-size: 20rpx;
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
.video-slideBox {
  width: 100vw;
  height: 24rpx;
  position: absolute;
  left: 0;
  // padding: 0 8rpx;
  padding-top: 16rpx;
  box-sizing: border-box;
  z-index: 1;
}
.slideBox-default {
  bottom: 2rpx;
}
.slideBox-live {
  bottom: calc(90rpx + env(safe-area-inset-bottom));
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
.swiper-item-active {
  opacity: 0.4;
}
.default-footer {
  margin-bottom: 32rpx;
}
.default-right-toolbar {
  margin-bottom: 64rpx;
}
.full-screen {
  margin-bottom: calc(114rpx + env(safe-area-inset-bottom));
}
</style>
