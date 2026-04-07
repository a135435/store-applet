# 02 - 播放器模块分析

> **目标**: 理解直播/点播播放器的实现方式

---

## 一、播放器概述

### 1.1 双播放器架构

Exam 模块采用**双播放器架构**，根据课程类型自动选择：

| 播放器 | 用途 | 依赖包 |
|--------|------|--------|
| `veplayer-VOD` | 点播/录播/直播回放 | `veplayer-VOD` |
| `veplayer-stream` | 直播 | `veplayer-stream` |

### 1.2 核心组件

| 组件 | 路径 | 功能 |
|------|------|------|
| `JMedia` | `src/components/JMedia/index.vue` | 统一媒体播放器 |
| `StreamPlayer` | `src/views/Exam/components/StreamPlayer/index.vue` | 直播播放器封装 |

---

## 二、JMedia 组件详解

### 2.1 组件职责

```typescript
// 支持的播放类型
type PlayType = 'live' | 'vod' | 'live-playback'

// 核心功能
- 直播播放 (RTM/FLV/HLS)
- 点播播放 (MP4/HLS)
- 直播回放
- 公告展示
- 连麦功能
```

### 2.2 点播播放器配置

```typescript
import VodVePlayer, { Events as VodPlayerEvents, MemoryPlay } from 'veplayer-VOD'

// 点播播放器初始化
const initVodPlayer = () => {
  vePlayerInstanceRef.value = new VodVePlayer({
    id: 'media-player',
    url: mediaSrcRef.value,
    lang: 'zh-cn',
    autoplay: true,
    autoplayMuted: true,

    // 进度条配置
    progress: {
      closeMoveSeek: true,     // 禁止拖动
      isCloseClickSeek: true   // 禁止点击跳转
    },

    // 移动端配置
    mobile: {
      disableGesture: true     // 禁用手势
    },

    // 隐藏的控件
    ignores: [
      'playbackRate',
      'PlaybackRateMobilePlugin',
      'definitionMobilePlugin',
      'poster',
      'sdkToastPlugin',
      'volume',
      'fullscreen',
      'start',
      'replay'
    ],

    // 日志配置
    vodLogOpts: {
      line_app_id: 649699,
      line_user_id: userStore.userInfo.id
    }
  })

  // 绑定事件
  bindVodEvents()
}
```

### 2.3 直播播放器配置

```typescript
import {
  createLivePlayer,
  isMseSupported,
  isSoftDecodeSupported,
  isFLVSupported,
  live,
  register,
  type VePlayerLive,
  isRTMSupportCodec
} from 'veplayer-stream'
import { flv, rtm, hlsjs } from '@volcengine/veplayer-plugin'

// 注册插件
register([flv, rtm, hlsjs])

// 直播播放器初始化
const initStreamPlayer = async () => {
  let url = courseDetailReactive.mediaSrc

  // RTM 优先策略
  if (courseDetailReactive.isUseRTM) {
    const isSupportedCodecH264 = await isRTMSupportCodec('h264')
    if (isSupportedCodecH264) {
      url = url.replace('.flv', '_sdptrans.sdp')  // RTM
    } else {
      url = url.replace('.flv', '.m3u8')          // HLS 降级
    }
  } else {
    url = url.replace('.flv', '.m3u8')            // 默认 HLS
  }

  streamPlayerInstance = await createLivePlayer({
    id: 'media-player',
    url: url,
    lang: 'zh-cn',
    fullscreen: true,
    autoplay: false,
    volume: 1,

    // 日志配置
    logger: {
      appId: '656460',
      userId: userStore.userInfo.id
    },

    // 各协议超时配置
    flv: { loadTimeout: 2500 },
    rtm: { loadTimeout: 2500, enableFallback: false },
    hls: { loadTimeout: 2500 },

    // 错误配置
    error: {
      showErrorImg: false,
      showErrorTip: false,
      showRefresh: false
    }
  })

  bindStreamEvents()
}
```

### 2.4 播放器选择逻辑

```typescript
const initPlayer = async () => {
  const { playType, hasLivePlayback } = courseDetailReactive

  // 判断是否使用点播播放器
  const isVodPlayer =
    playType === CoursePlayType.Record ||    // 录播
    hasLivePlayback === 1                     // 有直播回放

  if (isVodPlayer) {
    await initVodPlayer()
  } else {
    await initStreamPlayer()
  }
}
```

---

## 三、播放状态管理

### 3.1 状态定义

```typescript
// useMedia Hook
interface PlayStatus {
  status: 'play' | 'pause' | 'stop'    // 播放状态
  nowTime: number                       // 当前时间 (秒)
  totalTime: number                     // 总时长 (秒)
  isFullScreen: boolean                 // 是否全屏
  speed: number                         // 播放速度
}

const playStatusReactive = reactive<PlayStatus>({
  status: 'stop',
  nowTime: 0,
  totalTime: 0,
  isFullScreen: false,
  speed: 1
})
```

