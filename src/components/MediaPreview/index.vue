<template>
    <van-popup :show="_show" position="center" :style="customStyle" :overlay="false" @close="onClose" lock-scroll>
        <view class="preview-box" @click.stop="onClose">
            <view class="close-icon" @close.stop="onClose">
                <van-icon name="clear" color="#636363" size="80rpx" />
            </view>
            <swiper class="swiper-warp" @change="onChange" :current="currentIndex" :indicator-dots="false"
                :autoplay="false">
                <swiper-item v-for="(item, index) in previewList" :key="index">
                    <view class="swiper-item">
                        <MediaVideo ref="videoRef" v-if="item.type == MediaTypeEnum.Video" :src="item.path" />
                        <view class="img-box" v-if="item.type == MediaTypeEnum.Image">
                            <image :src="item.path" mode="widthFix"></image>
                        </view>
                    </view>
                </swiper-item>
            </swiper>
        </view>
    </van-popup>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, watch, nextTick, type StyleValue } from "vue";
import MediaVideo from "./components/MediaVideo/index.vue";
import { isArray, isNullOrUnDef } from "@/utils/isUtils";
import { MediaTypeEnum } from "@/enum/mediaTypeEnum";
type MediaType = 0 | 1
interface Preview {
    type: MediaType;
    path: string;
}
interface SwiperReactive {
    currentIndex: number;
    type: MediaType;
}
interface VideoPlayStatus {
    currentTime: number;
}
const props = withDefaults(defineProps<{
    currentIndex: number;
    videoPlayStatus: VideoPlayStatus;
    type: MediaType;
    previewList: Preview[];
    show: boolean;
    customStyle?: StyleValue;
}>(), {
    previewList: () => ([]),
    videoPlayStatus:()=>({
        currentTime:0
    }),
    type:MediaTypeEnum.Image,
    currentIndex: 0,
    show: false,
    customStyle: ''
})
const emits = defineEmits<{
    (e: 'update:show', val: boolean): void;
    (e: 'update:currentIndex', index: number): void;
    (e: 'update:type', type: MediaType): void;
    (e: 'closePreview', params: { currentTime?: number }): void;
}>()
const videoRef = ref(null)
const videoIndexMap = ref<Record<number | string,number>>({
    0: 0
})
const swiperReactive = reactive<SwiperReactive>({
    currentIndex: 0,
    type: MediaTypeEnum.Image
})
const _show = computed({
    get: () => props.show,
    set: (val) => emits('update:show', val)
})
const curVideoIndex = computed(() => {
    return videoIndexMap.value[swiperReactive.currentIndex]
})
const onChange = (e) => {
    const index = e.detail.current
    const item = props.previewList[index]
    swiperReactive.currentIndex = index
    swiperReactive.type = item.type
    console.log(curVideoIndex.value);
    if (isNullOrUnDef(curVideoIndex.value)) {
        pauseAllVideo()
    }
}
const pauseAllVideo = () => {
    if (videoRef.value && isArray(videoRef.value)) {
        videoRef.value.forEach((item: any) => {
            item.pause()
        })
    }
}
const onClose = () => {
    _show.value = false
    const params: any = {}
    if (swiperReactive.type == MediaTypeEnum.Video) {
        params.currentTime = videoRef.value ? videoRef.value[curVideoIndex.value].getCurrentTime() : 0
    }
    emits('update:type', swiperReactive.type)
    emits('update:currentIndex', swiperReactive.currentIndex)
    emits('closePreview', params)
}
const playVideo = (time: number) => {
    videoRef.value && videoRef.value[curVideoIndex.value].seek(time)
    videoRef.value && videoRef.value[curVideoIndex.value].play()
}
watch(() => [props.currentIndex, props.type], (val) => {
    swiperReactive.currentIndex = props.currentIndex
    swiperReactive.type = props.type
})
watch(() => props.show, async (val) => {
    if (val && props.type == MediaTypeEnum.Video) {
        await nextTick()
        if (props.videoPlayStatus && props.videoPlayStatus.currentTime) {
            playVideo(props.videoPlayStatus.currentTime)
        } else {
            videoRef.value && videoRef.value[curVideoIndex.value].init()
        }
    }
}, {
    flush: 'post'
})
watch(() => props.previewList, (val) => {
    //设置视频映射索引
    let i = 0
    val.forEach((item, index) => {
        if (item.type == MediaTypeEnum.Video) {
            videoIndexMap.value[index] = i
            i++
        }
    })
    console.log(videoIndexMap.value);
}, {
    deep: true
})
</script>

<style scoped lang="scss">
.preview-box {
    width: 100vw;
    height: 100vh;

    background-color: #000;
    display: flex;
    align-items: center;

    .close-icon {
        position: absolute;
        left: 20rpx;
        top: 60rpx;
    }

    .swiper-warp {
        height: 50vh;
        width: 100%;

        .swiper-item {
            height: 100%;
            width: 100%;

            .img-box {
                height: 100%;
                width: 100%;
            }

            image {
                width: 100%;
                height: 100%;
            }
        }
    }
}
</style>