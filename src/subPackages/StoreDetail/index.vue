<template>
    <view class="store-detail-page">

        <!-- 店铺头部信息 v-if="storeInfo" -->
        <view class="store-header">
            <view class="store-info-card">
                <view class="store-avatar-container">
                   <image class="store-avatar" :src="storeInfo?.storeAvatar || defaultAvatar" mode="aspectFit" :lazy-load="true"></image>
                </view>

                <view class="store-info">
                    <view class="store-name">{{ storeInfo?.storeName || "店铺名称店铺名称店铺名称" }}</view>
                    <view class="store-product-count">{{ productCount }}件商品</view>
                </view>
            </view>
        </view>

        <!-- 标签页 -->
        <van-tabs v-model:active="activeTab" @change="handleTabChange" sticky offset-top="88">
            <van-tab title="商品" name="goods">
                <!-- 商品列表 -->
                <scroll-view class="goods-scroll" scroll-y @scrolltolower="handleLoadMore" refresher-enabled
                    :refresher-triggered="refreshing" @refresherrefresh="handleRefresh">
                    <view class="goods-box" v-if="goodsList.length > 0">
                        <OtcBanner :goodsList="goodsList" />
                    </view>
                    <view class="empty-container" v-else-if="!goodsLoading">
                        <van-empty description="暂无商品" />
                    </view>
                    <view class="loading-container" v-if="goodsLoading && goodsList.length === 0">
                        <van-loading size="18px">加载中...</van-loading>
                    </view>
                    <view class="load-more" v-if="goodsList.length > 0 && !hasMore">
                        <text>没有更多了</text>
                    </view>
                </scroll-view>
            </van-tab>
            <van-tab title="相关资质" name="qualification">
                <!-- 相关资质 -->
                <scroll-view class="qualification-scroll" scroll-y>
                    <view class="qualification-list" v-if="certImagesList.length > 0">
                        <view class="qualification-item" v-for="(image, index) in certImagesList" :key="index"
                            @click="handleImagePreview(image, index)">
                            <van-image :src="image" fit="cover" width="100%" height="400rpx" radius="8rpx" />
                        </view>
                    </view>
                    <view class="empty-container" v-else-if="!storeLoading">
                        <van-empty description="暂无相关资质" />
                    </view>
                </scroll-view>
            </van-tab>
        </van-tabs>
    </view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { onLoad, onPullDownRefresh } from "@dcloudio/uni-app";
import OtcBanner from "@/pages/Home/components/OtcBanner/index.vue";
import useStoreInfo from "./hooks/useStoreInfo";
import useGoodsList from "./hooks/useGoodsList";

// 默认头像 - 如果不存在，使用占位图
const defaultAvatar = "/static/images/user/userHomeBg.png";
const activeTab = ref<string>("goods");
const refreshing = ref<boolean>(false);
const supplierId = ref<string>("");

const { storeInfo, loading: storeLoading, fetchStoreInfo } = useStoreInfo();
const {
    goodsList,
    loading: goodsLoading,
    hasMore,
    loadMore,
    resetList,
} = useGoodsList(computed(() => supplierId.value));

// 商品数量
const productCount = computed(() => {
    return storeInfo.value?.storeProductCount || goodsList.value.length || 0;
});

// 证件照列表
const certImagesList = computed(() => {
    if (storeInfo.value?.storeCertImagesList && storeInfo.value.storeCertImagesList.length > 0) {
        return storeInfo.value.storeCertImagesList;
    }
    if (storeInfo.value?.storeCertImages) {
        return storeInfo.value.storeCertImages.split(",").filter((img) => img.trim());
    }
    return [];
});

// 标签页切换
const handleTabChange = (name: string) => {
    activeTab.value = name;
};

// 返回
const handleBack = () => {
    uni.navigateBack();
};

// 加载更多
const handleLoadMore = () => {
    if (!goodsLoading.value && hasMore.value) {
        loadMore();
    }
};

// 下拉刷新
const handleRefresh = async () => {
    refreshing.value = true;
    try {
        await Promise.all([
            fetchStoreInfo(Number(supplierId.value)),
            resetList(),
        ]);
    } finally {
        refreshing.value = false;
    }
};

// 图片预览
const handleImagePreview = (current: string, index: number) => {
    uni.previewImage({
        urls: certImagesList.value,
        current: current,
    });
};

// 页面加载
onLoad((options: any) => {
    const id = options.supplierId;
    if (id) {
        supplierId.value = id;
        fetchStoreInfo(Number(id));
        resetList();
    } else {
        uni.showToast({
            title: "参数错误",
            icon: "none",
        });
        setTimeout(() => {
            handleBack();
        }, 1500);
    }
});

// 下拉刷新
onPullDownRefresh(async () => {
    await handleRefresh();
    uni.stopPullDownRefresh();
});
</script>

<style scoped lang="scss">
.store-detail-page {
    min-height: 100vh;
    box-sizing: border-box;
    padding-top: 24rpx;
    background-color: #f8f8f8;
}

.store-header {
    margin: 0 auto;
    width: 702rpx;
    padding: 24rpx 20rpx;
    background-color: #FFFFFF;
    margin-bottom: 40rpx;
    border-radius: 24rpx;
    box-sizing: border-box;
}

.store-info-card {
    display: flex;
    align-items: center;
    padding: 20rpx;
    background-color: #fff;
    border-radius: 16rpx;
}

.store-avatar-container {
    width: 126rpx;
    height: 126rpx;
    border-radius: 24rpx;
    overflow: hidden;
    box-sizing: border-box;
    margin-right: 16rpx;

    .store-avatar {
        width: 126rpx;
        height: 126rpx;
        border-radius: 24rpx;
        overflow: hidden;
        box-sizing: border-box;
    }
}


.store-info {
    flex: 1;
    padding:14rpx 0;
    box-sizing: border-box;
}

.store-name {
    height: 40rpx;
    font-family: PingFang SC, PingFang SC;
    font-weight: bold;
    font-size: 32rpx;
    color: #333333;
    line-height: 40rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
    margin-bottom: 16rpx;
}

.store-product-count {
    height: 40rpx;
    font-family: PingFang SC, PingFang SC;
    font-weight: 400;
    font-size: 28rpx;
    color: #666666;
    line-height: 40rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
}

.goods-scroll,
.qualification-scroll {
    height: calc(100vh - 200rpx);
}

.goods-box {
    padding: 20rpx;
    box-sizing: border-box;
}

.qualification-list {
    padding: 20rpx;
}

.qualification-item {
    margin-bottom: 20rpx;
    background-color: #fff;
    border-radius: 16rpx;
    overflow: hidden;
}

.empty-container,
.loading-container {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 100rpx 0;
}

.load-more {
    text-align: center;
    padding: 40rpx 0;
    color: #999;
    font-size: 24rpx;
}
</style>
