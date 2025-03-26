<template>
    <view class="media-wrapper">
        <video id="mediaVideo" ref="mediaVideoRef" width="100%" :src="src" :controls="false" show-fullscreen-btn ></video>
    </view>
    <button @click="playMedia">播放</button>
    <button @click="pauseMedia">暂停</button>
    <button @click="seekMedia">跳转</button>

</template>

<script setup lang="ts">
import { ref,getCurrentInstance } from "vue";
import { onShow } from "@dcloudio/uni-app";
const mediaVideoContext = ref(null)
const mediaVideoRef = ref(null)

const props = withDefaults(defineProps<{
    /** 媒体类型 */
    type?:'video' | 'audio' ,
    /** 媒体源 */
    src?:string,
    /** 播放开始时间 */
    playStartTime?:number,
    /** 是否可以选择速度 */
    canSelectSpeed?:boolean,
    /** 媒体时长 */
    duration?:number,
    /** 是否使用视频处理缓存 */
    useVideoProcessCache?:boolean,
    /** 视频编码 */
    videoCode?:string,
    /** 是否为考试模式 */
    examMode?:boolean,
    /** 是否全屏 */
    isFullScreen?:boolean,
}>(),{
    src:'https://sg-uat-oss.jiuwei.cloud/sgs/video/20250304/65904717990b763d7e0014b87fe7e422.mp4',
    playStartTime:-1,
    canSelectSpeed:false,
    useVideoProcessCache:false,
    examMode:false,
    isFullScreen:true,
})

const instance = getCurrentInstance()
onShow(() => {
    mediaVideoContext.value = uni.createVideoContext("mediaVideo",instance);
    mediaVideoContext.value.play()
})

const playMedia = () => {
    mediaVideoContext.value.play()
}

const pauseMedia = () => {
    mediaVideoContext.value.pause()
}

const seekMedia = () => {
    mediaVideoContext.value.seek(20)
}

</script>

<style scoped lang="scss">
.media-wrapper {
    width: 100%;
    height: 100%;
    video {
        width: 100%;
    }
}

</style>