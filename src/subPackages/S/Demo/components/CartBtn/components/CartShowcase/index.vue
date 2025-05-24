<template>
    <view v-if='recommendProductInfoRef.id' class="recommendProductWrapper" @click.stop="clickRecommendProductHandler">
        <img :src="recommendProductInfoRef.imgSrc" alt="">
        <p class="product-title">{{ recommendProductInfoRef.title }}</p>
        <view class="amount-wrapper">
            <view v-if="recommendProductInfoRef.productType == 1">
                <text>￥</text>
                <text class="amount">{{ recommendProductInfoRef.price / 100 }}</text>
            </view>
            <view v-else>
                <text class="amount">积分兑换</text>
            </view>
            <p v-if="recommendProductInfoRef.isActvity" class='actvity'>抢</p>
        </view>
    </view>
</template>
<script setup lang="ts">
import { watch } from 'vue';
import { useRecommendProduct } from './hooks/useRecommendProduct';
import { useComment } from '../../../CourseCommentWrapper/hooks/useComment';
import { isArray } from '@/utils/isUtils';
import { CommentTypeEnum } from '@/services/api/S/comments';
import { useStorePopup } from '@/subPackages/S/Demo/hooks/useStorePopup';
import { convertIntegralType } from '@/utils/S/storeUtils';

const { storePopupRef } = useStorePopup()
const { recommendProductInfoRef, checkRecommendProduct } = useRecommendProduct()
const { eventsPoolListRef } = useComment()

function clickRecommendProductHandler() {
    storePopupRef.value.jumpPage("GoodsDetail", {
        id: recommendProductInfoRef.value.id,
        isIntegral: convertIntegralType(recommendProductInfoRef.value.productType),
    })
}
</script>
<style lang="scss" scoped>
$wrapper-width :100px;

.recommendProductWrapper {
    cursor: pointer;
    border-radius: 16rpx;
    background: #FFFFFF;
    padding: 8rpx;
    width: $wrapper-width;

    image {
        border-radius: 16rpx;
        width: $wrapper-width;
        height: 214rpx;
        object-fit: contain;
    }

    .product-title {
        color: #333333;
        line-height: 22rpx;
        font-size: 26rpx;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin: 8rpx 0px;
        width: $wrapper-width;
    }

    .amount-wrapper {
        background: url("@/static/images/cart/cartBg.png");
        background-size: 100% 100%;
        color: #fff;
        height: 48rpx;
        width: $wrapper-width;
        border-radius: 8rpx;
        line-height: 48rpx;
        font-size: 20rpx;
        padding: 0px 16rpx;
        box-sizing: border-box;
        display: flex;
        justify-content: space-between;

        .amount {
            font-size: 26rpx;
            flex: 1
        }

        .actvity {
            font-size: 20rpx;
        }
    }
}
</style>