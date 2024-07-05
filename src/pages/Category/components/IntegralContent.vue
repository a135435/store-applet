<template>
    <view class="intagral-warp">
        <view class="warp-content">
            <text class="content-num" :style="priceStyle">{{ props.skuInfo.exchangePoints }}</text>
            <text class="content-text">积分</text>
        </view>
        <view class="warp-icon" v-if="_price>0">+</view>
        <view class="warp-price" v-if="_price>0">
            <text class="price-icon">￥</text>
            <text class="price-num" :style="priceStyle">{{ _price.toFixed(props.remainder) }}</text>
        </view>
    </view>
</template>

<script setup lang="ts">
import { computed, type StyleValue } from "vue"
import { isNumber } from "@/utils/isUtils";
interface Props {
    customStyle?: StyleValue,
    //价格字体大小
	numFontSize: number | string,
    customPriceStyle?: StyleValue,
    skuInfo:any,
    //是否分转元
    isCut:boolean,
    // 保留小数位数
    remainder: number,
}
const props = withDefaults(defineProps<Props>(), {
    skuInfo:()=>({}),
    customStyle:'',
    numFontSize: 40,
    customPriceStyle:'',
    isCut: true,
	remainder: 2,
})
const _price = computed<number>(() => {
	let price = props.skuInfo?.exchangePrice || 0
    console.log(props.skuInfo,'====sku====');
	return props.isCut ? price / 100 : price
})
const priceStyle = computed<StyleValue>(() => {
	return [
		{
			fontSize: isNumber(props.numFontSize) ? `${props.numFontSize}rpx` : props.numFontSize,
		},
		props.customPriceStyle,
	]
})
</script>

<style scoped lang="scss">
.intagral-warp {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    color: var(--primary-color);
    margin-right: 20rpx;
    font-size: 24rpx;

    text {
        display: inline-block;
    }

    .price-icon,
    .warp-icon,
    .content-text {
        padding-top: 4rpx;
    }

    .warp-content {}

    .warp-icon {}

    .warp-price {
    }
    .price-num,.content-num {
        word-break: break-all;
        font-size: 40rpx;
        font-weight: bold;
    }
}
</style>