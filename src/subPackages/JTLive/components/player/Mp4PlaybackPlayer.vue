<!--
 * @Component: Mp4PlaybackPlayer
 * @Description: 小程序 mp4 回放专用播放器组件
 * @Date: 2026-04-26
 *
 * @description
 * 当前目标是把“小程序直播回放 mp4”从 BasePlayer 中独立出来：
 * - MP-WEIXIN：直接使用 video 组件实现，独立管理 mp4 回放事件与上下文
 * - H5 / APP：暂时仍复用 BasePlayer 的 video 能力，避免跨端大改
 *
 * 这样可以先明确职责边界：
 * - BasePlayer：直播链路（含小程序 m3u8 直播 video 播放）
 * - Mp4PlaybackPlayer：mp4 回放链路
 -->
<template>
  <!-- #ifdef MP-WEIXIN -->
  <view class="mp4-playback-player">
    <video
      :id="playerId"
      class="internal-video-player"
      :src="src"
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
  </view>
  <!-- #endif -->

  <!-- #ifndef MP-WEIXIN -->
  <BasePlayer
    :player-id="playerId"
    :src="src"
    :player-type="PlayerType.VIDEO"
    :autoplay="autoplay"
    :muted="muted"
    :controls="controls"
    :show-progress="showProgress"
    :loop="loop"
    :show-center-play-btn="showCenterPlayBtn"
    :show-play-btn="showPlayBtn"
    :show-fullscreen-btn="showFullscreenBtn"
    :poster="poster"
    :enable-progress-gesture="enableProgressGesture"
    :initial-time="initialTime"
    :object-fit="objectFit"
    :auto-pause-if-navigate="autoPauseIfNavigate"
    :auto-pause-if-open-native="autoPauseIfOpenNative"
    :debug="debug"
    @play="handlePlay"
    @pause="handlePause"
    @ended="handleEnded"
    @error="handleError"
    @statechange="handleStateChange"
    @fullscreenchange="handleFullscreenChange"
    @audiovolumenotify="handleAudioVolumeNotify"
    @timeupdate="handleTimeUpdate"
    @waiting="handleWaiting"
    @progress="handleProgress"
    @loadedmetadata="handleLoadedMetadata"
    @canplay="handleCanPlay"
    @ready="emit('ready')"
    @showFlvWarningOverlay="emit('showFlvWarningOverlay')"
  />
  <!-- #endif -->
</template>

<script setup lang="ts">
import type { PlayerError } from '@/subPackages/JTLive/core/types/player'
import { PlayerType } from '@/subPackages/JTLive/core/constants/player'
import BasePlayer from '@/subPackages/JTLive/components/player/BasePlayer.vue'
import { createMiniProgramCustomContext } from '@/subPackages/JTLive/components/player/utils/createMiniProgramCustomContext'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, watch } from 'vue'

interface Mp4PlaybackPlayerProps {
  playerId: string
  src: string
  autoplay?: boolean
  muted?: boolean
  controls?: boolean
  showProgress?: boolean
  loop?: boolean
  showCenterPlayBtn?: boolean
  showPlayBtn?: boolean
  showFullscreenBtn?: boolean
  poster?: string
  enableProgressGesture?: boolean
  initialTime?: number
  objectFit?: 'contain' | 'fillCrop' | 'fill'
  autoPauseIfNavigate?: boolean
  autoPauseIfOpenNative?: boolean
  debug?: boolean
}

