<template>
    <view class="banner-container" :style="_customStyle">
        <view class="header" v-if="isShowTitle" :style="_customHeaderStyle">
            <view class="header-title-container">
                <div class="header-left" v-if="isShowLine">
                    <slot name="icon">
                        <view class="header-line" :style="{ 'background-color': lineColor }"></view>
                    </slot>
                </div>
                <view class="header-title">{{ title }}</view>
            </view>
            <view class="header-more-container" v-if="isShowMore" @click="jumpToUrl(jumpPage, jumpParams)">
                查看更多
                <image class="rightIcon" :src="rightIcon" mode="scaleToFill" />
            </view>
        </view>
        <slot></slot>
    </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { StyleValue } from "vue";
import rightIcon from "@/static/images/user/rightArrow.png"
import { useCommon } from "@/hooks"
import { JunmpType } from "@/hooks/useCommon"
const { jumpToUrl } = useCommon();
const props = withDefaults(defineProps<{
    title: string;
    lineColor: string;
    bgColor: string;
    isShowTitle: boolean;
    isShowLine: boolean;
    customStyle?: StyleValue;
    isShowMore?: boolean;
    jumpPage?: JunmpType,
    jumpParams: any,
    isShowHeaderBorder?: boolean;
}>(), {
    title: "标题",
    lineColor: "#4DA4FF",
    bgColor: "#fff",
    isShowTitle: true,
    isShowLine: true,
    customStyle: "",
    isShowMore: false,
    jumpPage: 'Cate',
    jumpParams: {
        id: '',
        name: ''
    },
    isShowHeaderBorder: false,
})
const _customStyle = computed<StyleValue>(() => {
    return [
        {
            'background-color': props.bgColor
        },
        props.customStyle
    ]
})
const _customHeaderStyle = computed<StyleValue>(() => {
    return {
        'border-bottom': props.isShowHeaderBorder ? '2rpx solid #EEEEEE' : 'none',
    }
})
</script>

<style scoped lang="scss">
.banner-container {
    width: 100%;
    padding: 16rpx;
    box-sizing: border-box;
    border-radius: 24rpx;

    .header {
        display: flex;
        justify-content: space-between;

        .header-title-container {
            display: flex;
            align-items: center;
            margin: 16rpx 0 24rpx 16rpx;

            .header-left {
                display: flex;
                align-items: center;
                margin-right: 10rpx;

                .header-line {
                    width: 6rpx;
                    height: 32rpx;
                    border-radius: 20rpx;
                }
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