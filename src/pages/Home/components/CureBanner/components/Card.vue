<template>
    <view class="card-warp" :style="customStyle"
        @click="jumpToUrl('GoodsDetail', { id: cardInfo.id, type: cardInfo.type, placeOrder })">
        <view class="header-box" :style="imgBoxStyle">
            <view class="type" v-if="cardInfo.cateName">
                {{ cardInfo.cateName }}
            </view>
            <MaskBanner v-if="curGoodsInfo.availStocks == 0" :is-use-type-mask="true" type="stock"></MaskBanner>
            <van-image fit="contain" :width="isNumber(imgWidth) ? `${imgWidth}rpx` : imgWidth"
                :height="isNumber(imgHeight) ? `${imgHeight}rpx` : imgHeight" :src="cardInfo.firstImg"
                :lazy-load="true" />
        </view>
        <view class="content-box">
            <GoodsTitle :state="cardInfo" :custom-style="{ fontSize: '28rpx' }"></GoodsTitle>
        </view>
        <view class="footer-box">
            <PriceContent :sku-info="curGoodsInfo" :is-use-slot="true"></PriceContent>
            <view class="sale" v-if="systemStore.isProductSalesDisplay">已售<text>{{ saleCount }}</text></view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, computed, type StyleValue } from "vue";
import MaskBanner from "@/components/MaskBanner/index.vue";
import { useCommon } from "@/hooks";
import GoodsTitle from "@/components/GoodsTitle.vue";
import PriceContent from "@/pages/Category/components/PriceContent.vue";
import { isNumber, isNullOrUnDef } from "@/utils/isUtils";
import { saleComputedSum, filterSkuMin,genSaleCount } from "@/utils/commonUtils";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";

type Props = { cardInfo: any, customStyle: StyleValue, imgHeight: string | number, imgWidth: string | number, placeOrder?: string, }
const { jumpToUrl } = useCommon()
const props = withDefaults(defineProps<Props>(),
    { cardInfo: () => ({}), customStyle: () => ({}), imgWidth: '320rpx', imgHeight: '320rpx', placeOrder: '', }
);
const systemStore = useSystemStoreWithoutSetup();

const imgBoxStyle = computed(() => {
    return {
        width: isNumber(props.imgWidth) ? `${props.imgWidth}rpx` : props.imgWidth,
        height: isNumber(props.imgHeight) ? `${props.imgHeight}rpx` : props.imgHeight,
    };
});
const saleCount = computed<string>(() => {
    const sumCount = genSaleCount(props.cardInfo?.appletProductSpecDTOList || [])
    return saleComputedSum(sumCount)
})
const curGoodsInfo = computed(() => {
    const skuList = props.cardInfo?.appletProductSpecDTOList || [];
    const minSkuInfo = filterSkuMin(skuList);
    return {
        ...minSkuInfo,
        availStocks: minSkuInfo?.availStocks || 0,
        price: minSkuInfo?.price || 0,
        upper: minSkuInfo?.upper || 1,
    };
});
</script>

<style scoped lang="scss">
@import '@/static/css/fonts.scss';
.card-warp {
    box-sizing: border-box;
    width: 100%;

    .header-box {
        position: relative;

        .type {
            position: absolute;
            left: 0;
            top: 0;
            border-top-left-radius: 20rpx;
            border-bottom-right-radius: 20rpx;
            padding: 8rpx 16rpx;
            color: #fff;
            background-color: var(--primary-color);
            font-size: 24rpx;
            z-index: 1;
        }
    }

    .content-box {
        padding: 12rpx 0 16rpx 0;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 28rpx;
        font-weight: bold;
    }

    .footer-box {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 20rpx;
        .sale {
            word-break: break-all;
            color: #999;
            text{
                font-family: "DINPro";
            }
        }
    }
}
</style>