<template>
    <view class="intagral-warp" :style="customStyle">
        <text class="content-num" :style="priceStyle">{{ props.skuInfo.exchangePoints || 0 }}</text>
        <text class="content-text" :style="pricePreStyle">积分</text>
        <template v-if="_price>0" >
            <text class="warp-icon" :style="pricePreStyle">+</text>
            <text class="price-icon" :style="pricePreStyle">￥</text>
            <text class="price-num" :style="priceStyle">{{ priceStr }}</text>
            <view class="price-icon" :style="pricePreStyle">{{ remainderStr }}元</view>
        </template>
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
    pricePreFontSize?: number | string,
	customPrePriceStyle?: StyleValue,
}
const props = withDefaults(defineProps<Props>(), {
    skuInfo:()=>({}),
    customStyle:'',
    numFontSize: 40,
    customPriceStyle:'',
    pricePreFontSize:24,
	customPrePriceStyle:'',
    isCut: true,
	remainder: 2,
})
const _price = computed<number>(() => {
	let price = props.skuInfo?.exchangePrice || 0
    let result = props.isCut ? price / 100 : price
	return result.toFixed(props.remainder)
})
const priceStr = computed(() => {
    const str = _price.value.toString()
    const index = str.indexOf('.')
    if (index > -1) {
        return str.substring(0, index)
    }
    return str
})
const remainderStr = computed(() => {
    const str = _price.value.toString()
    const index = str.indexOf('.')
    if (index > -1) {
        return '.'+str.substring(index + 1)
    }
    return ''
})
const priceStyle = computed<StyleValue>(() => {
	return [
		{
			fontSize: isNumber(props.numFontSize) ? `${props.numFontSize}rpx` : props.numFontSize,
		},
		props.customPriceStyle,
	]
})
const pricePreStyle = computed<StyleValue>(() => {
	return [
		{
			fontSize: isNumber(props.pricePreFontSize) ? `${props.pricePreFontSize}rpx` : props.pricePreFontSize,
		},
		props.customPrePriceStyle,
	]
})
</script>

<style scoped lang="scss">
.intagral-warp {
    color: var(--error-color);
    margin-right: 20rpx;
    font-size: 24rpx;
    font-weight: bold;
    display: flex;
    align-items: baseline;

    text {
        display: inline-block;
    }

    .price-num,.content-num {
        word-break: break-all;
        font-size: 40rpx;
    }
}
</style>