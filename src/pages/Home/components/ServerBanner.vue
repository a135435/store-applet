<template>
    <view class="card-list">
        <view class="card-item" @click="handleNav(item.key)" :style="{ 'background-image': `url(${item.bgUrl})` }" v-for="(item, index) in list"
            :key="item.key">
            <view class="card-left">
                <view class="card-title" :style="{ color: item.nameColor }">{{ item.name }}</view>
                <view class="card-desc" :style="{ color: item.subNameColor }">{{ item.subName }}</view>
            </view>
            <image :src="item.icon" mode="widthFix"></image>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { Server, ServerKeys } from '../hooks/useServerData'
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
const props = withDefaults(defineProps<{ list: Server[] }>(),
    {
        list: () => ([])
    }
);
const handleNav = (key: ServerKeys) => {
    switch (key) {
        case 'consult':
            console.log('用药咨询')
            break;
        case 'integral':
            uni.showToast({
                title: "开发中...",
                icon: 'none',
                mask: true
            })
            break;
        case 'perferentail':
            uni.showToast({
                title: "开发中...",
                icon: 'none',
                mask: true
            })
            break;
        case 'selfTest':
            uni.showToast({
                title: "开发中...",
                icon: 'none',
                mask: true
            })
            break;
        default:
            break;
    }
};
</script>

<style scoped lang="scss">
.card-list {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    box-sizing: border-box;
    justify-content: space-between;

    .card-item {
        box-sizing: border-box;
        padding: 20rpx;
        width: calc(100% / 2.1);
        display: flex;
        justify-content: space-between;
        align-items: center;
        background-repeat: no-repeat;
        background-size: 100% 100%;

        .card-left {
            margin-right: 10rpx;

            .card-title {
                margin-bottom: 20rpx;
                font-size: 30rpx;
                font-weight: bold;
            }

            .card-desc {
                color: #999;
                font-size: 24rpx;
            }
        }

        image {
            width: 120rpx;
        }

        // &:nth-child(odd) {
        //     margin-right: 20rpx;
        // }
        &:nth-child(1),
        &:nth-child(2) {
            margin-bottom: 20rpx;
        }
    }
}
</style>