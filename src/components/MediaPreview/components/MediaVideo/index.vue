<template>
    <view class="video-box" @click.stop="handleClickVideo">
        <video :src="src" :id="`myVideo_${uuid}`" :show-center-play-btn="false" :controls="false"
            @timeupdate="timeupdateChange" @loadedmetadata="loadedmetadata" @ended="ended"></video>
        <view class="opt-box" @click="changePlayStatus">
            <view class="play-icon">
                <van-icon name="play-circle-o" v-if="!isPlay" size="120rpx" color="#fff" />
            </view>
            <view class='opt-bottom' v-if="isShowBottom">
                <view class="time-box">
                    <text>{{ nowTimeFormatRef }}</text>
                    <view class="silder-line">
                        <slider @change="sliderChange" @changing="sliderChanging" step="1" :max="sliderMAX"
                            :value="mediaReactive.sliderValue" backgroundColor="#A8A8A8" activeColor="#FFEE83" :block-size="15" />
                    </view>
                    <text>{{ totalTimeFormatRef }}</text>
                </view>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, getCurrentInstance, reactive,computed } from "vue";
import { getUUID } from "@/utils/commonUtils";
const props = withDefaults(defineProps<{
    src: string,
    isShowBottom?: boolean
}>(), {
    src: '',
    isShowBottom: true
})
const instance = getCurrentInstance()
const uuid = getUUID()
const videoContext = uni.createVideoContext(`myVideo_${uuid}`, instance)
const sliderMAX = 100
const isPlay = ref<boolean>(false)
const mediaReactive = reactive({
    currentTime: 0,
    duration: 0,
    sliderValue: 0,
    updateState: false
})
const totalTimeFormatRef = computed(() => {
    const totalSeconds = mediaReactive.duration
    const minutes = `${Math.floor(totalSeconds / 60).toFixed(0)}`.padStart(2, `0`)
    const seconds = `${(totalSeconds % 60).toFixed(0)}`.padStart(2, `0`)
    return `${minutes}:${seconds}`
})
const nowTimeFormatRef = computed(() => {
    const nowSeconds = mediaReactive.currentTime
    const minutes = `${Math.floor(nowSeconds / 60).toFixed(0)}`.padStart(2, `0`)
    const seconds = `${(nowSeconds % 60).toFixed(0)}`.padStart(2, `0`)
    return `${minutes}:${seconds}`
})
const handleClickVideo = () => { }
//生成唯一id
const timeupdateChange = (e) => {
    const duration = e.detail.duration
    const currentTime = e.detail.currentTime
    if (mediaReactive.updateState) {
        let sliderValue = currentTime / duration * sliderMAX;
        mediaReactive.sliderValue = sliderValue;
        mediaReactive.currentTime = currentTime
    }
}
const sliderChanging = (e) => {
    mediaReactive.updateState = false
}
const sliderChange = (e) => {
    if (mediaReactive.duration) {
        const value = e.detail.value / sliderMAX * mediaReactive.duration
        videoContext.seek(value);
        mediaReactive.sliderValue = e.detail.value;
        mediaReactive.updateState = true;
    }
}
const loadedmetadata = (e) => {
    mediaReactive.duration = e.detail.duration
    mediaReactive.currentTime = e.detail.currentTime || 0
}
const getCurrentTime = () => {
    return mediaReactive.currentTime
}

const changePlayStatus = () => {
    isPlay.value = !isPlay.value
    mediaReactive.updateState = isPlay.value
    if (isPlay.value) {
        videoContext.play()
    } else {
        videoContext.pause()
    }
}
const seek = (time:number) => {
    mediaReactive.currentTime = time
    mediaReactive.updateState = true
    videoContext.seek(time)
}
const pause = () => {
    isPlay.value = false
    mediaReactive.updateState = false
    videoContext.pause()
}
const play = () => {
    isPlay.value = true
    mediaReactive.updateState = true
    videoContext.play()
}
const ended = (e) => {
    seek(0)
    pause()
}
const init = () => {
    mediaReactive.currentTime = 0
    mediaReactive.sliderValue = 0
    mediaReactive.updateState = false
    isPlay.value = false
    seek(0)
}
defineExpose({
    play,
    seek,
    pause,
    init,
    getCurrentTime,
})
</script>

<style scoped lang="scss">
.video-box {
    height: 100%;
    width: 100%;
    position: relative;

    video {
        width: 100%;
        height: 100%;
    }

    .opt-box {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        height: 100%;

        .play-icon {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
        }

        .opt-bottom {
            box-sizing: border-box;
            display: flex;
            align-items: center;
            padding: 20rpx;
            position: absolute;
            bottom: 0;
            left: 0;
            width: 100%;
            background-color: rgba(0, 0, 0, 0.5);
            .time-box{
                display: flex;
                align-items: center;
                font-size: 24rpx;
                color: #fff;
                flex: 1;
                .silder-line{
                    flex: 1;
                    box-sizing: border-box;
                }
            }
        }
    }
}
</style>