### 3.2 状态控制方法

```typescript
// 播放
const playMedia = () => {
  if (vePlayerInstanceRef.value) {
    vePlayerInstanceRef.value.play()
  }
  if (streamPlayerInstance) {
    streamPlayerInstance.play()
  }
}

// 暂停
const pauseMedia = () => {
  if (vePlayerInstanceRef.value) {
    vePlayerInstanceRef.value.pause()
  }
  if (streamPlayerInstance) {
    streamPlayerInstance.pause()
  }
}

// 停止
const stopMedia = () => {
  if (vePlayerInstanceRef.value) {
    vePlayerInstanceRef.value.destroy()
    vePlayerInstanceRef.value = null
  }
  if (streamPlayerInstance) {
    streamPlayerInstance.destroy()
    streamPlayerInstance = null
  }
}

// 跳转 (仅点播)
const changeTime = (time: number) => {
  if (vePlayerInstanceRef.value && examRoomConfigReactive.isCanSeek) {
    vePlayerInstanceRef.value.seek(time)
  }
}
```

---

## 四、事件监听

### 4.1 点播播放器事件

```typescript
const bindVodEvents = () => {
  const player = vePlayerInstanceRef.value

  // 时间更新
  player.on(VodPlayerEvents.TIME_UPDATE, (e) => {
    playStatusReactive.nowTime = e.currentTime
    playStatusReactive.totalTime = e.duration

    // 触发进度事件
    emits('playEventChange', MediaEventEnum.timeUpdate, {
      nowTime: e.currentTime,
      totalTime: e.duration
    })
  })

  // 播放中
  player.on(VodPlayerEvents.PLAYING, () => {
    playStatusReactive.status = 'play'
    emits('playEventChange', MediaEventEnum.play)
  })

  // 暂停
  player.on(VodPlayerEvents.PAUSE, () => {
    playStatusReactive.status = 'pause'
    emits('playEventChange', MediaEventEnum.pause)
  })

  // 播放结束
  player.on(VodPlayerEvents.ENDED, () => {
    playStatusReactive.status = 'stop'
    emits('playEventChange', MediaEventEnum.stop)
  })

  // 错误
  player.on(VodPlayerEvents.ERROR, (e) => {
    console.error('VOD Player Error:', e)
    emits('playEventChange', MediaEventEnum.error, e)
  })
}
```

### 4.2 直播播放器事件

```typescript
const bindStreamEvents = () => {
  const player = streamPlayerInstance

  // 直播开始
  player.on(live.Events.PLAY, () => {
    playStatusReactive.status = 'play'
    emits('playEventChange', MediaEventEnum.play)
  })

  // 直播暂停
  player.on(live.Events.PAUSE, () => {
    playStatusReactive.status = 'pause'
    emits('playEventChange', MediaEventEnum.pause)
  })

  // 直播错误
  player.on(live.Events.ERROR, (e) => {
    console.error('Stream Player Error:', e)
    handleStreamError(e)
  })

  // 流状态变化
  player.on(live.Events.STREAM_STATUS, (e) => {
    console.log('Stream Status:', e)
  })
}
```

---

## 五、进度同步机制

### 5.1 进度上报

```typescript
// 定时上报观看进度
const startProgressReport = () => {
  progressTimer = setInterval(() => {
    if (playStatusReactive.status === 'play') {
      postVideoProcess({
        courseId: courseDetailReactive.courseId,
        progress: playStatusReactive.nowTime,
        duration: playStatusReactive.totalTime
      })
    }
  }, examRoomConfigReactive.ongoingTimeSecond * 1000)
}
```

### 5.2 直播轮播进度

```typescript
// useStreamIntervalData.ts
// 直播轮播模式下的进度同步

interface TimeChunk {
  st: string    // 开始时间
  et: string    // 结束时间
}

const getStreamProgress = () => {
  const chunks = getChunks()
  if (!chunks) return 0

  const nowDate = getDateAfterCalibration()
  const intervalSec = courseIntervalSec * 1000

  // 判断是否在轮播间隔中
  if (nowDate.getTime() < chunks.et - intervalSec) {
    const timeDiff = getTimeDiffByCourseStartTime()
    return Math.floor(timeDiff / 1000)
  }

  return 0
}

// 从服务器获取当前播放进度
const syncProgressFromServer = async () => {
  const res = await getChunkTime({
    courseId: courseDetailReactive.courseId
  })
  return res.data
}
```

---

## 六、小程序适配方案

### 6.1 技术选型

| 功能 | H5 实现 | 小程序替代方案 |
|------|---------|---------------|
| 直播播放 | `veplayer-stream` | `live-player` 组件 + 火山小程序 SDK |
| 点播播放 | `veplayer-VOD` | `video` 组件 + 火山点播 SDK |
| RTM 流 | `@volcengine/veplayer-plugin/rtm` | 需评估兼容性 |