const props = withDefaults(defineProps<Mp4PlaybackPlayerProps>(), {
  autoplay: true,
  muted: false,
  controls: false,
  showProgress: false,
  loop: false,
  showCenterPlayBtn: false,
  showPlayBtn: false,
  showFullscreenBtn: false,
  enableProgressGesture: true,
  objectFit: 'contain',
  autoPauseIfNavigate: true,
  autoPauseIfOpenNative: true,
  debug: false,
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
  (e: 'showFlvWarningOverlay'): void
}>()

const { playerBridge } = useLiveRoomPageContext()
const { initialize: initPlayer, play, pause, stop, seek, isReady, isPlaying } = playerBridge

const instance = getCurrentInstance()
let isComponentUnmounted = false
let explicitAutoplayTimer: ReturnType<typeof setTimeout> | null = null

const videoObjectFit = computed(() => {
  const map: Record<string, 'contain' | 'fill' | 'cover'> = {
    contain: 'contain',
    fill: 'fill',
    fillCrop: 'cover',
  }
  return map[props.objectFit] || 'contain'
})

watch(
  () => props.src,
  (newSrc, oldSrc) => {
    if (!newSrc || newSrc === oldSrc) {
      return
    }

    // 页面层通过 playerKey 控制组件重建；这里仅补一次显式 play。
    scheduleExplicitAutoplay('src-change')
  },
)

function clearExplicitAutoplayTimer() {
  if (explicitAutoplayTimer) {
    clearTimeout(explicitAutoplayTimer)
    explicitAutoplayTimer = null
  }
}

function scheduleExplicitAutoplay(reason: 'mounted' | 'src-change') {
  clearExplicitAutoplayTimer()

  if (!props.autoplay || !props.src) {
    return
  }

  explicitAutoplayTimer = setTimeout(async () => {
    explicitAutoplayTimer = null
    if (isComponentUnmounted || !props.autoplay || !props.src) {
      return
    }

    try {
      await nextTick()
      await play()
      if (reason === 'src-change') {
        emit('ready')
      }
      console.log('[Mp4PlaybackPlayer] mp4 显式 autoplay play() 已触发', {
        reason,
        playerId: props.playerId,
      })
    }
    catch (error) {
      console.warn('[Mp4PlaybackPlayer] mp4 显式 autoplay play() 失败:', {
        reason,
        error,
      })
    }
  }, 200)
}

function handlePlay() {
  emit('play')
}

function handlePause() {
  emit('pause')
}

function handleEnded() {
  emit('ended')
}

function handleStateChange(e: any) {
  emit('statechange', e)
}

function handleFullscreenChange(e: any) {
  emit('fullscreenchange', e)
}

function handleAudioVolumeNotify(e: any) {
  emit('audiovolumenotify', e)
}

function handleTimeUpdate(e: any) {
  emit('timeupdate', e)
}

function handleWaiting(e: any) {
  emit('waiting', e)
}

function handleProgress(e: any) {
  emit('progress', e)
}

function handleLoadedMetadata(e: any) {
  emit('loadedmetadata', e)
}

function handleCanPlay(e: any) {
  emit('canplay', e)
}

function handleError(e: any) {
  if (isComponentUnmounted) {
    return
  }

  const errorDetail = e?.detail || e
  console.error('[Mp4PlaybackPlayer] 播放器错误:', {
    code: errorDetail?.code || errorDetail?.errCode || 'UNKNOWN',
    message: errorDetail?.errMsg || errorDetail?.message || '未知错误',
    playerType: 'video',
    src: props.src,
    fullError: errorDetail,
  })

  emit('error', errorDetail)
}

onMounted(async () => {
  // 这里继续复用页面层注入的 playerBridge，而不是组件内各自维护一套 context：
  // - 页面层的错误恢复、重试、播放状态都依赖同一个 bridge 实例；
  // - Mp4PlaybackPlayer 只负责“mp4 回放承载”，不再复制页面层编排逻辑。
  const initOptions: any = {
    id: props.playerId,
    url: props.src,
    mode: 'video',
    autoPlay: props.autoplay,
    enableLivePlayer: false,
    playerType: 'video',
  }

  // #ifdef MP-WEIXIN
  const mpComponentInstance = (instance?.proxy || instance) as any
  initOptions.customContext = createMiniProgramCustomContext({
    playerId: props.playerId,
    componentInstance: mpComponentInstance,
    playerType: 'video',
    logPrefix: 'Mp4PlaybackPlayer'
  })
  initOptions.componentInstance = instance
  // #endif

  try {
    await initPlayer(initOptions)
    emit('ready')
    // 小程序 video 的 autoplay 在鸿蒙/部分 Android 真机上不稳定。
    // 首次挂载也补一次显式 play，避免等页面级 8s init session 超时后才兜底播放。
    // #ifdef MP-WEIXIN
    scheduleExplicitAutoplay('mounted')
    // #endif
  }
  catch (err) {
    console.error('[Mp4PlaybackPlayer] 播放器初始化失败:', err)
  }
})

onUnmounted(() => {
  // 播放器实体的最终回收仍由页面层统一 cleanup；
  // 组件侧这里只做异步守卫，避免卸载后残留回调继续发事件。
  isComponentUnmounted = true
  clearExplicitAutoplayTimer()
})

defineExpose({
  play,
  pause,
  stop,
  seek,
  isReady,
  isPlaying,
})
</script>

<style scoped>
.mp4-playback-player,
.internal-video-player {
  width: 100%;
  height: 100%;
  position: relative;
  background-color: #000;
}
</style>
