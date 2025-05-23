<template>
    <view class="banner-container" :style="[{ 'background-color': bgColor }, customStyle]">
        <view class="header" v-if="isShowTitle">
            <view class="header-title-container">
                <view class="header-line" v-if="isShowLine" :style="{ 'background-color': lineColor }"></view>
                <view class="header-title">{{ title }}</view>
            </view>
            <view class="header-more-container" v-if="isShowMore" @click="handleMore">
                查看更多
                <image class="rightIcon" :src="rightIcon" mode="scaleToFill" />
            </view>
        </view>
        <slot></slot>
    </view>
</template>

<script setup lang="ts">
import type { StyleValue } from "vue";
import rightIcon from "@/assets/storeImage/rightArrow.png"
const props = withDefaults(defineProps<{
    title: string;
    lineColor: string;
    bgColor: string;
    isShowTitle: boolean;
    isShowLine: boolean;
    customStyle?: StyleValue;
    isShowMore?: boolean;
}>(), {
    title: "标题",
    lineColor: "#4DA4FF",
    bgColor: "#fff",
    isShowTitle: true,
    isShowLine: true,
    customStyle: "",
    isShowMore: false,
})
const emits = defineEmits<{
    (e: "clickMore"): void;
}>();
const handleMore = () => {
    emits('clickMore')
}
</script>

<style scoped lang="less">
.banner-container {
    width: 100%;
    padding: 16rpx;
    box-sizing: border-box;
    border-radius: 16rpx;

    .header {
        display: flex;
        justify-content: space-between;

        .header-title-container {
            display: flex;
            align-items: center;
            margin: 18rpx 0 24rpx 16rpx;

            .header-line {
                width: 6rpx;
                height: 32rpx;
                border-radius: 20rpx;
                margin-right: 10rpx;
            }

            .header-title {
                font-size: 32rpx;
                font-weight: bold;
            }
        }

        .header-more-container {
            font-size: 24rpx;
            color: #666666;
            display: flex;
            align-items: center;

            .rightIcon {
                width: 24rpx;
                height: 24rpx;
            }
        }
    }

}
</style>