### 6.2 直播播放器实现

```vue
<!-- components/LivePlayer/index.vue -->
<template>
  <view class="live-player-container">
    <!-- #ifdef MP-WEIXIN -->
    <live-player
      id="livePlayer"
      :src="streamUrl"
      mode="live"
      :autoplay="autoplay"
      @statechange="onStateChange"
      @error="onError"
    />
    <!-- #endif -->

    <!-- #ifdef H5 -->
    <view id="h5Player" class="h5-player"></view>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const props = defineProps<{
  streamUrl: string
  autoplay?: boolean
}>()

const emits = defineEmits<{
  stateChange: [status: string]
  error: [error: any]
}>()

// #ifdef MP-WEIXIN
const livePlayerContext = ref(null)

onMounted(() => {
  livePlayerContext.value = uni.createLivePlayerContext('livePlayer')
})

const onStateChange = (e) => {
  emits('stateChange', e.detail.code)
}

const onError = (e) => {
  emits('error', e.detail)
}
// #endif
</script>
```

### 6.3 点播播放器实现

```vue
<!-- components/VodPlayer/index.vue -->
<template>
  <view class="vod-player-container">
    <video
      id="vodPlayer"
      :src="videoUrl"
      :autoplay="autoplay"
      :controls="showControls"
      :show-progress="showProgress"
      :enable-progress-gesture="enableSeek"
      @timeupdate="onTimeUpdate"
      @play="onPlay"
      @pause="onPause"
      @ended="onEnded"
      @error="onError"
    />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  videoUrl: string
  autoplay?: boolean
  showControls?: boolean
  showProgress?: boolean
  enableSeek?: boolean
}>()

const emits = defineEmits<{
  timeUpdate: [{ currentTime: number; duration: number }]
  play: []
  pause: []
  ended: []
  error: [error: any]
}>()

const videoContext = ref(null)

onMounted(() => {
  videoContext.value = uni.createVideoContext('vodPlayer')
})

const onTimeUpdate = (e) => {
  emits('timeUpdate', {
    currentTime: e.detail.currentTime,
    duration: e.detail.duration
  })
}

const onPlay = () => emits('play')
const onPause = () => emits('pause')
const onEnded = () => emits('ended')
const onError = (e) => emits('error', e.detail)

// 暴露方法
defineExpose({
  play: () => videoContext.value?.play(),
  pause: () => videoContext.value?.pause(),
  seek: (time: number) => videoContext.value?.seek(time),
  stop: () => videoContext.value?.stop()
})
</script>
```

### 6.4 统一播放器封装

```typescript
// composables/useMediaControl.ts
import { ref, reactive } from 'vue'

export function useMediaControl() {
  const playerRef = ref(null)
  const status = reactive({
    status: 'stop',
    currentTime: 0,
    duration: 0
  })

  const play = () => {
    playerRef.value?.play()
    status.status = 'play'
  }

  const pause = () => {
    playerRef.value?.pause()
    status.status = 'pause'
  }

  const seek = (time: number) => {
    playerRef.value?.seek(time)
  }

  const stop = () => {
    playerRef.value?.stop()
    status.status = 'stop'
  }

  return {
    playerRef,
    status,
    play,
    pause,
    seek,
    stop
  }
}
```

---

## 七、关键代码位置

| 文件 | 功能 |
|------|------|
| `src/components/JMedia/index.vue` | 统一媒体播放器 |
| `src/views/Exam/components/StreamPlayer/index.vue` | 直播播放器封装 |
| `src/hooks/stream/useStreamClient.ts` | RTC 连麦客户端 |
| `src/hooks/stream/streamClientInstance.ts` | RTC 实例 |
| `src/views/Exam/hooks/useStreamIntervalData.ts` | 直播轮播数据 |

---

## 八、注意事项

### 8.1 直播推流地址处理

```typescript
// 多协议支持顺序: RTM > FLV > HLS
const getStreamUrl = (src: string, useRTM: boolean) => {
  if (useRTM) {
    // RTM 低延迟
    return src.replace('.flv', '_sdptrans.sdp')
  }
  // HLS 兼容性最好
  return src.replace('.flv', '.m3u8')
}
```

### 8.2 自动播放限制

```typescript
// 移动端自动播放需要静音
const autoplayConfig = {
  autoplay: true,
  autoplayMuted: true  // 首次静音自动播放
}
```

### 8.3 播放器销毁

```typescript
// 组件卸载时必须销毁播放器
onUnmounted(() => {
  if (vePlayerInstanceRef.value) {
    vePlayerInstanceRef.value.destroy()
    vePlayerInstanceRef.value = null
  }
  if (streamPlayerInstance) {
    streamPlayerInstance.destroy()
    streamPlayerInstance = null
  }
  clearInterval(progressTimer)
})
```
