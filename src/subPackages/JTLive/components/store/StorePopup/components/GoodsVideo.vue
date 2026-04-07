<!--
 * @module components/store/StorePopup/components/GoodsVideo.vue
 * @description GoodsVideo 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * GoodsVideo 功能组件
 -->
<template>
    <view class="video-box">
        <video :src="src" :id="`myVideo_${uuid}`" :show-center-play-btn="false" v-show="isPlay" :controls="false"
            @timeupdate="timeupdateChange" @loadedmetadata="loadedmetadata" @ended="ended"></video>
        <image :src="poster" class="poster-img" mode="aspectFit" v-show="!isPlay"></image>
        <view class="opt-box" @click.stop="handleClickMask">
            <view class="play-icon" @click.stop="changePlayStatus">
                <van-icon name="play-circle-o" v-if="!isPlay" size="120rpx" color="#fff" />
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, getCurrentInstance, reactive,watch } from "vue";
import { getUUID } from "@/utils/commonUtils";
const props = withDefaults(defineProps<{
    src: string,
    poster: string,
    autoplay?: boolean
}>(), {
    src: '',
    poster:'',
    autoplay:false
})
const emits = defineEmits<{
    (event: 'clickMask',currentTime: number): void
}>()
const instance = getCurrentInstance()
const uuid = getUUID()
const videoContext = uni.createVideoContext(`myVideo_${uuid}`, instance)
const isPlay = ref<boolean>(false)
const mediaReactive = reactive({
    currentTime: 0,
    duration: 0,
})

const changePlayStatus = () => {
    isPlay.value = !isPlay.value
    if (isPlay.value) {
        videoContext.play()
    } else {
        videoContext.pause()
    }
}
const handleClickMask = () => {
    if(!isPlay.value) return
    emits('clickMask',mediaReactive.currentTime)
}
const timeupdateChange = (e) => {
    const currentTime = e.detail.currentTime
    mediaReactive.currentTime = currentTime
}
const loadedmetadata = (e) => {
    mediaReactive.duration = e.detail.duration
    mediaReactive.currentTime = e.detail.currentTime || 0
    props.autoplay && play()
}
const ended = (e) => {
    init()
}
const seek = (time:number) => {
    videoContext.seek(time)
}
const play = () => {
    isPlay.value = true
    videoContext.play()
}
const pause = () => {
    isPlay.value = false
    videoContext.pause()
}
const getCurrentTime = () => {
    return mediaReactive.currentTime
}
const init = () => {
    seek(0)
    pause()
}
defineExpose({
    init,
    seek,
    play,
    pause,
    getCurrentTime
})
</script>

<style scoped lang="scss">
.video-box {
    height: 100%;
    width: 100%;
    position: relative;

    .poster-img{
        width: 100%;
        height: 100%;
    }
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