<template>
    <view class="cate-banner">
        <view class="cate-list">
            <view class="cate-item" v-for="item in cateList" :key="item.id" @click="jumpToUrl('Cate', {id: item.id,name: item.name})">
                <image :src="item.iconPath" mode="aspectFill"></image>
                <view class="cate-name text-ellipsis">{{ item.name }}</view>
            </view>
        </view>
        <view class="card-list" v-if="isShowCard">
            <view class="card-item" @click="jumpToUrl(item.key)"  v-for="(item, index) in catePannelData" :key="item.key">
                <view class="card-warp">
                    <view class="card-left">
                        <view class="card-line" :style="{ backgroundColor: item.color }"></view>
                        <view class="card-title">{{ item.name }}</view>
                        <view class="card-desc">{{ item.subName }}</view>
                    </view>
                    <image :src="item.icon" mode="widthFix"></image>
                </view>
                <image class="bg-img" :src="item.bgUrl" mode="aspectFit"></image>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import cureIcon from "@/static/images/home/cure.png";
import storeIcon from "@/static/images/home/store.png";
import Group_cure from "@/static/images/home/Group_cure.png";
import Group_store from "@/static/images/home/Group_store.png";
import { useCommon } from "@/hooks";
import { useCateData } from "@/pages/Category/hooks";
const { jumpToUrl } = useCommon()
const { cateList, getCateList } = useCateData({
        type:1,
        isAll:false,
        spliceNum:8,
        isFilterShow:true
})
type PannelKeys = "Therapy" | "Cate";
interface Pannel {
    key: PannelKeys;
    name: string;
    subName: string;
    icon: string;
    bgUrl: string;
    color: 'rgba(52, 202, 143, 0.7)' | 'rgba(252, 154, 59, 0.7)';
}
const props = withDefaults(
    defineProps<{
        isShowCard: boolean;
    }>(),
    {
        isShowCard: true
    }
);
const catePannelData = ref<Pannel[]>([
    {
        key: 'Therapy',
        name: "健康疗法",
        subName: "养生抗衰",
        icon: cureIcon,
        bgUrl: Group_cure,
        color: 'rgba(52, 202, 143, 0.7)'
    },
    {
        key: 'Cate',
        name: "健康商城",
        subName: "好物不贵",
        icon: storeIcon,
        bgUrl: Group_store,
        color: 'rgba(252, 154, 59, 0.7)'
    },
]);
onMounted(() => {
    getCateList()
})
</script>

<style scoped lang="scss">
.cate-banner {
    width: 100%;
    box-sizing: border-box;

    .cate-list {
        display: flex;
        flex-wrap: wrap;

        .cate-item {
            width: calc(100% / 4);
            padding: 20rpx 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            margin-bottom: 20rpx;

            image {
                border-radius: 20rpx;
                width: 100rpx;
                height: 100rpx;
                margin-bottom: 10rpx;
            }

            .cate-name {
                font-size: 24rpx;
                color: #333;
                text-align: center;
                padding: 0 8rpx;
            }
        }
    }

    .card-list {
        margin-top: 30rpx;
        display: flex;
        justify-content: space-between;

        .card-item {
            position: relative;
            box-sizing: border-box;
            // width: calc(100% / 2.1);
            width: 320rpx;
            height: 160rpx;
            
            .card-warp{
                display: flex;
                padding: 20rpx;
                justify-content: space-between;
                align-items: center;
                width: 100%;
                height: 100%;
                position: absolute;
                box-sizing: border-box;
                left: 0;
                top: 0;
                z-index: 1;
                .card-left {
                    margin-right: 10rpx;
                    position: relative;
    
                    .card-line {
                        position: absolute;
                        left: 0rpx;
                        top: 30rpx;
                        border-radius: 40rpx;
                        width: 30rpx;
                        height: 13rpx;
                    }
    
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
            }
            .bg-img{
                width: 100%;
                height: 100%;
                position: absolute;
                left: 0;
                top: 0;
            }
        }
    }
}
</style>
