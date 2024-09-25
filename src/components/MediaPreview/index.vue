<template>
    <van-popup :show="_show" position="center" :style="customStyle" @close="onClose" lock-scroll>
        <view class="preview-box">
            <view class="close-icon" @close="onClose">
                <van-icon name="clear" color="#636363" size="40rpx" />
            </view>
            <swiper class="swiper-warp" circular :indicator-dots="false" :autoplay="false">
                <swiper-item v-for="(item, index) in previewList" :key="index">
                    <view class="swiper-item">
                        <view class="img-box" v-if="item.type === 'image'">
                            <image :src="item.url" mode="aspectFit"></image>
                        </view>
                        <view class="video-box" v-if="item.type === 'video'">
                            <video :src="item.url" controls></video>
                            <!-- <view class="play-icon">
                                <van-icon name="play-circle-o" size="120rpx" color="#fff" />
                            </view> -->
                        </view>
                    </view>
                </swiper-item>
            </swiper>
        </view>
    </van-popup>
</template>

<script setup lang="ts">
import { ref, computed, type StyleValue } from "vue";
export interface Preview {
    type: 'image' | 'video';
    url: string;
}
const props = withDefaults(defineProps<{
    currentIndex: number;
    previewList: Preview[];
    show: boolean;
    customStyle?: StyleValue;
}>(), {
    previewList: () => ([]),
    currentIndex:0,
    show: false,
    customStyle: ''
})
const emits = defineEmits<{
    (e: 'update:show', val: boolean): void;
    (e: 'refresh'): void;
}>()
const _show = computed({
    get: () => props.show,
    set: (val) => emits('update:show', val)
})
const onClose = () => {
    _show.value = false
    emits('refresh')
}
</script>

<style scoped lang="scss">
.preview-box {
    width: 100vw;
    height: 50vh;

    .close-icon {
        position: fixed;
        left: 20rpx;
        top: 100rpx;
    }

    .swiper-warp {
        height: 100%;
        width: 100%;

        .swiper-item {
            height: 100%;
            width: 100%;
            .img-box,
            .video-box {
                height: 100%;
                width: 100%;
            }

            image,
            video {
                width: 100%;
                height: 100%;
            }

            .video-box {
                position: relative;

                .play-icon {
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%)
                }
            }
        }
    }
}
</style>