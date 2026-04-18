<!--
 * @Component: BasePlayer
 * @Description: 统一播放器组件（合并 Live 和 Video）
 * @Features:
 *   - 通过 props 控制渲染 live-player 或 video
 *   - 统一错误处理逻辑
 *   - 支持直播和录播两种模式
 * @Date: 2026-02-25
 * @Version: 1.0.0
-->
<template>
  <view class="base-player">
    <!-- iOS 环境下 FLV 格式不支持提示 -->
    <view v-if="showFlvWarning" class="flv-warning-overlay">
      <view class="warning-content">
        <view class="warning-icon">
          ⚠️
        </view>
        <view class="warning-text">
          iOS系统不支持FLV格式播放
        </view>
        <view class="warning-desc">
          请使用其他格式的视频源
        </view>
      </view>
    </view>

    <!-- H5 端 -->
    <!-- #ifdef H5 -->
    <view :id="containerId" ref="videoContainer" class="video-container" />
    <!-- #endif -->

    <!-- APP 端 -->
    <!-- #ifdef APP-PLUS -->
    <view
      :id="videoContainerId"
      class="video-container"
      :change:prop="renderVideo.updateVideo"
      :prop="videoConfig"
    />
    <!-- #endif -->

    <!-- 小程序端 -->
    <!-- #ifdef MP-WEIXIN -->
    <!-- 直播播放器 -->
    <live-player
      v-if="isLiveMode"
      :id="playerId"
      class="internal-live-player"
      :src="playbackSrc"
      :mode="liveMode"
      :autoplay="autoplay"
      :muted="muted"
      :orientation="orientation"
      :object-fit="objectFit"
      :min-bitrate="minBitrate"
      :max-bitrate="maxBitrate"
      :sound-mode="soundMode"
      :enable-auto-mute="enableAutoMute"
      :auto-pause-if-navigate="autoPauseIfNavigate"
      :auto-pause-if-open-native="autoPauseIfOpenNative"
      :picture-in-picture-show="pictureInPictureShow"
      @statechange="handleStateChange"
      @fullscreenchange="handleFullscreenChange"
      @audiovolumenotify="handleAudioVolumeNotify"
      @error="handleError"
    />

    <!-- 录播播放器 -->
    <video
      v-else
      :id="playerId"
      class="internal-video-player"
      :src="playbackSrc"
      :autoplay="autoplay"
      :muted="muted"
      :controls="controls"
      :show-progress="showProgress"
      :loop="loop"
      :show-center-play-btn="showCenterPlayBtn"
      :show-play-btn="showPlayBtn"
      :show-fullscreen-btn="showFullscreenBtn"
      :object-fit="videoObjectFit"
      :poster="poster"
      :enable-progress-gesture="enableProgressGesture"
      :auto-pause-if-navigate="autoPauseIfNavigate"
      :auto-pause-if-open-native="autoPauseIfOpenNative"
      :initial-time="initialTime"
      @play="handlePlay"
      @pause="handlePause"
      @ended="handleEnded"
      @timeupdate="handleTimeUpdate"
      @fullscreenchange="handleFullscreenChange"
      @waiting="handleWaiting"
      @error="handleError"
      @progress="handleProgress"
      @loadedmetadata="handleLoadedMetadata"
      @canplay="handleCanPlay"
    />
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
// ✅ JTLive 独立化改造：使用本地导入
import type { PlayerError } from '@/subPackages/JTLive/core/types/player'
import { PlayerType } from '@/subPackages/JTLive/core/constants/player'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import {
  computed,
  getCurrentInstance,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from 'vue'

interface BasePlayerProps {
  playerId: string
  src: string
  /** 播放器类型 */
  playerType?: PlayerType
  autoplay?: boolean
  muted?: boolean

  // ========== Live 专用 ==========
  mode?: 'RTC' | 'live'
  orientation?: 'vertical' | 'horizontal'
  minBitrate?: number
  maxBitrate?: number
  soundMode?: 'speaker' | 'earpiece'
  enableAutoMute?: boolean
  pictureInPictureShow?: boolean

  // ========== Video 专用 ==========
  controls?: boolean
  /** 进度条展示与 controls 解耦，便于按房间配置分别控制“可见”和“可操作” */
  showProgress?: boolean
  loop?: boolean
  showCenterPlayBtn?: boolean
  showPlayBtn?: boolean
  showFullscreenBtn?: boolean
  poster?: string
  enableProgressGesture?: boolean
  initialTime?: number

  // ========== 通用 ==========
  objectFit?: 'contain' | 'fillCrop' | 'fill'
  autoPauseIfNavigate?: boolean
  autoPauseIfOpenNative?: boolean
  debug?: boolean
  enableLivePlayer?: boolean
}

const props = withDefaults(defineProps<BasePlayerProps>(), {
  playerType: PlayerType.LIVE_PLAYER,
  mode: 'live',
  orientation: 'vertical',
  objectFit: 'contain',
  autoPauseIfNavigate: true,
  autoPauseIfOpenNative: true,
  pictureInPictureShow: false,
  debug: false,
  soundMode: 'speaker',
  enableLivePlayer: true,
  controls: false,
  showProgress: false,
  loop: false,
  showCenterPlayBtn: true,
  showPlayBtn: true,
  showFullscreenBtn: true,
  enableProgressGesture: true,
})

const emit = defineEmits<{
  (e: 'play'): void
  (e: 'pause'): void
  (e: 'ended'): void
  (e: 'error', error: PlayerError): void
  (e: 'statechange', event: any): void
  (e: 'fullscreenchange', event: any): void
  (e: 'audiovolumenotify', event: any): void
  (e: 'timeupdate', event: any): void
  (e: 'waiting', event: any): void
  (e: 'progress', event: any): void
  (e: 'canplay', event: any): void
  (e: 'loadedmetadata', event: any): void
  (e: 'ready'): void
}>()

const { playerBridge } = useLiveRoomPageContext()

// ✅ 直接使用 Provider 中的共享实例
const {
  initialize: initPlayer,
  play,
  pause,
  stop,
  seek,
  destroy,
  isReady,
  isPlaying,
} = playerBridge

// ✅ 监听 src 变化，小程序环境下 key 变化可能不会触发组件重建
// 当 src 变化时，重新初始化播放器并手动触发播放
watch(
  () => props.src,
  (newSrc, oldSrc) => {
    if (newSrc && newSrc !== oldSrc) {
      console.log('[BasePlayer] src 变化:', {
        oldSrc: oldSrc?.substring(0, 50),
        newSrc: newSrc?.substring(0, 50),
        autoplay: props.autoplay,
      })

      // ✅ 参考 RoomPlayer: 地址变化时手动调用 play 恢复播放
      // 即使设置了 autoplay，小程序端可能需要手动触发
      nextTick(async () => {
        // 等待组件初始化
        await new Promise(resolve => setTimeout(resolve, 200))

        if (props.autoplay) {
          console.log('[BasePlayer] src 变化后手动触发播放')
          try {
            await play()
            console.log('[BasePlayer] src 变化后播放成功')
            emit('ready')
          } catch (e) {
            console.error('[BasePlayer] src 变化后播放失败:', e)
          }
        }
      })
    }
  },
)

// ========== 计算属性 ==========

function normalizePlaybackSrc(src: string) {
  if (!src)
    return src

  return src.replace(/\.flv(?=([?#]|$))/i, '.m3u8')
}

function isM3u8PlaybackSrc(src: string) {
  return /\.m3u8(?=([?#]|$))/i.test(src)
}

/**
 * 检测是否为 MP4 格式视频源
 * @description live-player 不支持 MP4 格式，需要使用 video 组件
 */
function isMp4PlaybackSrc(src: string) {
  return /\.mp4(?=([?#]|$))/i.test(src)
}

const playbackSrc = computed(() => normalizePlaybackSrc(props.src))

const resolvedPlayerType = computed(() => {
  // M3U8 格式使用 video 组件
  if (isM3u8PlaybackSrc(playbackSrc.value))
    return PlayerType.VIDEO

  // MP4 格式使用 video 组件（live-player 不支持 MP4）
  if (isMp4PlaybackSrc(playbackSrc.value)) {
    console.log('[BasePlayer] 检测到 MP4 格式，自动切换到 video 组件')
    return PlayerType.VIDEO
  }

  return props.playerType
})

/**
 * 是否为直播模式
 */
const isLiveMode = computed(
  () => resolvedPlayerType.value === PlayerType.LIVE_PLAYER,
)

/**
 * 视频播放器 objectFit 转换
 */
const videoObjectFit = computed(() => {
  const map: Record<string, 'contain' | 'fill' | 'cover'> = {
    contain: 'contain',
    fill: 'fill',
    fillCrop: 'cover',
  }
  return map[props.objectFit] || 'contain'
})

/**
 * 直播模式（用于 live-player 的 mode 属性）
 *
 * @description
 * ✅ 修复: 动态判断播放模式，根据 URL 格式选择合适的模式
 * - M3U8 格式应该使用 video 组件，不应该使用 live-player
 * - FLV 格式才使用 live-player
 */
const liveMode = computed(() => {
  // 如果是 M3U8 格式，强制使用 video 模式（实际上会切换到 video 组件）
  if (isM3u8PlaybackSrc(playbackSrc.value)) {
    console.warn(
      '[BasePlayer] 检测到 M3U8 格式，应使用 video 组件而非 live-player',
    )
    return 'live' // 返回值不重要，因为会通过 playerType 切换到 video
  }
  // RTC 模式或默认直播模式
  return props.mode === 'RTC' ? 'RTC' : 'live'
})

// ==================== APP & H5 通用逻辑 ====================
const showFlvWarning = ref(false)

// #ifdef APP-PLUS
const renderVideo = {
  updateVideo: 'updateVideo',
}
// #endif

// ✅ 组件卸载标志位
// 用于在异步操作中检查组件是否已销毁，避免已销毁的组件继续执行导致错误
let isComponentUnmounted = false

// #ifdef H5 || APP-PLUS
// 视频格式检测枚举
const VideoFormat = {
  M3U8: 'm3u8',
  FLV: 'flv',
  RTMP: 'rtmp',
  MP4: 'mp4',
  WEBM: 'webm',
  OGG: 'ogg',
  UNKNOWN: 'unknown',
}
// #endif

// ==================== APP 端逻辑 ====================
// #ifdef APP-PLUS
const videoContainerId
  = props.playerId
    || `video-container-${Math.random().toString(36).substr(2, 9)}`
const command = ref({ type: '', timestamp: 0, value: null as any })

const videoConfig = computed(() => ({
  url: playbackSrc.value,
  isLive: isLiveMode.value,
  muted: props.muted,
  autoplay: props.autoplay,
  loop: props.loop,
  controls: props.controls,
  poster: props.poster,
  objectFit: videoObjectFit.value,
  containerId: videoContainerId,
  timestamp: Date.now(),
  command: command.value,
}))
// #endif

// ==================== H5 端逻辑 ====================
// #ifdef H5
const videoContainer = ref<HTMLElement | null>(null)
const containerId = ref(
  props.playerId
    ? `${props.playerId}-container`
    : `video-container-${Math.random().toString(36).substr(2, 9)}`,
)
// ✅ 修复：改为组件实例变量，避免多实例共享问题
const videoElement = ref<HTMLVideoElement | null>(null)
const hlsInstance = ref<any>(null)
const flvPlayer = ref<any>(null)

watch(
  () => playbackSrc.value,
  (newVal) => {
    if (newVal)
      loadVideo(newVal)
  },
)

watch(
  () => props.muted,
  (newVal) => {
    if (videoElement.value)
      videoElement.value.muted = newVal
  },
)

function detectVideoFormat(url: string) {
  if (!url)
    return VideoFormat.UNKNOWN
  const lowerUrl = url.toLowerCase()
  if (lowerUrl.includes('.m3u8') || lowerUrl.includes('m3u8'))
    return VideoFormat.M3U8
  if (lowerUrl.includes('.flv') || lowerUrl.includes('flv'))
    return VideoFormat.FLV
  if (lowerUrl.startsWith('rtmp://') || lowerUrl.includes('rtmp'))
    return VideoFormat.RTMP
  if (lowerUrl.includes('.mp4'))
    return VideoFormat.MP4
  if (lowerUrl.includes('.webm'))
    return VideoFormat.WEBM
  if (lowerUrl.includes('.ogg'))
    return VideoFormat.OGG
  return VideoFormat.UNKNOWN
}

function getContainer() {
  if (videoContainer.value) {
    return (videoContainer.value as any).$el || videoContainer.value
  }
  return document.getElementById(containerId.value)
}

function createVideoElement() {
  if (videoElement.value)
    destroyVideo()

  const container = getContainer()

  if (!container) {
    console.error('[BasePlayer] H5端: 无法获取容器DOM元素', {
      ref: videoContainer.value,
      id: containerId.value,
    })
    handleError({
      code: 'UNKNOWN',
      message: '无法获取视频容器',
      playerType: isLiveMode.value ? 'live-player' : 'video',
    })
    return null
  }

  try {
    const video = document.createElement('video')
    // ✅ 修复：将 video 元素的 ID 设置为 playerId，以便 uni.createVideoContext 可以找到它
    if (props.playerId) {
      video.id = props.playerId
    }
    video.className = 'video-player'
    video.muted = props.muted
    video.autoplay = props.autoplay
    video.loop = props.loop
    video.controls = props.controls
    video.playsInline = true
    if (props.poster)
      video.poster = props.poster

    video.setAttribute('webkit-playsinline', 'true')
    video.setAttribute('x5-playsinline', 'true')
    video.style.width = '100%'
    video.style.height = '100%'
    video.style.objectFit = videoObjectFit.value
    video.style.backgroundColor = '#000'

    // ✅ 使用 try-catch 包装事件监听器添加，防止事件处理函数抛出错误
    const safeAddEventListener = (event: string, handler: any) => {
      try {
        video.addEventListener(event, handler)
      }
      catch (err) {
        console.error(`[BasePlayer] 添加 ${event} 事件监听器失败:`, err)
      }
    }

    safeAddEventListener('play', handlePlay)
    safeAddEventListener('pause', handlePause)
    safeAddEventListener('error', e => handleError(e)) // 适配 error 事件
    safeAddEventListener('ended', handleEnded)
    safeAddEventListener('timeupdate', handleTimeUpdate)
    safeAddEventListener('loadedmetadata', handleLoadedMetadata)
    safeAddEventListener('waiting', handleWaiting)
    safeAddEventListener('canplay', handleCanPlay)

    container.appendChild(video)

    return video
  }
  catch (error) {
    console.error('[BasePlayer] 创建 video 元素失败:', error)
    handleError({
      code: 'UNKNOWN',
      message: error instanceof Error ? error.message : '创建视频元素失败',
      playerType: isLiveMode.value ? 'live-player' : 'video',
    })
    return null
  }
}

async function loadVideo(url: string) {
  if (!url)
    return

  // ✅ 如果组件已卸载，立即停止
  if (isComponentUnmounted) {
    console.log('[BasePlayer] 组件已卸载，停止加载视频')
    return
  }

  await nextTick()

  // 确保DOM已更新，防止容器获取失败
  // 增加重试机制：最多重试 10 次，每次间隔 50ms
  let retries = 10
  while (!getContainer() && retries > 0) {
    await new Promise(resolve => setTimeout(resolve, 50))
    retries--
  }

  // 如果组件已卸载，停止加载
  if (!instance || instance.isUnmounted || isComponentUnmounted)
    return

  // ✅ 注意：H5 端 iOS 支持 FLV（通过 flv.js），无需限制
  const format = detectVideoFormat(url)
  showFlvWarning.value = false

  if (!videoElement.value) {
    videoElement.value = createVideoElement()
  }

  if (!videoElement.value)
    return

  switch (format) {
    case VideoFormat.M3U8:
      loadHlsVideo(url)
      break
    case VideoFormat.FLV:
      loadFlvVideo(url)
      break
    default:
      loadNormalVideo(url)
      break
  }
}

function loadHlsVideo(url: string) {
  // ✅ 在函数开始就检查组件是否已卸载
  if (isComponentUnmounted) {
    console.log('[BasePlayer] HLS: 组件已卸载，停止加载')
    return
  }

  if (!videoElement.value) {
    console.error('[BasePlayer] HLS: videoElement 不存在，无法加载')
    handleError({
      code: 'UNKNOWN',
      message: '视频元素未初始化',
      playerType: 'video',
    })
    return
  }

  if (videoElement.value.canPlayType('application/vnd.apple.mpegurl')) {
    videoElement.value.src = url
    if (props.autoplay && !isComponentUnmounted) {
      videoElement.value.play().catch((err) => {
        // 忽略 AbortError
        if (err.name !== 'AbortError') {
          console.error('[BasePlayer] H5播放失败:', err)
        }
      })
    }
  }
  else if ((window as any).Hls && (window as any).Hls.isSupported()) {
    if (hlsInstance.value)
      hlsInstance.value.destroy()

    try {
      hlsInstance.value = new (window as any).Hls({
        enableWorker: true,
        lowLatencyMode: true,
        // ✅ 添加缓冲区控制（参考 aoen-video-player.vue）
        backBufferLength: 90, // 保留90秒回退
        maxBufferLength: 30, // 最大30秒缓冲
        maxMaxBufferLength: 60, // 最大60秒缓冲
      })

      hlsInstance.value.loadSource(url)
      hlsInstance.value.attachMedia(videoElement.value)
      hlsInstance.value.on((window as any).Hls.Events.MANIFEST_PARSED, () => {
        if (props.autoplay && videoElement.value && !isComponentUnmounted) {
          videoElement.value
            ?.play()
            .catch(err => console.error('[BasePlayer] H5播放失败:', err))
        }
      })
      hlsInstance.value.on(
        (window as any).Hls.Events.ERROR,
        (event: any, data: any) => {
          // ✅ 如果组件已卸载，不处理错误
          if (isComponentUnmounted) {
            return
          }

          // ✅ 构造完整的错误信息，让上层 ErrorHandler 分类
          const errorPayload = {
            code: data.type || 'UNKNOWN',
            message: `HLS error, type: ${data.type}, details: ${data.details}`,
            errMsg: `HLS error, type: ${data.type}, details: ${data.details}, response: ${data.response ? JSON.stringify(data.response) : 'none'}`,
            fatal: data.fatal,
            type: data.type,
            playerType: 'video' as const,
            src: playbackSrc.value,
          }

          // ✅ 无论 fatal 还是 non-fatal，都向上传递（bufferStalledError 等会被 ErrorHandler.IGNORE）
          emit('error', errorPayload)

          // ✅ fatal 错误仍然尝试恢复
          if (data.fatal) {
            console.error('[BasePlayer] HLS 致命错误:', data.type, data.details)
            switch (data.type) {
              case (window as any).Hls.ErrorTypes.NETWORK_ERROR:
                console.warn('[BasePlayer] HLS 网络错误，尝试重新加载')
                hlsInstance.value.startLoad()
                break
              case (window as any).Hls.ErrorTypes.MEDIA_ERROR:
                console.warn('[BasePlayer] HLS 媒体错误，尝试恢复')
                hlsInstance.value.recoverMediaError()
                break
              default:
                // 其他致命错误已在 emit 中上报
                break
            }
          } else {
            // ✅ non-fatal 错误（如 bufferStalledError）仅记录，不上报
            console.debug('[BasePlayer] HLS 非致命错误:', data.details)
          }
        },
      )
    }
    catch (error) {
      console.error('[BasePlayer] HLS 播放器初始化失败:', error)
      handleError({
        code: 'UNKNOWN',
        message:
            error instanceof Error ? error.message : 'HLS播放器初始化失败',
        playerType: 'video',
        src: url,
      })
    }
  }
  else {
    console.error('[BasePlayer] 当前浏览器不支持HLS播放')
    handleError({ message: '当前浏览器不支持HLS播放' })
  }
}

async function loadFlvVideo(url: string) {
  // ✅ 在函数开始就检查组件是否已卸载
  if (isComponentUnmounted) {
    console.log('[BasePlayer] FLV: 组件已卸载，停止加载')
    return
  }

  if (!videoElement.value) {
    console.error('[BasePlayer] FLV: videoElement 不存在，无法加载')
    handleError({
      code: 'UNKNOWN',
      message: '视频元素未初始化',
      playerType: 'live-player',
    })
    return
  }

  // ⚡ 优化：参考 aoen-video-player.vue，使用简单轮询机制
  // 配合应用启动时的预加载，通常第一次就成功
  if (!(window as any).flvjs) {
    console.log('[BasePlayer] flv.js 未就绪，开始轮询等待...')

    // 轮询等待 flv.js 加载完成（最多30秒）
    // 参考 aoen-video-player.vue 的实现
    const checkFlv = () => {
      if ((window as any).flvjs && (window as any).flvjs.isSupported()) {
        console.log('[BasePlayer] flv.js 轮询成功（可能是预加载的）')
        return
      }

      if (isComponentUnmounted) {
        console.log('[BasePlayer] FLV: 组件已卸载，停止轮询')
        return
      }

      // 未加载，100ms 后重试
      setTimeout(checkFlv, 100)
    }

    // 启动轮询（异步，不阻塞）
    checkFlv()

    // 同时启动本地加载（作为备用）
    try {
      await loadFlvScript()
    }
    catch (err) {
      // 本地加载失败，依赖轮询等待预加载
      console.log('[BasePlayer] 本地加载 flv.js 失败，依赖预加载...')
    }
  }

  if (!(window as any).flvjs.isSupported()) {
    handleError({ message: '当前浏览器不支持FLV播放' })
    return
  }

  if (flvPlayer.value) {
    flvPlayer.value.destroy()
    flvPlayer.value = null
  }

  try {
    // ✅ FLV配置：禁用Worker修复"Class extends value undefined"错误
    // 参考文档：FLV播放优化总结.md、H5-FLV修复总结.md、播放器性能优化-修改总结.md
    // ⚡ 低延迟优化：与APP端保持一致，加快首屏加载
    flvPlayer.value = (window as any).flvjs.createPlayer({
      type: 'flv',
      url,
      isLive: isLiveMode.value,
      hasAudio: true,
      hasVideo: true,
      // 关键配置：禁用Worker（H5和APP端都必须禁用）
      enableWorker: false,
      // ⚡ 低延迟优化配置（与APP端一致）
      enableStashBuffer: true,
      stashInitialSize: 64, // ⚡ 从128减少到64KB，加快首屏（节省~1000ms）
      autoCleanupSourceBuffer: true,
      autoCleanupMaxBackwardDuration: 1.5, // ⚡ 从3秒减少到1.5秒，降低延迟
      autoCleanupMinBackwardDuration: 0.5, // ⚡ 从2秒减少到0.5秒，快速清理
      lazyLoad: false,
      fixAudioTimestampGap: true,
      reuseRedirectedURL: true,
      referrerPolicy: 'no-referrer-when-downgrade',
    })

    // ✅ 在 attachMediaElement 前再次验证 videoElement 和组件状态
    // 原因：loadFlvScript 是异步的，期间 videoElement 可能被其他实例销毁
    if (!videoElement.value || isComponentUnmounted) {
      console.warn(
        '[BasePlayer] FLV: videoElement 或组件在异步加载期间被销毁',
      )
      if (flvPlayer.value) {
        flvPlayer.value.destroy()
        flvPlayer.value = null
      }
      // ✅ 已销毁组件的错误不再抛出，避免干扰新组件
      return
    }

    flvPlayer.value.attachMediaElement(videoElement.value)
    flvPlayer.value.load()

    // ✅ 增强错误处理：MSE错误自动恢复（与HLS一致）
    flvPlayer.value.on(
      (window as any).flvjs.Events.ERROR,
      (errorType: any, errorDetail: any, errorInfo: any) => {
        console.error('[BasePlayer] H5端: FLV播放错误:', {
          errorType,
          errorDetail,
          errorInfo,
        })

        // MSE错误自动恢复
        if (
          errorDetail === (window as any).flvjs.ErrorDetails.MEDIA_MSE_ERROR
        ) {
          console.warn('[BasePlayer] H5端: MSE错误，尝试恢复')
          try {
            flvPlayer.value?.recoverMediaError()
            console.log('[BasePlayer] H5端: MSE恢复成功')
          }
          catch (e) {
            console.error('[BasePlayer] H5端: MSE恢复失败', e)
            // 只有恢复失败才上报错误
            handleError({
              message: 'FLV播放MSE错误恢复失败',
              errorType,
              errorDetail,
              errorInfo,
              recoveryError: e,
            })
          }
        }
        else {
          // 其他错误直接上报
          handleError({
            message: 'FLV播放错误',
            errorType,
            errorDetail,
            errorInfo,
          })
        }
      },
    )

    if (props.autoplay) {
      // ⚡ 优化：减少延迟从 50ms 到 10ms，加快首屏显示
      // 参考文档：播放器性能优化-修改总结.md
      setTimeout(() => {
        if (videoElement.value && !isComponentUnmounted) {
          videoElement.value.play().catch((err) => {
            if (err.name !== 'AbortError') {
              console.error('[BasePlayer] H5播放失败:', err)
            }
          })
        }
      }, 10) // ⚡ 从50ms减少到10ms
    }
  }
  catch (error) {
    console.error('[BasePlayer] FLV 播放器初始化失败:', error)
    handleError({
      code: 'UNKNOWN',
      message: error instanceof Error ? error.message : 'FLV播放器初始化失败',
      playerType: 'live-player',
      src: url,
      mode: 'live',
    })
  }
}

function loadNormalVideo(url: string) {
  // ✅ 在函数开始就检查组件是否已卸载
  if (isComponentUnmounted) {
    console.log('[BasePlayer] Normal: 组件已卸载，停止加载')
    return
  }

  if (!videoElement.value) {
    console.error('[BasePlayer] Normal: videoElement 不存在，无法加载')
    handleError({
      code: 'UNKNOWN',
      message: '视频元素未初始化',
      playerType: 'video',
    })
    return
  }

  try {
    while (videoElement.value.firstChild) {
      videoElement.value.removeChild(videoElement.value.firstChild)
    }

    const source = document.createElement('source')
    source.src = url
    videoElement.value.appendChild(source)
    videoElement.value.load()

    if (props.autoplay && !isComponentUnmounted) {
      videoElement.value.play().catch((err) => {
        if (err.name !== 'AbortError') {
          console.error('[BasePlayer] H5播放失败:', err)
        }
      })
    }
  }
  catch (error) {
    // ✅ 如果组件已卸载，不抛出错误
    if (isComponentUnmounted) {
      console.log('[BasePlayer] Normal: 组件已卸载，忽略加载错误')
      return
    }
    console.error('[BasePlayer] Normal Video 加载失败:', error)
    handleError({
      code: 'UNKNOWN',
      message: error instanceof Error ? error.message : '视频加载失败',
      playerType: 'video',
      src: url,
    })
  }
}

function destroyVideo() {
  if (hlsInstance.value) {
    hlsInstance.value.destroy()
    hlsInstance.value = null
  }
  if (flvPlayer.value) {
    flvPlayer.value.destroy()
    flvPlayer.value = null
  }
  if (videoElement.value) {
    videoElement.value.pause()
    videoElement.value.src = ''
    videoElement.value.load()
    if (videoElement.value.parentNode)
      videoElement.value.parentNode.removeChild(videoElement.value)
    videoElement.value = null
  }
}

function loadHlsScript() {
  return new Promise<void>((resolve, reject) => {
    if ((window as any).Hls) {
      console.log('[BasePlayer] hls.js 已预加载或已存在')
      return resolve()
    }

    // ⚡ 优化：检查是否正在预加载中（由 App.vue 启动）
    // 如果预加载正在进行，等待它完成
    const checkPreload = setInterval(() => {
      if ((window as any).Hls) {
        clearInterval(checkPreload)
        console.log('[BasePlayer] hls.js 预加载完成')
        resolve()
      }
    }, 50)

    // 超时后使用本地加载
    setTimeout(() => {
      clearInterval(checkPreload)
      if (!(window as any).Hls) {
        console.log('[BasePlayer] hls.js 预加载超时，使用本地加载')

        // ✅ 优化：优先使用本地脚本，失败后使用 CDN
        const script = document.createElement('script')
        // H5 端使用 h5/js 目录
        script.src = '/static/h5/js/hls.min.js'
        script.onload = () => resolve()
        script.onerror = () => {
          // 本地失败，使用 CDN 备用
          console.warn('[BasePlayer] 本地 hls.js 加载失败，尝试 CDN')
          const cdnScript = document.createElement('script')
          cdnScript.src = 'https://unpkg.com/hls.js@1.5.8/dist/hls.min.js'
          cdnScript.onload = () => resolve()
          cdnScript.onerror = () => {
            // CDN 失败，尝试备用 CDN
            const retryScript = document.createElement('script')
            retryScript.src
              = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.8/dist/hls.min.js'
            retryScript.onload = () => resolve()
            retryScript.onerror = () => reject(new Error('HLS.js 加载失败'))
            document.head.appendChild(retryScript)
          }
          document.head.appendChild(cdnScript)
        }
        document.head.appendChild(script)
      }
    }, 200) // 200ms 超时
  })
}

function loadFlvScript() {
  return new Promise<void>((resolve, reject) => {
    if ((window as any).flvjs) {
      console.log('[BasePlayer] flv.js 已存在')
      return resolve()
    }

    // ⚡ 优化：优先使用国内 CDN（bootcdn），提升加载速度
    // 参考文档：播放器性能优化-修改总结.md
    const script = document.createElement('script')
    // 主：国内 CDN（bootcdn）- 平均加载时间 50-100ms
    script.src = 'https://cdn.bootcdn.net/ajax/libs/flv.js/1.6.2/flv.min.js'
    script.onload = () => {
      console.log('[BasePlayer] flv.js 加载成功（国内 CDN）')
      resolve()
    }
    script.onerror = () => {
      // 国内 CDN 失败，尝试国外 CDN（unpkg）
      console.warn('[BasePlayer] flv.js 国内 CDN 加载失败，尝试 unpkg')
      const cdnScript = document.createElement('script')
      cdnScript.src = 'https://unpkg.com/flv.js@1.6.2/dist/flv.min.js'
      cdnScript.onload = () => {
        console.log('[BasePlayer] flv.js 加载成功（unpkg CDN）')
        resolve()
      }
      cdnScript.onerror = () => {
        // unpkg 失败，尝试备用 CDN（jsdelivr）
        console.warn('[BasePlayer] flv.js unpkg 加载失败，尝试 jsdelivr')
        const retryScript = document.createElement('script')
        retryScript.src
          = 'https://cdn.jsdelivr.net/npm/flv.js@1.6.2/dist/flv.min.js'
        retryScript.onload = () => {
          console.log('[BasePlayer] flv.js 加载成功（jsdelivr CDN）')
          resolve()
        }
        retryScript.onerror = () => {
          console.error('[BasePlayer] flv.js 所有 CDN 加载失败')
          reject(new Error('flv.js 加载失败'))
        }
        document.head.appendChild(retryScript)
      }
      document.head.appendChild(cdnScript)
    }
    document.head.appendChild(script)
  })
}
// #endif

// ========== 事件处理 ==========

/**
 * 处理播放器状态变化（Live 专用）
 *
 * @description
 * live-player 通过 @statechange 事件报告状态变化
 * 需要将特定状态码转换为标准事件：
 * - 2007 (PLAY) → play 事件
 * - 2006 (PAUSE) → pause 事件
 * - 2004 (ENDED) → ended 事件
 * - 严重错误码 → error 事件
 *
 * @param e 状态变化事件
 */
function handleStateChange(e: any) {
  emit('statechange', e)
  const code = e.detail.code

  // ✅ 增强日志：记录所有状态变化，帮助调试黑屏问题
  console.log('[BasePlayer] 播放器状态变化:', code)

  // ✅ 播放状态码映射（v1.1.0 新增）
  switch (code) {
    case 2007: // PLAY - 播放开始
      console.debug('[BasePlayer] live-player 播放开始 (code: 2007)')
      emit('play')
      // ✅ 修复：live-player 没有时间更新机制，通过播放状态更新活跃时间
      // 这样 waitForPlayback 验证器可以正确判断播放状态
      emit('timeupdate', { currentTime: 0, duration: 0 })
      return

    case 2006: // PAUSE - 暂停
      console.debug('[BasePlayer] live-player 暂停 (code: 2006)')
      emit('pause')
      return

    case 2004: // ENDED - 播放结束
      console.debug('[BasePlayer] live-player 播放结束 (code: 2004)')
      emit('ended')
      return

    case 2001: // CONNECTING - 连接服务器
      console.debug('[BasePlayer] live-player 连接服务器 (code: 2001)')
      return

    case 2003: // BUFFERING - 缓冲中
      console.debug('[BasePlayer] live-player 缓冲中 (code: 2003)')
      // ✅ 修复：桥接 waiting 事件，统一缓冲状态处理
      // 这样 RoomPlayer 和其他组件可以统一处理缓冲状态（如显示加载动画）
      emit('waiting', { code: 2003, message: '缓冲中', detail: e.detail })
      return

    case 2008: // 恢复播放
      console.debug('[BasePlayer] live-player 恢复播放 (code: 2008)')
      // ✅ 修复：恢复播放时同步 emit play，确保 Store 中 isPlaying 状态正确更新
      // 否则 useLiveRoomBoot 的 watch(player.isPlaying) 不会触发恢复逻辑（如 watchDurationManager.resume）
      emit('play')
      emit('timeupdate', { currentTime: 0, duration: 0 })
      return
  }

  // 将严重错误状态转换为 error 事件
  const criticalErrorCodes = [-2301, 2101, 2102, 3001, 3002, 3003, 3005]

  if (criticalErrorCodes.includes(code)) {
    console.warn(`[BasePlayer] 检测到严重状态码 ${code}，转换为错误事件`)
    console.warn('[BasePlayer] 详细信息:', {
      code,
      detail: e.detail,
      src: playbackSrc.value,
      isM3U8: isM3u8PlaybackSrc(playbackSrc.value),
    })

    // ⚠️ 特别提示：M3U8 格式使用 live-player 可能导致问题
    if (isM3u8PlaybackSrc(playbackSrc.value)) {
      console.error(
        '[BasePlayer] ⚠️ M3U8 格式使用 live-player 出现严重错误！',
      )
      console.error('[BasePlayer] 💡 强烈建议切换到 video 组件播放 M3U8')
    }

    emit('error', {
      code: String(code),
      errMsg: e.detail.message || `播放器状态错误: ${code}`,
      fatal: false,
      type: 'statechange',
      playerType: 'live-player',
    } as any)
  }
}

/**
 * 处理全屏变化
 */
function handleFullscreenChange(e: any) {
  emit('fullscreenchange', e)
}

/**
 * 处理音量通知（Live 专用）
 */
function handleAudioVolumeNotify(e: any) {
  emit('audiovolumenotify', e)
}

/**
 * 处理播放
 */
function handlePlay() {
  emit('play')
}

/**
 * 处理暂停
 */
function handlePause() {
  console.log('[BasePlayer] handlePause triggered')
  emit('pause')
}

/**
 * 处理结束
 */
function handleEnded() {
  emit('ended')
}

/**
 * 处理时间更新（Video 专用）
 */
function handleTimeUpdate(e: any) {
  emit('timeupdate', e)
}

/**
 * 处理等待（Video 专用）
 */
function handleWaiting(e: any) {
  emit('waiting', e)
}

/**
 * 处理进度（Video 专用）
 */
function handleProgress(e: any) {
  emit('progress', e)
}

/**
 * 处理元数据加载完成
 */
function handleLoadedMetadata(e: any) {
  emit('loadedmetadata', e)
}

/**
 * 处理可以播放
 */
function handleCanPlay(e: any) {
  emit('canplay', e)
}

/**
 * 显示FLV警告
 */
function showFlvWarningOverlay() {
  showFlvWarning.value = true
}

/**
 * 统一错误处理
 *
 * @description
 * ✅ 增强错误处理，添加详细的调试信息
 * 帮助定位黑屏问题
 */
function handleError(e: any) {
  // ✅ 如果组件已卸载，忽略错误处理（防止旧组件日志污染）
  if (isComponentUnmounted) {
    console.log('[BasePlayer] 组件已卸载，忽略错误')
    return
  }

  const errorDetail = e.detail || e
  const errorInfo = {
    code: errorDetail.code || errorDetail.errCode || 'UNKNOWN',
    message: errorDetail.errMsg || errorDetail.message || '未知错误',
    playerType: isLiveMode.value ? 'live-player' : 'video',
    src: playbackSrc.value,
    mode: isLiveMode.value ? liveMode.value : 'video',
    timestamp: new Date().toISOString(),
  }

  // 详细日志输出
  console.error('[BasePlayer] 播放器错误:', {
    ...errorInfo,
    fullError: errorDetail,
  })

  // 检测 M3U8 相关错误
  if (isM3u8PlaybackSrc(playbackSrc.value) && isLiveMode.value) {
    console.error(
      '[BasePlayer] ⚠️ M3U8 格式使用了 live-player 组件，这可能导致黑屏！',
    )
    console.error(
      '[BasePlayer] 💡 建议：将 playerType 改为 PlayerType.VIDEO',
    )
  }

  emit('error', errorDetail)
}

// 获取当前组件实例（用于生命周期守卫）
const instance = getCurrentInstance()

onMounted(async () => {
  // ✅ 调试：确保 onMounted 被触发
  console.log('[BasePlayer] onMounted 触发, playerKey:', props.playerId, 'src:', props.src?.substring(0, 50))

  const mediaType = isLiveMode.value ? 'live' : 'video'

  if (playbackSrc.value !== props.src) {
    console.warn('[BasePlayer] 临时兼容：FLV 地址已转换为 M3U8 地址', {
      originalSrc: props.src,
      convertedSrc: playbackSrc.value,
    })
  }

  // ✅ 增强初始化日志
  console.log('[BasePlayer] 播放器初始化:', {
    playerId: props.playerId,
    src: playbackSrc.value,
    originalSrc: props.src,
    playerType: resolvedPlayerType.value,
    isLiveMode: isLiveMode.value,
    mediaType,
    autoplay: props.autoplay,
    enableLivePlayer: props.enableLivePlayer,
  })

  // #ifdef H5
  // H5端: 加载依赖脚本并初始化
  try {
    await loadHlsScript()
  }
  catch (err) {
    console.error('[BasePlayer] H5端: hls.js加载失败:', err)
  }
  if (playbackSrc.value) {
    loadVideo(playbackSrc.value)
  }
  // #endif

  // 初始化选项
  // ✅ 确定最终播放器类型（非小程序环境强制使用 video）
  let finalPlayerType: 'live-player' | 'video'

  // #ifdef MP
  // 小程序环境：根据 isLiveMode 决定
  finalPlayerType = isLiveMode.value ? 'live-player' : 'video'
  // #endif
  // #ifndef MP
  // H5 和 APP 环境：强制使用 video
  finalPlayerType = 'video'
  console.log('[BasePlayer] 非小程序环境，强制使用 video 播放器')
  // #endif

  const initOptions: any = {
    id: props.playerId,
    url: playbackSrc.value,
    mode: mediaType,
    autoPlay: props.autoplay,
    enableLivePlayer: props.enableLivePlayer,
    // ✅ 使用最终确定的播放器类型
    playerType: finalPlayerType,
  }

  // #ifdef H5
  initOptions.customContext = {
    play: async (options: any) => {
      try {
        // ⚡ 优化：直接播放，不等待 renderjs 初始化
        // 参考 aoen-video-player.vue 的实现，延迟初始化策略
        // videoElement 会在 loadVideo 时自动创建
        const promise = videoElement.value?.play()
        if (promise !== undefined) {
          promise
            .then(() => {
              options?.success?.()
            })
            .catch((error) => {
              // ✅ 修复: 忽略自动播放被拦截的错误 (NotAllowedError)
              // 这不是播放器故障，而是浏览器策略，不应触发重试或降级
              if (error.name === 'NotAllowedError') {
                console.warn(
                  '[BasePlayer] H5自动播放被拦截 (NotAllowedError)，等待用户交互',
                )
                // 视为成功，让上层认为播放器已就绪（虽然实际上是暂停的）
                // 这样可以避免 usePlayer 认为初始化失败而触发重试/降级循环
                options?.success?.()
              }
              else if (error.name !== 'AbortError') {
                // AbortError 通常是由于加载过程中被中断（如切换地址），也可以忽略
                console.error('[BasePlayer] H5播放失败:', error)
                options?.fail?.(error)
              }
            })
        }
        else {
          options?.success?.()
        }
      }
      catch (e) {
        options?.fail?.(e)
      }
    },
    pause: (options: any) => {
      try {
        videoElement.value?.pause()
        options?.success?.()
      }
      catch (e) {
        options?.fail?.(e)
      }
    },
    stop: (options: any) => {
      try {
        videoElement.value?.pause()
        if (videoElement.value)
          videoElement.value.currentTime = 0
        options?.success?.()
      }
      catch (e) {
        options?.fail?.(e)
      }
    },
    seek: (position: number, options: any) => {
      try {
        if (videoElement.value)
          videoElement.value.currentTime = position
        options?.success?.()
      }
      catch (e) {
        options?.fail?.(e)
      }
    },
    setVolume: (volume: number) => {
      if (videoElement.value)
        videoElement.value.volume = volume
    },
    mute: (options: any) => {
      if (videoElement.value)
        videoElement.value.muted = options?.muted !== false
      options?.success?.()
    },
    requestFullScreen: (options: any) => {
      videoElement.value
        ?.requestFullscreen()
        .then(options?.success)
        .catch(options?.fail)
    },
    exitFullScreen: (options: any) => {
      if (document.fullscreenElement) {
        document.exitFullscreen().then(options?.success).catch(options?.fail)
      }
      else {
        options?.success?.()
      }
    },
    snapshot: (options: any) => {
      options?.fail?.({ errMsg: 'Not supported' })
    },
  }
  // #endif

  // #ifdef APP-PLUS
  // APP端: 使用 command 模式控制 renderjs
  initOptions.customContext = {
    play: (options: any) => {
      command.value = { type: 'play', timestamp: Date.now(), value: null }
      options?.success?.()
    },
    pause: (options: any) => {
      command.value = { type: 'pause', timestamp: Date.now(), value: null }
      options?.success?.()
    },
    stop: (options: any) => {
      command.value = { type: 'stop', timestamp: Date.now(), value: null }
      options?.success?.()
    },
    seek: (position: number, options: any) => {
      command.value = {
        type: 'seek',
        value: position,
        timestamp: Date.now(),
      }
      options?.success?.()
    },
    setVolume: (volume: number) => {
      command.value = {
        type: 'setVolume',
        value: volume,
        timestamp: Date.now(),
      }
    },
    mute: (options: any) => {
      command.value = {
        type: 'setMuted',
        value: options?.muted !== false,
        timestamp: Date.now(),
      }
      options?.success?.()
    },
    requestFullScreen: (options: any) => {
      command.value = {
        type: 'requestFullScreen',
        timestamp: Date.now(),
        value: null,
      }
      options?.success?.()
    },
    exitFullScreen: (options: any) => {
      command.value = {
        type: 'exitFullScreen',
        timestamp: Date.now(),
        value: null,
      }
      options?.success?.()
    },
    snapshot: (options: any) => {
      options?.fail?.({ errMsg: 'Not supported' })
    },
    // 支持重试机制需要的额外控制
    destroy: () => {
      // 实际上不需要做特殊处理，因为 Core 层的 destroy 会触发 BasePlayer 的 onUnmounted，
      // 进而触发 renderjs 的 destroy
      // 但为了完整性，这里可以预留
    },
  }
  // #endif

  // #ifdef MP-WEIXIN
  // 小程序端：创建真实播放器上下文，避免 play() 走空实现
  const uniAny = uni as any
  const mpComponentInstance = (instance?.proxy || instance) as any
  const mpContext = finalPlayerType === 'video'
    ? uniAny.createVideoContext(props.playerId, mpComponentInstance)
    : uniAny.createLivePlayerContext(props.playerId, mpComponentInstance)

  const callMpContext = (method: string, options?: any, ...args: any[]) => {
    return new Promise<void>((resolve, reject) => {
      if (!mpContext || typeof mpContext[method] !== 'function') {
        console.warn(`[BasePlayer] MP 上下文不支持方法: ${method}`)
        options?.success?.()
        resolve()
        return
      }

      try {
        // 小程序多数 context 方法为同步触发（无 success/fail 回调），调用成功即视为成功
        const ret = mpContext[method](...args)

        // 兼容极少数返回 Promise 的实现
        if (ret && typeof ret.then === 'function') {
          ret
            .then(() => {
              options?.success?.()
              resolve()
            })
            .catch((err: any) => {
              console.error(`[BasePlayer] MP context.${method}() 失败:`, err)
              options?.fail?.(err)
              reject(err)
            })
          return
        }

        options?.success?.()
        resolve()
      }
      catch (err) {
        console.error(`[BasePlayer] MP context.${method}() 异常:`, err)
        options?.fail?.(err)
        reject(err)
      }
    })
  }

  initOptions.customContext = {
    play: (options: any) => callMpContext('play', options),
    pause: (options: any) => callMpContext('pause', options),
    stop: (options: any) => callMpContext('stop', options),
    seek: (position: number, options: any) => callMpContext('seek', options, position),
    setVolume: (volume: number) => {
      // 微信小程序原生上下文无统一 setVolume 能力，这里保持兼容 no-op
      console.debug('[BasePlayer] MP setVolume 暂不支持，忽略调用:', volume)
    },
    mute: (options: any) => {
      // live-player 支持 mute，video context 不支持时退化为 no-op
      if (mpContext && typeof mpContext.mute === 'function') {
        callMpContext('mute', options, { muted: options?.muted !== false }).catch(() => {})
        return
      }
      options?.success?.()
    },
    requestFullScreen: (options: any) => callMpContext('requestFullScreen', options),
    exitFullScreen: (options: any) => callMpContext('exitFullScreen', options),
    snapshot: (options: any) => {
      if (mpContext && typeof mpContext.snapshot === 'function') {
        try {
          mpContext.snapshot({
            success: (res: any) => options?.success?.(res),
            fail: (err: any) => options?.fail?.(err),
          })
        }
        catch (err) {
          options?.fail?.(err)
        }
        return
      }
      options?.fail?.({ errMsg: 'Not supported' })
    },
  }
  console.log('[BasePlayer] MP customContext 已绑定原生播放器上下文:', {
    playerId: props.playerId,
    playerType: finalPlayerType,
  })

  // 保留组件实例透传，便于后续排查与兼容处理
  initOptions.componentInstance = instance
  // #endif

  initPlayer(initOptions)
    .then(() => {
      console.log('[BasePlayer] 播放器初始化成功')
      emit('ready')
    })
    .catch((err) => {
      console.error('[BasePlayer] 播放器初始化失败:', err)
    })
})

onUnmounted(() => {
  // ✅ 设置组件卸载标志，停止所有异步操作
  isComponentUnmounted = true
  console.log('[BasePlayer] 组件卸载，停止所有异步操作')

  // #ifdef H5
  destroyVideo()
  // #endif

  // ✅ 修复: BasePlayer 不再销毁播放器上下文
  // 播放器上下文的生命周期由 RoomPlayer 或 usePlayer 统一管理
  // 避免因 playerType 切换导致 BasePlayer 卸载时错误地重置了播放器状态
  // if (instance) {
  //   destroy()
  // }
})

// ========== 暴露方法 ==========

defineExpose({
  play,
  pause,
  stop,
  seek,
  isReady,
  isPlaying,
  // #ifdef APP-PLUS
  // 暴露给 renderjs 调用的方法
  handlePlay,
  handlePause,
  handleEnded,
  handleTimeUpdate,
  handleWaiting,
  handleError,
  handleProgress,
  handleLoadedMetadata,
  handleCanPlay,
  showFlvWarningOverlay,
  // #endif
})
</script>

<!--
  RenderJS 通信桥接
  解决 script setup 中 renderjs 无法直接调用组件方法的问题
-->
<script lang="ts">
export default {
  methods: {
    handlePlay(e: any) {
      this.$emit('play', e);
    },
    handlePause(e: any) {
      this.$emit('pause', e);
    },
    handleEnded(e: any) {
      this.$emit('ended', e);
    },
    handleError(e: any) {
      this.$emit('error', e);
    },
    handleTimeUpdate(e: any) {
      this.$emit('timeupdate', e);
    },
    handleWaiting(e: any) {
      this.$emit('waiting', e);
    },
    handleLoadedMetadata(e: any) {
      this.$emit('loadedmetadata', e);
    },
    handleProgress(e: any) {
      this.$emit('progress', e);
    },
    handleCanPlay(e: any) {
      this.$emit('canplay', e);
    },
    showFlvWarningOverlay() {
      // 触发自定义事件，让 setup 中的监听器处理
      this.$emit('showFlvWarningOverlay');
    },
  },
};
</script>

<!-- APP端renderjs: 在渲染层直接操作DOM -->
<!-- #ifdef APP-PLUS -->
<script module="renderVideo" lang="renderjs">
  // 使用 WeakMap 存储每个实例的数据，支持多实例
  const instanceDataMap = new WeakMap()

  // ✅ 全局初始化锁，防止并发初始化
  let globalInitLock = false
  let globalInitPromise = null

  // 获取实例数据
  function getInstanceData(instance) {
    if (!instanceDataMap.has(instance)) {
      instanceDataMap.set(instance, {
        videoElement: null,
        hlsInstance: null,
        flvPlayer: null,
        ownerInstance: null,
        isInitialized: false,
        lastLoadedUrl: null,  // ✅ 记录最后加载的 URL，防止重复加载
        eventHandlers: {
          onPlay: null,
          onPause: null,
          onError: null,
          onEnded: null,
          onTimeUpdate: null,
          onLoadedMetadata: null,
          onWaiting: null,
          onCanPlay: null,
          onProgress: null
        }
      })
    }
    return instanceDataMap.get(instance)
  }

  // 视频格式枚举
  const VideoFormat = {
    M3U8: 'm3u8',
    FLV: 'flv',
    RTMP: 'rtmp',
    MP4: 'mp4',
    WEBM: 'webm',
    OGG: 'ogg',
    UNKNOWN: 'unknown'
  }

  export default {
    mounted() {
      const data = getInstanceData(this)

      // 使用 this.$ownerInstance 获取逻辑层实例
      if (this.$ownerInstance) {
        data.ownerInstance = this.$ownerInstance
      } else {
        console.warn('APP端renderjs: this.$ownerInstance 为空，无法设置 ownerInstance')
      }

      // 注意: 不在 mounted 中初始化 video，因为 updateVideo 会在 mounted 之后被调用
      // 在 updateVideo 中会检查 videoElement 是否存在，如果不存在则初始化
    },

    methods: {
      // 初始化video元素
      initVideo(container) {
        const data = getInstanceData(this)

        if (!container) {
          console.error('APP端renderjs: container 为空')
          return
        }

        // 防止重复初始化
        if (data.isInitialized) {
          console.warn('APP端renderjs: 已经初始化过，跳过重复初始化')
          return
        }

        data.videoElement = document.createElement('video')
        data.videoElement.className = 'video-player'
        data.videoElement.style.width = '100%'
        data.videoElement.style.height = '100%'
        data.videoElement.style.objectFit = 'contain'
        // 移除默认背景色
        data.videoElement.style.backgroundColor = 'transparent'

        data.videoElement.playsInline = true
        // 默认开启 autoplay 属性，以支持自动播放
        data.videoElement.autoplay = true
        // 禁用默认控件显示
        data.videoElement.controls = false
        // 设置透明海报，防止显示默认图标
        data.videoElement.poster = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

        data.videoElement.setAttribute('webkit-playsinline', 'true')
        data.videoElement.setAttribute('x5-playsinline', 'true')
        data.videoElement.setAttribute('x5-video-player-type', 'h5')
        data.videoElement.setAttribute('x5-video-player-fullscreen', 'false')
        // 禁用默认控件样式
        data.videoElement.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback')

        // 注入全局样式以隐藏默认控件和背景
        const style = document.createElement('style')
        style.type = 'text/css'
        style.innerHTML = `
          .video-player::-webkit-media-controls {
            display: none !important;
          }
          .video-player::-webkit-media-controls-enclosure {
            display: none !important;
          }
          .video-player {
            background-color: transparent !important;
          }
        `
        document.head.appendChild(style)

        // ✅ 检查 videoElement 是否有效
        if (!data.videoElement) {
          console.error('APP端renderjs: videoElement 为 null，无法绑定事件')
          return
        }

        // 绑定所有事件 (保存引用以便后续移除)
        const safeAddEventListener = (event, handler) => {
          try {
            if (data.videoElement && typeof data.videoElement.addEventListener === 'function') {
              data.videoElement.addEventListener(event, handler)
            } else {
              console.warn(`APP端renderjs: videoElement 无效，跳过 ${event} 事件绑定`)
            }
          } catch (err) {
            console.error(`APP端renderjs: 添加 ${event} 事件监听器失败:`, err)
          }
        }

        data.eventHandlers.onPlay = (e) => this.onPlay(e)
        data.eventHandlers.onPause = (e) => this.onPause(e)
        data.eventHandlers.onError = (e) => this.onError(e)
        data.eventHandlers.onEnded = (e) => this.onEnded(e)
        data.eventHandlers.onTimeUpdate = (e) => this.onTimeUpdate(e)
        data.eventHandlers.onLoadedMetadata = (e) => this.onLoadedMetadata(e)
        data.eventHandlers.onWaiting = (e) => this.onWaiting(e)
        data.eventHandlers.onCanPlay = (e) => this.onCanPlay(e)

        safeAddEventListener('play', data.eventHandlers.onPlay)
        safeAddEventListener('pause', data.eventHandlers.onPause)
        safeAddEventListener('error', data.eventHandlers.onError)
        safeAddEventListener('ended', data.eventHandlers.onEnded)
        safeAddEventListener('timeupdate', data.eventHandlers.onTimeUpdate)
        safeAddEventListener('loadedmetadata', data.eventHandlers.onLoadedMetadata)
        safeAddEventListener('waiting', data.eventHandlers.onWaiting)
        safeAddEventListener('canplay', data.eventHandlers.onCanPlay)

        container.appendChild(data.videoElement)

        // 标记为已初始化
        data.isInitialized = true

        // ⚡ 优化：不再通知主线程 renderjs 已准备就绪
        // 参考 aoen-video-player.vue，采用延迟初始化策略
        // videoElement 创建后立即可用，无需等待

        // ⚠️ 移除预加载，避免竞态条件
        // 原因：initVideo中预加载 + loadFlvVideo中await加载 = 双重加载
        // 结果：第一次创建播放器时脚本未就绪，第二次才成功
        // 方案：延迟到真正需要时加载（loadFlvVideo/loadHlsVideo中）
        // this.loadHlsScript()
        // this.loadFlvScript()
      },

      // 检测视频格式
      detectVideoFormat(url) {
        if (!url) return VideoFormat.UNKNOWN

        const lowerUrl = url.toLowerCase()

        if (lowerUrl.includes('.m3u8') || lowerUrl.includes('m3u8')) {
          return VideoFormat.M3U8
        }
        if (lowerUrl.includes('.flv') || lowerUrl.includes('flv')) {
          return VideoFormat.FLV
        }
        if (lowerUrl.startsWith('rtmp://') || lowerUrl.includes('rtmp')) {
          return VideoFormat.RTMP
        }
        if (lowerUrl.includes('.mp4')) {
          return VideoFormat.MP4
        }
        if (lowerUrl.includes('.webm')) {
          return VideoFormat.WEBM
        }
        if (lowerUrl.includes('.ogg')) {
          return VideoFormat.OGG
        }

        return VideoFormat.UNKNOWN
      },

      // 检测是否为iOS环境
      isIOS() {
        const ua = navigator.userAgent.toLowerCase()
        return /iphone|ipad|ipod|ios/.test(ua)
      },

      // 更新视频配置
      async updateVideo(newValue, oldValue) {
        const data = getInstanceData(this)

        if (!newValue) {
          console.warn('APP端renderjs: newValue 为空')
          return
        }

        // 如果 ownerInstance 还未设置，尝试从 this.$ownerInstance 获取
        if (!data.ownerInstance && this.$ownerInstance) {
          data.ownerInstance = this.$ownerInstance
        }

        // ✅ 防止并发初始化：如果有正在进行的初始化，等待它完成
        if (globalInitLock && globalInitPromise) {
          console.log('APP端renderjs: 检测到并发初始化，等待前一次完成...')
          try {
            await globalInitPromise
            console.log('APP端renderjs: 前一次初始化完成，继续')
            // 检查是否已经有了videoElement
            if (data.videoElement) {
              console.log('APP端renderjs: 前一次初始化已创建videoElement，跳过重复初始化')
            } else {
              console.log('APP端renderjs: 前一次初始化未创建videoElement，继续初始化')
            }
          } catch (err) {
            console.error('APP端renderjs: 前一次初始化失败:', err)
          }
        }

        // ✅ 如果 videoElement 未初始化，先初始化（增加重试机制）
        if (!data.videoElement) {
          console.log('APP端renderjs: videoElement 未初始化，尝试初始化')

          // 设置初始化锁
          globalInitLock = true
          globalInitPromise = (async () => {
            try {
              // 使用传递过来的唯一容器 ID
              const containerId = newValue.containerId || 'videoContainer'
              let container = document.getElementById(containerId)

              // ✅ 增加重试机制：容器可能还未渲染
              let retries = 5
              while (!container && retries > 0) {
                console.log(`APP端renderjs: 容器未找到，重试中... (${5 - retries + 1}/5)`)
                // 使用 setTimeout 异步等待
                const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))
                await wait(20) // 等待 20ms
                container = document.getElementById(containerId)
                retries--
              }

              if (container) {
                this.initVideo(container)
                // ✅ 等待 DOM 更新后再继续
                await new Promise(resolve => setTimeout(resolve, 10))
              } else {
                console.error('APP端renderjs: 无法获取容器，ID:', containerId, '，容器可能未渲染')
                this.emitError({
                  message: '视频容器未初始化',
                  code: 'CONTAINER_NOT_FOUND',
                  containerId
                })
              }
            } finally {
              // 释放初始化锁
              globalInitLock = false
              globalInitPromise = null
            }
          })()

          await globalInitPromise

          // 如果初始化失败，返回
          if (!data.videoElement) {
            return
          }
        }

        // 处理命令 (如果 command 变化)
        if (newValue.command && (!oldValue || !oldValue.command || newValue.command.timestamp !== oldValue.command.timestamp)) {
          const cmd = newValue.command
          switch (cmd.type) {
            case 'play':
              this.play()
              break
            case 'pause':
              this.pause()
              break
            case 'stop':
              this.stop()
              break
            case 'seek':
              if (data.videoElement) {
                data.videoElement.currentTime = cmd.value
              }
              break
            case 'setVolume':
              this.setVolume(cmd.value)
              break
            case 'setMuted':
              this.setMuted(cmd.value)
              break
            case 'requestFullScreen':
              this.requestFullScreen()
              break
            case 'exitFullScreen':
              this.exitFullScreen()
              break
          }
        }

        const { url, isLive, muted, autoplay, loop, controls, poster, objectFit } = newValue

        // ✅ 安全检查：确保 videoElement 存在后再设置属性
        if (!data.videoElement) {
          console.error('APP端renderjs: videoElement 未初始化，无法设置视频属性')
          this.emitError({
            message: '视频元素未初始化',
            code: 'VIDEO_ELEMENT_NOT_INITIALIZED',
          })
          return
        }

        data.videoElement.muted = muted
        data.videoElement.loop = loop
        data.videoElement.controls = controls
        if (poster) data.videoElement.poster = poster
        if (objectFit) data.videoElement.style.objectFit = objectFit

        // ✅ 修复重复加载问题：使用 lastLoadedUrl 来跟踪实际加载的 URL
        // 对于 FLV/HLS，videoElement.src 是空的，不能用它来判断
        const currentSrc = data.videoElement.src || ''
        const lastLoadedUrl = data.lastLoadedUrl || ''
        const shouldLoadVideo = url && url !== currentSrc && url !== lastLoadedUrl

        if (shouldLoadVideo) {
          console.log('APP端renderjs: 需要加载视频:', url)
          data.lastLoadedUrl = url  // 记录已加载的 URL
          this.loadVideo(url, autoplay, isLive)
        } else {
          console.log('APP端renderjs: 跳过重复加载，当前 URL:', url)
        }
      },

      // 判断是否为m3u8流
      isM3u8(url) {
        return this.detectVideoFormat(url) === VideoFormat.M3U8
      },

      // 判断是否为FLV流
      isFlv(url) {
        return this.detectVideoFormat(url) === VideoFormat.FLV
      },

      // 加载视频
      loadVideo(url, autoplay, isLive) {
        const data = getInstanceData(this)

        if (!url || !data.videoElement) {
          console.error('APP端renderjs: url 或 videoElement 为空')
          return
        }

        const format = this.detectVideoFormat(url)

        // ✅ APP端renderjs环境：FLV格式可以播放（需要禁用Worker）
        // 注意：必须禁用Worker，否则会报"Class extends value undefined"错误

       // iOS环境下检测FLV格式
        if (this.isIOS() && format === VideoFormat.FLV) {
          console.warn('APP端renderjs: iOS环境不支持FLV格式播放')
          // 通知逻辑层显示警告
          if (data.ownerInstance) {
            data.ownerInstance.callMethod('showFlvWarningOverlay')
          } else {
            console.warn('APP端renderjs: ownerInstance 为空，无法调用 showFlvWarningOverlay')
          }
          this.emitError({
            message: 'iOS系统不支持FLV格式播放',
            code: 'FLV_NOT_SUPPORTED_ON_IOS',
            format: 'flv'
          })
          return
        }

        // 根据格式选择播放方式
        switch (format) {
          case VideoFormat.M3U8:
            this.loadHlsVideo(url, autoplay)
            break
          case VideoFormat.FLV:
            this.loadFlvVideo(url, autoplay, isLive)
            break
          case VideoFormat.RTMP:
            console.error('APP端renderjs: RTMP协议需要Flash支持,现代浏览器已不支持')
            this.emitError({
              message: 'RTMP协议不支持',
              code: 'RTMP_NOT_SUPPORTED',
              format: 'rtmp'
            })
            break
          default:
            this.loadNormalVideo(url, autoplay)
            break
        }
      },

      // 加载HLS视频
      async loadHlsVideo(url, autoplay) {
        const data = getInstanceData(this)

        if (!data.videoElement) {
          console.error('APP端renderjs: videoElement 为空，无法加载 HLS')
          this.emitError({ message: '视频元素未初始化', code: 'VIDEO_ELEMENT_NULL' })
          return
        }

        if (data.videoElement.canPlayType('application/vnd.apple.mpegurl')) {
          data.videoElement.src = url
          if (autoplay) {
            data.videoElement.play().catch(err => {
              // ✅ 区分自动播放被拦截和其他错误
              if (err.name === 'NotAllowedError') {
                console.warn('APP端renderjs: 自动播放被拦截（NotAllowedError），等待用户交互')
              } else if (err.name !== 'AbortError') {
                console.error('APP端renderjs: 播放失败:', err)
              }
            })
          }
        } else {
          // 等待 hls.js 加载完成
          try {
            await this.loadHlsScript()
          } catch (e) {
            console.error('APP端renderjs: HLS脚本加载失败', e)
            this.emitError({ message: 'HLS脚本加载失败', code: 'HLS_SCRIPT_ERROR' })
            return
          }

          if (window.Hls && window.Hls.isSupported()) {
            try {
              if (data.hlsInstance) {
                data.hlsInstance.destroy()
              }

              data.hlsInstance = new window.Hls({
                enableWorker: true,
                lowLatencyMode: true,
                backBufferLength: 90,
                maxBufferLength: 30,
                maxMaxBufferLength: 60
              })

              data.hlsInstance.loadSource(url)
              data.hlsInstance.attachMedia(data.videoElement)

              data.hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
                if (autoplay && data.videoElement) {
                  data.videoElement.play().catch(err => {
                    // ✅ 区分自动播放被拦截和其他错误
                    if (err.name === 'NotAllowedError') {
                      console.warn('APP端renderjs: 自动播放被拦截（NotAllowedError），等待用户交互')
                    } else if (err.name !== 'AbortError') {
                      console.error('APP端renderjs: 播放失败:', err)
                    }
                  })
                }
              })

              data.hlsInstance.on(window.Hls.Events.ERROR, (event, errorData) => {
                // ✅ 构造完整的错误信息，让上层 ErrorHandler 分类
                const errorPayload = {
                  code: errorData.type || 'UNKNOWN',
                  message: `HLS error, type: ${errorData.type}, details: ${errorData.details}`,
                  errMsg: `HLS error, type: ${errorData.type}, details: ${errorData.details}, response: ${errorData.response ? JSON.stringify(errorData.response) : 'none'}`,
                  fatal: errorData.fatal,
                  type: errorData.type,
                }

                // ✅ 无论 fatal 还是 non-fatal，都向上传递
                this.emitError(errorPayload)

                // ✅ fatal 错误仍然尝试恢复
                if (errorData.fatal) {
                  console.error('APP端renderjs: HLS 致命错误:', errorData.type, errorData.details)
                  switch (errorData.type) {
                    case window.Hls.ErrorTypes.NETWORK_ERROR:
                      console.warn('APP端renderjs: HLS 网络错误，尝试重新加载')
                      data.hlsInstance.startLoad()
                      break
                    case window.Hls.ErrorTypes.MEDIA_ERROR:
                      console.warn('APP端renderjs: HLS 媒体错误，尝试恢复')
                      data.hlsInstance.recoverMediaError()
                      break
                    default:
                      // 其他致命错误已在 emitError 中上报
                      break
                  }
                } else {
                  // ✅ non-fatal 错误（如 bufferStalledError）仅记录，不上报
                  console.debug('APP端renderjs: HLS 非致命错误:', errorData.details)
                }
              })
            } catch (error) {
              console.error('APP端renderjs: HLS 播放器初始化失败:', error)
              this.emitError({
                message: error instanceof Error ? error.message : 'HLS播放器初始化失败',
                code: 'HLS_INIT_ERROR',
                originalError: error
              })
            }
          } else {
            console.error('APP端renderjs: 当前环境不支持 HLS 播放')
            this.emitError({ message: '当前环境不支持 HLS 播放', code: 'HLS_NOT_SUPPORTED' })
          }
        }
      },

      // 加载FLV视频
      async loadFlvVideo(url, autoplay, isLive) {
        const data = getInstanceData(this)

        if (!data.videoElement) {
          console.error('APP端renderjs: videoElement 为空，无法加载 FLV')
          this.emitError({ message: '视频元素未初始化', code: 'VIDEO_ELEMENT_NULL' })
          return
        }

        // ✅ APP端renderjs支持FLV播放（必须禁用Worker）
        // 禁用Worker原因：避免"Class extends value undefined is not a constructor or null"错误

        // 等待 flv.js 加载完成
        try {
          await this.loadFlvScript()
        } catch (e) {
          console.error('APP端renderjs: FLV脚本加载失败', e)
          this.emitError({ message: 'FLV脚本加载失败', code: 'FLV_SCRIPT_ERROR' })
          return
        }

        // 检查 MSE 支持
        if (!window.MediaSource || !window.MediaSource.isTypeSupported('video/mp4; codecs="avc1.42E01E,mp4a.40.2"')) {
          console.error('APP端renderjs: 当前环境不支持 MSE API')
          this.emitError({ message: '当前环境不支持FLV播放（需要MSE）', code: 'MSE_NOT_SUPPORTED' })
          return
        }

        if (window.flvjs && window.flvjs.isSupported()) {
          try {
            // 销毁旧实例
            if (data.flvPlayer) {
              data.flvPlayer.destroy()
              data.flvPlayer = null
            }

            // ✅ 重置 lastLoadedUrl（在 updateVideo 中已经设置了新的）
            // 不需要在这里重置，因为我们正在加载新的 URL

            // ✅ 创建FLV播放器（禁用Worker，优化低延迟）
            data.flvPlayer = window.flvjs.createPlayer({
              type: 'flv',
              url: url,
              isLive: isLive,
              hasAudio: true,
              hasVideo: true,
              // 关键配置：禁用Worker（APP端必须禁用）
              enableWorker: false,
              enableStashBuffer: true,
              // ⚡ 低延迟优化：减少初始缓冲，加快首屏
              stashInitialSize: 64,  // 从 128 减少到 64KB
              autoCleanupSourceBuffer: true,
              autoCleanupMaxBackwardDuration: 1.5,  // 从 3 减少到 1.5秒
              autoCleanupMinBackwardDuration: 0.5,   // 从 2 减少到 0.5秒
              lazyLoad: false,
              fixAudioTimestampGap: true
            })

            // 挂载到video元素
            data.flvPlayer.attachMediaElement(data.videoElement)
            data.flvPlayer.load()

            console.log('APP端renderjs: FLV播放器创建成功')

            // 监听错误事件
            data.flvPlayer.on(window.flvjs.Events.ERROR, (errorType, errorDetail, errorInfo) => {
              console.error('APP端renderjs: FLV播放错误:', errorType, errorDetail, errorInfo)

              // MSE错误自动恢复
              if (errorDetail === window.flvjs.ErrorDetails.MEDIA_MSE_ERROR) {
                console.warn('APP端renderjs: MSE错误，尝试恢复')
                try {
                  data.flvPlayer?.recoverMediaError()
                  console.log('APP端renderjs: MSE恢复成功')
                } catch (e) {
                  console.error('APP端renderjs: MSE恢复失败', e)
                  // 只有恢复失败才上报错误
                  this.emitError({
                    message: 'FLV播放MSE错误恢复失败',
                    errorType,
                    errorDetail,
                    errorInfo,
                    recoveryError: e
                  })
                }
              } else {
                // 其他错误直接上报
                this.emitError({
                  message: 'FLV播放错误',
                  errorType,
                  errorDetail,
                  errorInfo
                })
              }
            })

            // 监听加载完成事件
            data.flvPlayer.on(window.flvjs.Events.LOADING_COMPLETE, () => {
              console.log('APP端renderjs: FLV加载完成')
              if (autoplay && data.videoElement) {
                data.videoElement.play().catch(err => {
                  // ✅ 区分自动播放被拦截和其他错误
                  if (err.name === 'NotAllowedError') {
                    console.warn('APP端renderjs: 自动播放被拦截（NotAllowedError），等待用户交互')
                    // 这不是播放器故障，而是浏览器策略，不触发错误
                  } else if (err.name !== 'AbortError') {
                    // AbortError 通常是加载过程中被中断，也可以忽略
                    console.error('APP端renderjs: 播放失败:', err)
                    this.emitError({
                      message: 'FLV播放失败',
                      error: err
                    })
                  }
                })
              }
            })

          } catch (error) {
            console.error('APP端renderjs: FLV播放器初始化失败:', error)
            this.emitError({
              message: error instanceof Error ? error.message : 'FLV播放器初始化失败',
              code: 'FLV_INIT_ERROR',
              originalError: error
            })
          }
        } else {
          console.error('APP端renderjs: 当前环境不支持 FLV 播放')
          this.emitError({ message: '当前环境不支持 FLV 播放', code: 'FLV_NOT_SUPPORTED' })
        }
      },

      // 加载普通视频
      loadNormalVideo(url, autoplay) {
        const data = getInstanceData(this)

        if (!data.videoElement) {
          console.error('APP端renderjs: videoElement 为空，无法加载视频')
          this.emitError({ message: '视频元素未初始化', code: 'VIDEO_ELEMENT_NULL' })
          return
        }

        try {
          while (data.videoElement.firstChild) {
            data.videoElement.removeChild(data.videoElement.firstChild)
          }

          const source = document.createElement('source')
          source.src = url

          const format = this.detectVideoFormat(url)
          switch (format) {
            case VideoFormat.MP4:
              source.type = 'video/mp4'
              break
            case VideoFormat.WEBM:
              source.type = 'video/webm'
              break
            case VideoFormat.OGG:
              source.type = 'video/ogg'
              break
          }

          data.videoElement.appendChild(source)
          data.videoElement.load()

          if (autoplay) {
            data.videoElement.play().catch(err => {
              // ✅ 区分自动播放被拦截和其他错误
              if (err.name === 'NotAllowedError') {
                console.warn('APP端renderjs: 自动播放被拦截（NotAllowedError），等待用户交互')
              } else if (err.name !== 'AbortError') {
                console.error('APP端renderjs: 播放失败:', err)
              }
            })
          }
        } catch (error) {
          console.error('APP端renderjs: 普通视频加载失败:', error)
          this.emitError({
            message: error instanceof Error ? error.message : '视频加载失败',
            code: 'VIDEO_LOAD_ERROR',
            originalError: error
          })
        }
      },

      // 动态加载hls.js
      loadHlsScript() {
        // 如果已经加载过，直接返回成功
        if (window.Hls) {
          return Promise.resolve()
        }

        // 如果正在加载中，返回现有的 Promise
        if (this.hlsLoadPromise) {
          return this.hlsLoadPromise
        }

        this.hlsLoadPromise = new Promise((resolve, reject) => {
          // ✅ 紧急修复：APP 端直接使用 CDN，跳过本地加载
          // 原因：本地路径在 APP 端无法访问，导致加载失败
          const primaryCdn = 'https://cdn.bootcdn.net/ajax/libs/hls.js/1.5.8/hls.min.js'
          const backupCdn = 'https://unpkg.com/hls.js@1.5.8/dist/hls.min.js'

          const loadScript = (src, isBackup = false) => {
            const script = document.createElement('script')
            script.src = src
            script.onload = () => {
              this.hlsLoadPromise = null // 清除 Promise 引用
              resolve()
            }
            script.onerror = () => {
              if (script.parentNode) {
                document.head.removeChild(script)
              }
              if (!isBackup) {
                console.warn('APP端renderjs: hls.js 主 CDN 失败，尝试备用源')
                loadScript(backupCdn, true)
              } else {
                this.hlsLoadPromise = null
                reject(new Error('hls.js 加载失败'))
              }
            }
            document.head.appendChild(script)
          }

          // 直接从主 CDN 开始
          loadScript(primaryCdn)
        })

        return this.hlsLoadPromise
      },

      // 动态加载flv.js
      loadFlvScript() {
        // 如果已经加载过，直接返回成功
        if (window.flvjs) {
          return Promise.resolve()
        }

        // 如果正在加载中，返回现有的 Promise
        if (this.flvLoadPromise) {
          return this.flvLoadPromise
        }

        this.flvLoadPromise = new Promise((resolve, reject) => {
          // ✅ 紧急修复：APP 端直接使用 CDN，跳过本地加载
          // 原因：本地路径在 APP 端无法访问，导致加载失败
          // 使用国内 CDN 以提升速度
          const primaryCdn = 'https://cdn.bootcdn.net/ajax/libs/flv.js/1.6.2/flv.min.js'
          const backupCdn = 'https://unpkg.com/flv.js@1.6.2/dist/flv.min.js'

          const loadScript = (src, isBackup = false) => {
            const script = document.createElement('script')
            script.src = src
            script.onload = () => {
              this.flvLoadPromise = null // 清除 Promise 引用
              resolve()
            }
            script.onerror = () => {
              if (script.parentNode) {
                document.head.removeChild(script)
              }
              if (!isBackup) {
                console.warn('APP端renderjs: flv.js 主 CDN 失败，尝试备用源')
                loadScript(backupCdn, true)
              } else {
                this.flvLoadPromise = null
                reject(new Error('flv.js 加载失败'))
              }
            }
            document.head.appendChild(script)
          }

          // 直接从主 CDN 开始
          loadScript(primaryCdn)
        })

        return this.flvLoadPromise
      },

      // 事件处理 - 通过ownerInstance传递给逻辑层
      onPlay(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance) {
          // 构造简单的事件对象，避免传递原生 DOM Event
          data.ownerInstance.callMethod('handlePlay', { type: 'play', timeStamp: Date.now() })
        }
      },

      onPause(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance) {
          data.ownerInstance.callMethod('handlePause', { type: 'pause', timeStamp: Date.now() })
        }
      },

      onError(e) {
        // 错误处理逻辑已在 updateVideo 中优化，这里保留
        // 如果 videoElement 抛出 error 事件
        const data = getInstanceData(this)
        const error = data.videoElement ? data.videoElement.error : e

        const errorData = {
          code: error ? error.code : 'UNKNOWN',
          errMsg: error ? error.message : (e.message || '未知错误'),
          source: 'app-renderjs',
          originalError: error
        }

        if (data.ownerInstance) {
          data.ownerInstance.callMethod('handleError', errorData)
        }
      },

      onEnded(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance) {
          data.ownerInstance.callMethod('handleEnded', { type: 'ended', timeStamp: Date.now() })
        }
      },

      onTimeUpdate(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance && data.videoElement) {
          // 构造 uni-app 标准的 timeupdate 事件格式
          const eventData = {
            detail: {
              currentTime: data.videoElement.currentTime,
              duration: data.videoElement.duration || 0
            },
            timeStamp: Date.now()
          }
          data.ownerInstance.callMethod('handleTimeUpdate', eventData)
        }
      },

      onLoadedMetadata(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance && data.videoElement) {
          const eventData = {
            detail: {
              width: data.videoElement.videoWidth,
              height: data.videoElement.videoHeight,
              duration: data.videoElement.duration
            },
            timeStamp: Date.now()
          }
          data.ownerInstance.callMethod('handleLoadedMetadata', eventData)
        }
      },

      onWaiting(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance) {
          data.ownerInstance.callMethod('handleWaiting', { type: 'waiting', timeStamp: Date.now() })
        }
      },

      onCanPlay(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance) {
          data.ownerInstance.callMethod('handleCanPlay', { type: 'canplay', timeStamp: Date.now() })
        }
      },

      onProgress(e) {
        const data = getInstanceData(this)
        if (data.ownerInstance && data.videoElement && data.videoElement.buffered.length > 0) {
          const buffered = data.videoElement.buffered.end(data.videoElement.buffered.length - 1)
          data.ownerInstance.callMethod('handleProgress', {
            detail: { buffered },
            timeStamp: Date.now()
          })
        }
      },

      emitError(errorData) {
        const data = getInstanceData(this)
        // 构造符合 Core 层预期的错误格式
        const normalizedError = {
          code: errorData.code || 'UNKNOWN',
          errMsg: errorData.message || errorData.errMsg || '未知错误',
          source: 'app-renderjs',
          originalError: errorData
        }

        if (data.ownerInstance) {
          data.ownerInstance.callMethod('handleError', normalizedError)
        } else {
          console.error('APP端renderjs: ownerInstance 为空，无法发送错误事件')
        }
      },

      // 播放控制方法
      play() {
        const data = getInstanceData(this)
        if (data.videoElement) {
          data.videoElement.play().catch(err => console.error('APP端renderjs: 播放失败:', err))
        } else {
          console.error('APP端renderjs: videoElement 为空，无法播放')
        }
      },

      pause() {
        const data = getInstanceData(this)
        if (data.videoElement) {
          data.videoElement.pause()
        } else {
          console.error('APP端renderjs: videoElement 为空，无法暂停')
        }
      },

      stop() {
        const data = getInstanceData(this)
        if (data.videoElement) {
          data.videoElement.pause()
          data.videoElement.currentTime = 0
        } else {
          console.error('APP端renderjs: videoElement 为空，无法停止')
        }
      },

      setVolume(volume) {
        const data = getInstanceData(this)
        if (data.videoElement) {
          data.videoElement.volume = Math.max(0, Math.min(1, volume))
        }
      },

      setMuted(muted) {
        const data = getInstanceData(this)
        if (data.videoElement) {
          data.videoElement.muted = muted
        }
      },

      // 请求全屏
      requestFullScreen() {
        const data = getInstanceData(this)
        const video = data.videoElement

        if (!video) return

        // 标准 API
        if (video.requestFullscreen) {
          video.requestFullscreen()
        }
        // Webkit (iOS/Safari)
        else if (video.webkitRequestFullscreen) {
          video.webkitRequestFullscreen()
        }
        // iOS Video Element Specific
        else if (video.webkitEnterFullscreen) {
          video.webkitEnterFullscreen()
        }
        // Firefox
        else if (video.mozRequestFullScreen) {
          video.mozRequestFullScreen()
        }
        // IE/Edge
        else if (video.msRequestFullscreen) {
          video.msRequestFullscreen()
        }
        else {
          console.warn('APP端renderjs: 当前环境不支持全屏 API')
        }
      },

      // 退出全屏
      exitFullScreen() {
        const data = getInstanceData(this)
        const video = data.videoElement

        // 标准 API
        if (document.exitFullscreen) {
          document.exitFullscreen()
        }
        // Webkit
        else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen()
        }
        // Firefox
        else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen()
        }
        // IE/Edge
        else if (document.msExitFullscreen) {
          document.msExitFullscreen()
        }
        // iOS Video Element Specific
        else if (video && video.webkitExitFullscreen) {
          video.webkitExitFullscreen()
        }
      },

      destroy() {
        const data = getInstanceData(this)

        // ✅ 释放初始化锁（如果当前实例持有锁）
        if (globalInitLock && globalInitPromise) {
          console.log('APP端renderjs: destroy时释放初始化锁')
          globalInitLock = false
          globalInitPromise = null
        }

        // 销毁HLS实例
        if (data.hlsInstance) {
          data.hlsInstance.destroy()
          data.hlsInstance = null
        }

        // 销毁FLV播放器
        if (data.flvPlayer) {
          data.flvPlayer.destroy()
          data.flvPlayer = null
        }

        // ✅ 重置 lastLoadedUrl，允许重新加载
        data.lastLoadedUrl = null

        if (data.videoElement) {
          // 移除事件监听 (使用保存的引用)
          if (data.eventHandlers.onPlay) data.videoElement.removeEventListener('play', data.eventHandlers.onPlay)
          if (data.eventHandlers.onPause) data.videoElement.removeEventListener('pause', data.eventHandlers.onPause)
          if (data.eventHandlers.onError) data.videoElement.removeEventListener('error', data.eventHandlers.onError)
          if (data.eventHandlers.onEnded) data.videoElement.removeEventListener('ended', data.eventHandlers.onEnded)
          if (data.eventHandlers.onTimeUpdate) data.videoElement.removeEventListener('timeupdate', data.eventHandlers.onTimeUpdate)
          if (data.eventHandlers.onLoadedMetadata) data.videoElement.removeEventListener('loadedmetadata', data.eventHandlers.onLoadedMetadata)
          if (data.eventHandlers.onWaiting) data.videoElement.removeEventListener('waiting', data.eventHandlers.onWaiting)
          if (data.eventHandlers.onCanPlay) data.videoElement.removeEventListener('canplay', data.eventHandlers.onCanPlay)

          data.videoElement.pause()
          data.videoElement.src = ''
          data.videoElement.load()

          if (data.videoElement.parentNode) {
            data.videoElement.parentNode.removeChild(data.videoElement)
          }

          data.videoElement = null
        }

        // 清空事件处理函数引用
        data.eventHandlers = {
          onPlay: null,
          onPause: null,
          onError: null,
          onEnded: null,
          onTimeUpdate: null,
          onLoadedMetadata: null,
          onWaiting: null,
          onCanPlay: null
        }

        // 重置初始化标志
        data.isInitialized = false

        // 从 WeakMap 中删除实例数据
        instanceDataMap.delete(this)
      }
    },

    beforeUnmount() {
      this.destroy()
    }
  }
</script>
<!-- #endif -->

<style scoped>
.base-player {
  width: 100%;
  height: 100%;
  position: relative;
  background-color: #000;
}

.internal-live-player,
.internal-video-player,
.video-container {
  width: 100%;
  height: 100%;
  /* 确保在 APP 端正确填充和居中 */
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
}

/* 确保 H5 和 APP 端 video 元素充满容器 */
.video-player {
  width: 100%;
  height: 100%;
  object-fit: inherit;
  background-color: transparent !important;
}

/* 隐藏默认控件 */
.video-player::-webkit-media-controls {
  display: none !important;
}

.video-player::-webkit-media-controls-enclosure {
  display: none !important;
}

.flv-warning-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.warning-content {
  text-align: center;
  padding: 40rpx;
}

.warning-icon {
  font-size: 80rpx;
  margin-bottom: 20rpx;
}

.warning-text {
  font-size: 32rpx;
  color: #fff;
  font-weight: bold;
  margin-bottom: 16rpx;
}

.warning-desc {
  font-size: 28rpx;
  color: rgba(255, 255, 255, 0.7);
}
</style>
