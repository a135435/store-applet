<template>
    <view class="home-container">
        <view class="header-search-box" :style="customStyle">
            <view class="search-box" :style="{ height: `${rectInfo.rectbtnHeight}px` }">
                <image class="customer-icon" :src="customerIcon" mode="aspectFit"></image>
                <view class="search-input" @click="jumpSearch">
                    <image class="customer-icon" :src="searchIcon" mode="aspectFit"></image>
                    <input type="text" readonly placeholder-style="font-size:16px !important;" placeholder="商品名称" />
                </view>
            </view>
        </view>
        <view class="content-warp">
            <swiper class="warp-swiper" circular :indicator-dots="true" indicator-active-color='#fff' :autoplay="false"
                :interval="3000">
                <swiper-item v-for="(item, index) in swiperData" :key="item.id">
                    <view class="swiper-item">
                        <image :src="item.path" mode="aspectFill"></image>
                    </view>
                </swiper-item>
            </swiper>
            <view class="warp-category">
                <BannerContainer :is-show-title="false">
                    <CategoryBanner :card-list="catePannelData" :category-list="categoryData" />
                </BannerContainer>
            </view>
            <view class="warp-server">
                <BannerContainer title="健康服务">
                    <ServerBanner :list="serverData" />
                </BannerContainer>
            </view>
            <view class="warp-cure">
                <BannerContainer title="健康疗法">
                    <CureBanner :list="cureData" />
                </BannerContainer>
            </view>
            <view class="wrap-cure-btn">
                <text>查看更多疗法</text>
                <van-icon name="arrow" size="40rpx" color="#C9CDD4" />
            </view>
            <view class="warp-otc">
                <BannerContainer :is-show-title="false">
                    <OtcBanner :list="otcData" />
                </BannerContainer>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import CategoryBanner from "./components/CategoryBanner.vue";
import BannerContainer from "./components/BannerContainer.vue";
import ServerBanner from "./components/ServerBanner.vue";
import CureBanner from "./components/CureBanner/index.vue";
import OtcBanner from "./components/OtcBanner.vue";
import { useSearch, useCategoryData, useCureData, useOtcData, useServerData, useSwiperData } from "./hooks";
import customerIcon from "@/static/images/home/customer.png";
import searchIcon from "@/static/images/home/search.png";
const { customStyle, jumpSearch, rectInfo } = useSearch()
const { categoryData, catePannelData } = useCategoryData()
const { cureData } = useCureData()
const { otcData } = useOtcData()
const { serverData } = useServerData()
const { swiperData } = useSwiperData()
</script>

<style scoped lang="scss">
$banner-radius:20rpx;
.home-container {
    height: 100vh;
    width: 100vw;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    background-image: linear-gradient(180deg, #4bb0ff 20%, #F8F8F8 80%);

    .header-search-box {
        width: 100vw;
        box-sizing: border-box;

        .search-box {
            width: 100%;
            display: flex;
            align-items: center;

            .customer-icon {
                width: 50rpx;
                height: 50rpx;
                margin-right: 20rpx;
            }

            .search-input {
                flex: 1;
                height: 100%;
                border-radius: 45rpx;
                box-sizing: border-box;
                display: flex;
                align-items: center;
                padding: 20rpx;
                background-color: #fff;

                image {
                    width: 30rpx;
                    height: 30rpx;
                    margin-right: 10rpx;
                }
            }
        }
    }

    .content-warp {
        padding: 20rpx;
        box-sizing: border-box;
        flex: 1;
        overflow-y: scroll;
        box-sizing: border-box;

        .warp-swiper {
            width: 100%;
            height: 300rpx;

            .swiper-item {
                width: 100%;
                height: 100%;

                image {
                    border-radius: $banner-radius;
                    width: 100%;
                    height: 100%;
                }
            }

        }

        .warp-category,
        .warp-server,
        .warp-cure,
        .wrap-cure-btn,
        .warp-otc {
            margin-top: 20rpx;
        }

        .wrap-cure-btn {
            border-radius: $banner-radius;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 20rpx;
            background-color: #fff;

            text {
                font-size: 30rpx;
            }
        }
    }
}
:deep(.van-image__img) {
	border-radius: $banner-radius;
}
</style>