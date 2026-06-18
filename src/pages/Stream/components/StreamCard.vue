<template>
    <view class="stream-card">
        <view class="card-tag">
            <image class="tag-icon" :src="typeMap[cardInfo.playStatus].img" mode="aspectFill"></image>
            <view class="tag-name">{{ typeMap[cardInfo.playStatus].name }}</view>
        </view>
        <image class="card-img" mode="aspectFill" :src="transformSgMinioSrc(cardInfo.img)"></image>
        <view class="card-content">
            <view class="content-name">{{ cardInfo.frontTitle }}</view>
            <div class="content-time">{{ createTimeFormat(cardInfo.playStart,cardInfo.playEnd) }}</div>
        </view>
    </view>
</template>

<script setup lang="ts">
import { createTimeFormat } from "@/utils/dateUtil";
import playIcon from "@/static/images/stream/play.png";
import liveIcon from "@/static/images/stream/live.png";
import endIcon from "@/static/images/stream/end.png";
import { transformSgMinioSrc } from "@/utils/S/urlUtils"
const enum StreamEnum {
    /**即将开始 */
    REPLAY,
    /**直播中 */
    LIVE,
    /**已结束 */
    END
}
const props = withDefaults(defineProps<{
    cardInfo: any
}>(), {
    cardInfo: () => ({})
})
const typeMap = {
    [StreamEnum.LIVE]: {
        img: liveIcon,
        name:'进行中'
    },
    [StreamEnum.REPLAY]: {
        img: playIcon,
        name:'即将开始'
    },
    [StreamEnum.END]: {
        img: endIcon,
        name:'已结束'
    }
}
</script>

<style scoped lang="scss">
.stream-card {
    overflow: hidden;
    border-radius: 24rpx;
    box-sizing: border-box;
    background-color: #fff;
    position: relative;
    width: 100%;

    image {
        width: 100%;
        height: 408rpx;
    }

    .card-tag {
        position: absolute;
        top: 0;
        left: 0;
        border-top-left-radius: 24rpx;
        border-bottom-right-radius: 24rpx;
        background: rgba(0, 0, 0, 0.4);
        padding: 10rpx 16rpx;
        display: flex;
        align-items: center;
        .tag-icon {
            width: 28rpx;
            height: 28rpx;
            margin-right: 8rpx;
        }

        .tag-name {
            font-size: 24rpx;
            color: #fff;
        }
    }

    .card-content {
        padding: 16rpx;
        box-sizing: border-box;

        .content-name {
            font-size: 32rpx;
            font-weight: bold;
            margin-bottom: 8rpx;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .content-time {
            font-size: 28rpx;
        }
    }
}
</style>