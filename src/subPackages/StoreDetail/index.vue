<template>
    <view class="store-detail-page">
        <!-- 店铺头部信息 - 固定不滚动 -->
        <view class="store-header">
            <view class="store-info-card">
                <view class="store-avatar-container">
                    <image class="store-avatar" :src="storeInfo?.storeAvatar || defaultAvatar" mode="aspectFill"
                        :lazy-load="true"></image>
                </view>

                <view class="store-info">
                    <view class="store-name">{{ storeInfo?.storeName || "店铺名称" }}</view>
                    <view class="store-product-count">{{ productCount }}件商品</view>
                </view>
            </view>
        </view>

        <!-- 标签页和内容区域 -->
        <view class="content-wrapper">
            <!-- 标签页 -->
            <van-tabs color="#4DA4FF" title-active-color="#333333" title-inactive-color="#666666" line-height="6rpx"
                line-width="28rpx" v-model:active="activeTab" @change="handleTabChange" sticky offset-top="0">
                <van-tab title="商品" name="goods">
                    <!-- 商品列表 -->
                    <scroll-view class="goods-scroll" scroll-y @scrolltolower="handleLoadMore" refresher-enabled
                        :refresher-triggered="refreshing" @refresherrefresh="handleRefresh" :style="scrollViewStyle">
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
                    <scroll-view class="qualification-scroll" scroll-y :style="scrollViewStyle">
                        <view class="qualification-list" v-if="certImagesList.length > 0">
                            <view class="qualification-item" v-for="(image, index) in certImagesList" :key="index"
                                @click="handleImagePreview(image, index)">
                                <image class="qualification-image" :src="image" mode="widthFix" :lazy-load="true" />
                            </view>
                        </view>
                        <view class="empty-container" v-else-if="!storeLoading">
                            <van-empty description="暂无相关资质" />
                        </view>
                    </scroll-view>
                </van-tab>
            </van-tabs>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { onLoad, onPullDownRefresh } from "@dcloudio/uni-app";
import OtcBanner from "./components/OtcBanner/index.vue";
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
    return storeInfo.value?.supplierProductCount  || 0;
});

// 计算 scroll-view 的高度
// store-header 高度约 214rpx (24+24*2+126+40+20*2)
// tabs 高度约 88rpx
const scrollViewStyle = computed(() => {
    return {
        height: 'calc(100vh - 214rpx - 88rpx)'
    };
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
            fetchStoreInfo(supplierId.value),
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
        fetchStoreInfo(id);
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
    height: 100vh;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    background-color: #f8f8f8;
    overflow: hidden;
}

.store-header {
    flex-shrink: 0;
    margin: 24rpx auto 0;
    width: 702rpx;
    padding: 24rpx 20rpx;
    background-color: #FFFFFF;
    margin-bottom: 40rpx;
    box-sizing: border-box;
    z-index: 10;
    border-radius: 24rpx;

}

.content-wrapper {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-height: 0;
}

.store-info-card {
    display: flex;
    align-items: center;
    padding: 20rpx;
    background-color: #fff;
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
    padding: 14rpx 0;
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

// 确保 van-tabs 内容区域有高度
:deep(.van-tabs) {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-height: 0;

}

// 标签页左对齐
:deep(.van-tabs__scroll) {
    background-color: #f8f8f8 !important;
}

:deep(.van-tabs__nav) {
    justify-content: flex-start !important;
}

:deep(.van-tab) {
    flex: 0 0 auto !important;
    text-align: left !important;
    padding: 0 20rpx !important;
    font-size: 32rpx !important;
    color: #666666 !important;
    padding:0 24rpx !important;
    &.van-tab--active{
        font-weight: bold;
        font-size: 32rpx;
        color: #333333;

    }

}

:deep(.van-tabs__content) {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-height: 0;
}

:deep(.van-tabs__track) {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-height: 0;
}

:deep(.van-tab__panel) {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-height: 0;
    height: 100%;
}

.goods-scroll,
.qualification-scroll {
    flex: 1;
    width: 100%;
    height: 100%;
}

.goods-box {
    padding: 20rpx;
    box-sizing: border-box;
    /* 底部安全区域适配 - 滚动时底部内容不被遮挡 */
    padding-bottom: calc(20rpx + constant(safe-area-inset-bottom)); /* 兼容 IOS<11.2 */
    padding-bottom: calc(20rpx + env(safe-area-inset-bottom)); /* 兼容 IOS>11.2 */
}

.qualification-list {
    padding: 26rpx 26rpx;
    /* 底部安全区域适配 - 滚动时底部内容不被遮挡 */
    padding-bottom: calc(26rpx + constant(safe-area-inset-bottom)); /* 兼容 IOS<11.2 */
    padding-bottom: calc(26rpx + env(safe-area-inset-bottom)); /* 兼容 IOS>11.2 */
}

.qualification-item {
    background-color: #fff;
    
    &:first-child {
        border-top-left-radius: 24rpx;
        border-top-right-radius: 24rpx;
    }
    
    &:last-child {
        border-bottom-left-radius: 24rpx;
        border-bottom-right-radius: 24rpx;
    }
}

.qualification-image {
    width: 100%;
    display: block;
}

.qualification-item:first-child .qualification-image {
    border-top-left-radius: 24rpx;
    border-top-right-radius: 24rpx;
}

.qualification-item:last-child .qualification-image {
    border-bottom-left-radius: 24rpx;
    border-bottom-right-radius: 24rpx;
}

.empty-container,
.loading-container {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 100rpx 0;
    /* 底部安全区域适配 - 确保空状态内容不被遮挡 */
    padding-bottom: calc(100rpx + constant(safe-area-inset-bottom)); /* 兼容 IOS<11.2 */
    padding-bottom: calc(100rpx + env(safe-area-inset-bottom)); /* 兼容 IOS>11.2 */
}

.load-more {
    text-align: center;
    padding: 40rpx 0;
    color: #999;
    font-size: 24rpx;
    /* 底部安全区域适配 - 确保"没有更多了"文字不被遮挡 */
    padding-bottom: calc(40rpx + constant(safe-area-inset-bottom)); /* 兼容 IOS<11.2 */
    padding-bottom: calc(40rpx + env(safe-area-inset-bottom)); /* 兼容 IOS>11.2 */
}
</style>
