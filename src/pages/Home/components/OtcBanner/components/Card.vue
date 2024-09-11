<template>
    <view class="card-item" :style="customStyle"
        @click="jumpToUrl('GoodsDetail', { id: cardInfo.id, type: cardInfo.type, placeOrder })">
        <view class="header-box" :style="imgBoxStyle">
            <MaskBanner v-if="curGoodsInfo.availStocks == 0" :is-use-type-mask="true" type="stock"></MaskBanner>
            <van-image fit="contain" :width="isNumber(imgWidth) ? `${imgWidth}rpx` : imgWidth"
                :height="isNumber(imgHeight) ? `${imgHeight}rpx` : imgHeight" :src="cardInfo.firstImg"
                :lazy-load="true" />
        </view>
        <div class="card-footer">
            <view class="content-box">
                <GoodsTitle :state="cardInfo" :custom-style="{ fontSize: '28rpx' }"></GoodsTitle>
            </view>
            <view class="footer-box">
                <PriceContent :sku-info="curGoodsInfo" :price-font-size="32" />
                <view class="sale">已售<text>{{ saleCount }}</text></view>
            </view>
        </div>
    </view>
</template>

<script setup lang="ts">
import { computed, type StyleValue } from "vue";
import MaskBanner from "@/components/MaskBanner/index.vue";
import GoodsTitle from "@/pages/Category/goodsDetail/components/GoodsTitle.vue";
import PriceContent from "@/pages/Category/components/PriceContent.vue";
import { saleComputedSum, genSaleCount, contrastMinPriceSku } from "@/utils/commonUtils";
import { isNumber } from "@/utils/isUtils";
import { useCommon } from "@/hooks";
type Props = { cardInfo: any, customStyle: StyleValue, imgHeight: string | number, imgWidth: string | number, placeOrder?: string, }
const { jumpToUrl } = useCommon()
const props = withDefaults(defineProps<Props>(),
    { cardInfo: () => ({}), customStyle: () => ({}), imgWidth: '320rpx', imgHeight: '320rpx', placeOrder: '', }
);
const imgBoxStyle = computed(() => {
    return {
        width: isNumber(props.imgWidth) ? `${props.imgWidth}rpx` : props.imgWidth,
        height: isNumber(props.imgHeight) ? `${props.imgHeight}rpx` : props.imgHeight,
    };
});
const curGoodsInfo = computed(() => {
    const skuList = props.cardInfo?.appletProductSpecDTOList || [];
    const minSkuInfo = contrastMinPriceSku(skuList);
    return {
        ...minSkuInfo,
        availStocks: minSkuInfo?.availStocks || 0,
        price: minSkuInfo?.minPrice || 0,
        upper: minSkuInfo?.upper || 1,
    };
});
const saleCount = computed<string>(() => {
    const sumCount = genSaleCount(props.cardInfo?.appletProductSpecDTOList || [])
    return saleComputedSum(sumCount)
})
</script>
<style scoped lang="scss">
.card-item {
    box-sizing: border-box;
    width: 100%;

    .header-box {
        position: relative;
    }


    .card-footer {
        padding: 16rpx 16rpx 24rpx 16rpx;
        box-sizing: border-box;

        .content-box {
            margin-bottom: 16rpx;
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

                text {
                    font-family: "DINPro";
                }
            }
        }
    }
}
</style>