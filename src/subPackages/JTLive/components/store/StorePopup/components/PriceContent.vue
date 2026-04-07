<!--
 * @module components/store/StorePopup/components/PriceContent.vue
 * @description PriceContent 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * PriceContent 功能组件
 -->
<template>
	<view class="shop-price">
		<text class="price-prefix" v-if="isPrefix">{{ prefix }}</text>
		<text class="price-icon">￥</text>
		<text class="price-warp" :style="priceStyle" v-if="isAutoComputed">
			<template v-if="priceInfo.max > 0">
				{{ `${priceInfo.min.toFixed(remainder)}~${priceInfo.max.toFixed(remainder)}` }}
			</template>
			<template v-else>
				{{ priceInfo.min.toFixed(remainder) }}
			</template>
		</text>
		<template v-else>
			<view class="price-warp" :style="priceStyle">
				{{ priceStr }}
			</view>
			<view class="price-icon" :style="pricePreStyle">{{ remainderStr }}</view>
		</template>
		<text class="price-suffix" v-if="isSuffix">{{ suffix }}</text>
	</view>
</template>

<script setup lang="ts">
import { isNumber } from "@/utils/isUtils";
import { computed, type StyleValue } from "vue"
interface Info {
	max: number;
	min: number;
}
const props = withDefaults(defineProps<{
	//规格信息
	skuInfo?: any;
	//自定义插槽默认值的样式
	customSlotDefaultStyle?: StyleValue;
	//规格列表 用于自动计算价格
	appletProductSpecDTOList: any[],
	//自定义价格
	price?: number,
	//是否自动计算价格 多规格显示最小~最大的价格区间
	isAutoComputed?: boolean,
	//是否分转为元
	isCut: boolean,
	//保留小数点
	remainder: number,
	//价格字体大小
	priceFontSize: number | string,
	ricePreFontSize?: number | string,
	customPriceStyle?: StyleValue,
	customPrePriceStyle?: StyleValue,
	//价格后缀
	suffix: string,
	isSuffix: boolean,
	//前缀
	isPrefix: boolean,
	prefix?: string,
	//自动计算获取的价格key
	priceKey?: 'price' | 'minPrice',
}>(), {
	skuInfo: () => ({}),
	customSlotDefaultStyle: '',
	customPriceStyle: '',
	appletProductSpecDTOList: () => ([]),
	price: 0,
	isAutoComputed: false,
	isCut: true,
	remainder: 2,
	priceFontSize: 40,
	pricePreFontSize: 22,
	customPrePriceStyle: '',
	suffix: '起',
	isSuffix: false,
	isPrefix: false,
	prefix: "直播价",
	usePriceSlot: false,
	priceKey: 'price'
})
const priceInfo = computed<Info>(() => {
	const priceList: number[] = props.appletProductSpecDTOList?.map(item => item.price) || []
	const result = {
		max: 0,
		min: 0
	}
	if (props.appletProductSpecDTOList && props.appletProductSpecDTOList.length) {
		if (props.appletProductSpecDTOList.length > 1) {
			result.max = Math.max(...priceList)
		}
		result.min = Math.min(...priceList)
		if (props.isCut) {
			result.max = result.max / 100
			result.min = result.min / 100
		}
	}
	return result
})
const _price = computed<number>(() => {
	let price = props.skuInfo[props.priceKey] || props.price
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
		return '.' + str.substring(index + 1)
	}
	return ''
})

const priceStyle = computed<StyleValue>(() => {
	return [
		{
			fontSize: isNumber(props.priceFontSize) ? `${props.priceFontSize}rpx` : props.priceFontSize,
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

<style lang="scss" scoped>
.shop-price {
	display: flex;
	align-items: baseline;
	color: var(--error-color);
	margin-right: 20rpx;
	font-size: 22rpx;
	flex-wrap: wrap;

	.price-prefix {
		padding: 4rpx 8rpx 0 0;
	}

	.price-icon,
	.price-warp {
		display: inline-block;
	}

	.price-warp {
		word-break: break-all;
		font-size: 40rpx;
		font-weight: bold;
	}

	.price-suffix {
		color: #000;
	}
}
</style>