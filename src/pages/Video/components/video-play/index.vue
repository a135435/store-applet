<template>
  <view class="video-wrapper">
    <swiper
      class="video-swiper"
      :circular="props.type === 'video' ? isCircular : true"
      @change="swiperChange"
      :current="state.current"
      :vertical="true"
      duration="300"
    >
      <swiper-item
        v-for="(item, index) in state.displaySwiperList"
        :key="index"
      >
        <view
          v-if="!item?.isRemove"
          :data-id="item.id"
          class="swiper-item"
          :style="{ height: props.isLoadMore ? `calc(100% - 80rpx)` : '100%' }"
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
            :src="item.path"
          ></video>
          <!-- 暂停遮罩 -->
          <VideoPause :show="!isPlaying" />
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
            <slot name="right-toolbar" :item="item"></slot>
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
            <slot name="video-footer" :item="item"></slot>
          </view>
        </view>
        <!-- 作品下架 -->
        <view v-else class="swiper-item">
          <empty type="remove" />
        </view>
        <!-- 加载更多 -->
        <view v-if="props.isLoadMore" class="load-more-wrapper" @touchmove.stop="">
          <view class="footer-more">
            <LoadMoreLoading />
          </view>
        </view>
      </swiper-item>
    </swiper>
    <!-- 自定义视频进度条 -->
    <view
      v-if="!isRemove"
      class="video-slideBox"
      :class="{
        'slideBox-default': props.type === 'video',
        'slideBox-live': props.type === 'live',
      }"
      @click.stop=""
      @touchmove.stop=""
    >
      <van-slider
        disabled
        :value="state.progress"
        bar-height="6rpx"
        active-color="#ffffff"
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
/** 相关组件 */
import VideoPause from "../video-pause.vue";
import empty from "../empty.vue";
import LoadMoreLoading from "../loadMoreLoading.vue";

interface IvideoItem {
  path: string; //视频链接
  description: string; // 视频描述
  customerName: string; // 作者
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
  isLoadMore?: boolean; // 是否加载更多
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
  isLoadMore: false,
});

/** emits */
const emits = defineEmits<{
  (e: "play", value: Event): void;
  (e: "error"): void;
  (e: "loadMore", value: { remainingVideoIds: string[] }): void;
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
const { bool: isPlaying, setBool: setBoolPlaying } = useBoolean(true);

/** 轮播图是否采用衔接 */
const isCircular = computed(() => state.originIndex !== 0);

/** 是否下架 */
const isRemove = computed(() => {
  const currentVideoInfo = state.displaySwiperList[state.displayIndex];
  return currentVideoInfo?.isRemove;
});

/** 更新分享 */
function updateShare() {
  // console.log("当前State", state);
  const currentVideoInfo = state.displaySwiperList[state.displayIndex];

  if (currentVideoInfo) {
    const title = currentVideoInfo.description
      ? currentVideoInfo.description.length > 32
        ? currentVideoInfo.description.slice(0, 32) + "..."
        : currentVideoInfo.description
      : "无视频描述";

    emits("shareInfo", {
      title: title,
      imageUrl: currentVideoInfo.coverImagePath,
      videoId: currentVideoInfo.id,
    });
  }
}

/** 手指触摸动作开始 */
const handleTouchStart = (event) => {
  // console.log("handleTouchStart", event);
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
  state.progress = 0;
  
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
// function onChange(e) {
//   state.isSliderIng = false;
//   const progress = e.detail; // 进度值
//   const t = (progress / 100) * state.currentVideoDuration;

//   // 当前视频实例
//   const currentVideo = state.videoContexts[state.displayIndex];
//   currentVideo?.seek(t);
// }

/**
 * @description 进度值拖拽中触发
 */
// function onDrag(e) {
//   // console.log("拖拽中", e);
//   state.isSliderIng = true;
// }

/**
 * @description 播放进度变化时触发
 */
function timeupdate(e) {
  // console.log("播放进度变化时触发", e);
  const currentTime = e.detail.currentTime;
  const duration = e.detail.duration;

  // 更新滑块进度
  if (!state.isPlayend && !state.isSliderIng && duration > 0) {
    state.progress  = (currentTime / duration) * 100;
  }
  // 设置当前时间
  state.nowPlayTime = currentTime;
  state.currentVideoDuration = duration;
}

/**
 * 视频源数据加载时触发
 * @param $event
 * @param item
 */
const loadVideoData = ($event: any, item: IvideoItem) => {
  // console.log("视频源数据加载时触发", $event, item);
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
  // console.log("当开始/继续播放时触发play事件", e);
  state.isPlayend = false; // 重置播放结束状态
  setBoolPlaying(true);

  // 更新当前视频的分享信息，确保分享时是正确的视频
  updateShare();

  emits("play", e);
};

/**
 * @description 视频播放结束后的处理逻辑，自动切换下一个视频
 */
function ended() {
  // 播放结束
  state.progress  = 100;
  if (!props.loop) {
    // 只有在非loop时才重置
    state.isPlayend = true;
    state.progress  = 0;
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

  // 根据视频列表长度设置显示数量
  if (originListLength === 1) {
    displayList[state.displayIndex] = state.originList[originIndex];
  } else if (originListLength === 2) {
    displayList[state.displayIndex] = state.originList[originIndex];
    displayList[state.displayIndex - 1 == -1 ? 1 : state.displayIndex - 1] =
      state.originList[originIndex - 1 == -1 ? originListLength - 1 : originIndex - 1];
  } else {
    // 正常的三视频循环逻辑
    displayList[state.displayIndex] = state.originList[originIndex];
    displayList[state.displayIndex - 1 == -1 ? 2 : state.displayIndex - 1] =
      state.originList[originIndex - 1 == -1 ? originListLength - 1 : originIndex - 1];
    displayList[state.displayIndex + 1 == 3 ? 0 : state.displayIndex + 1] =
      state.originList[originIndex + 1 == originListLength ? 0 : originIndex + 1];
  }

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
    const remainingVideos = state.originList.slice(originIndex + 1).map(video => video.id);
    emits("loadMore", { remainingVideoIds: remainingVideos });
  }
}

/**
 * @description 切换视频
 */
 function goToVideo(index) {
  setTimeout(() => {
    state.originIndex = index;
    state.displayIndex = 0;
    state.isFirstLoad = false;
    initSwiperData(index);
  }, 500);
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
        if(props.type !== 'live') initSwiperData();
        initVideoContexts();
      }
    }
  },
  {
    immediate: true,
  }
);

defineExpose({
  initSwiperData,
  togglePlay,
  playSeeked,
  pause,
  play,
  goToVideo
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
  // height: 100%;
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
  }
}
.video-player {
  width: 100%;
  height: 100%;
  transition: height 0.3s;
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
  bottom: 0;
}
.slideBox-live {
  bottom: calc(90rpx + env(safe-area-inset-bottom));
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
.load-more-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.01);
  z-index: 999;
  .footer-more {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 80rpx;
  }
}
</style>
