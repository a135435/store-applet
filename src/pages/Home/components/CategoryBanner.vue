<template>
    <view class="cate-banner">
        <view class="cate-list">
            <view class="cate-item" v-for="item in categoryList" :key="item.id" @click="handleNav('store',item)">
                <image :src="item.img" mode="aspectFill"></image>
                <view class="cate-name text-ellipsis">{{ item.name }}</view>
            </view>
        </view>
        <view class="card-list">
            <view class="card-item" @click="handleNav(item.key)" :style="{ 'background-image': `url(${item.bgUrl})` }"
                v-for="(item, index) in cardList" :key="item.key">
                <view class="card-left">
                    <view class="card-line" :style="{backgroundColor:item.color}"></view>
                    <view class="card-title">{{ item.name }}</view>
                    <view class="card-desc">{{ item.subName }}</view>
                </view>
                <image :src="item.icon" mode="widthFix"></image>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import type { Pannel,PannelKeys } from "../hooks/useCategoryData";
const props = withDefaults(
    defineProps<{
        categoryList: any[];
        cardList: Pannel[];
    }>(),
    {
        categoryList: () => [],
        cardList: () => [],
    }
);

const handleNav = (key:PannelKeys,item?: object) => {
    const params = {};
    const urlMap:Record<PannelKeys,RouteName.Cate|RouteName.Therapy> = {
      'store':RouteName.Cate,
      'cure':RouteName.Therapy
    }
    if(item){
        for (const key in item) {
           params[key] = item[key];
        }
    }
    navigateTo({
        url:urlMap[key],
        props: params,
    });
};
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
            box-sizing: border-box;
            padding: 20rpx;
            width: calc(100% / 2.1);
            display: flex;
            justify-content: space-between;
            align-items: center;
            background-repeat: no-repeat;
            background-size:100% 100%;

            .card-left {
                position: relative;
                margin-right: 10rpx;
                .card-line{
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
            image{
                width: 120rpx;
            }
        }
    }
}
</style>
