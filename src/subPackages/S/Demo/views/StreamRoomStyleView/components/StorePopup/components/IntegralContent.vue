<template>
    <div class="intagral-warp">
        <span class="price-prefix" v-if="isPrefix">{{ prefix }}</span>
        <span class="content-num" :style="priceStyle">{{ props.skuInfo.exchangePoints || 0 }}</span>
        <span class="content-span" :style="pricePreStyle">积分</span>
        <template v-if="_price>0">
            <span class="warp-icon" :style="pricePreStyle">+</span>
            <span class="price-icon" :style="pricePreStyle">￥</span>
            <span class="price-num" :style="priceStyle">{{ priceStr }}</span>
            <div class="price-icon" :style="pricePreStyle">{{ remainderStr }}元</div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed, type StyleValue } from "vue"
import { isNumber } from "@/utils/isUtils";
interface Props {
    //价格字体大小
	numFontSize: number | string,
    customPriceStyle?: StyleValue,
    skuInfo:any,
    //是否分转元
    isCut:boolean,
    // 保留小数位数
    remainder: number,
    prefix?: string,
    isPrefix?: boolean,
    pricePreFontSize?: number | string,
	customPrePriceStyle?: StyleValue,
}
const props = withDefaults(defineProps<Props>(), {
    skuInfo:()=>({}),
    numFontSize: 20,
    customPriceStyle:'',
    pricePreFontSize:12,
	customPrePriceStyle:'',
    isCut: true,
	remainder: 2,
    prefix:'',
    isPrefix:false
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
			fontSize: isNumber(props.numFontSize) ? `${props.numFontSize}px` : props.numFontSize,
		},
		props.customPriceStyle,
	]
})
const pricePreStyle = computed<StyleValue>(() => {
	return [
		{
			fontSize: isNumber(props.pricePreFontSize) ? `${props.pricePreFontSize}px` : props.pricePreFontSize,
		},
		props.customPrePriceStyle,
	]
})
</script>

<style scoped lang="less">
@import "@/styles/defaultVar.less";
.intagral-warp {
    color: @warning-color;
    margin-right: 10px;
    font-size: 12px;
    font-weight: bold;
    display: flex;
    align-items: baseline;

    span {
        display: inline-block;
    }

    .price-prefix{
        padding-right: 4px;
    }
    .price-num,.content-num {
        word-break: break-all;
        font-size: 20px;
    }
}
</style>