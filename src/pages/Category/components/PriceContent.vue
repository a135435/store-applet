<template>
	<slot v-if="isUseSlot">
		<!-- 默认显示规格的元/日 -->
		<view class="cure-price" :style="customSlotDefaultStyle">
			￥{{ curGoodsInfo.dailyCost.toFixed(remainder) }}元/日
		</view>
	</slot>
	<view class="shop-price" :style="customStyle" v-else>
		<text class="price-icon">￥</text>
		<text class="price-warp" :style="priceStyle" v-if="isAutoComputed">
			<template v-if="priceInfo.max > 0">
				{{ `${priceInfo.min.toFixed(remainder)}~${priceInfo.max.toFixed(remainder)}` }}
			</template>
			<template v-else>
				{{ priceInfo.min.toFixed(remainder) }}
			</template>
		</text>
		<text class="price-warp" :style="priceStyle" v-else>
			{{ _price.toFixed(remainder) }}
		</text>
		<text class="price-suffix" v-if="isSuffix">{{ suffix }}</text>
	</view>
</template>

<script setup lang="ts">
import { isNumber } from "@/utils/isUtils";
import { computed, type StyleValue } from "vue"
import { filterSkuMin } from "@/utils/commonUtils";
interface Info {
	max: number;
	min: number;
}
const props = withDefaults(defineProps<{
	//是否使用价格插槽
	isUseSlot?: boolean;
	//自定义插槽默认值的样式
	customSlotDefaultStyle?: StyleValue;
	customStyle?: StyleValue,
	//规格列表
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
	customPriceStyle?: StyleValue,
	//价格后缀
	suffix: string,
	isSuffix: boolean,
}>(), {
	customStyle: '',
	customSlotDefaultStyle:'',
	customPriceStyle:'',
	appletProductSpecDTOList: () => ([]),
	price: 0,
	isAutoComputed: true,
	isCut: true,
	remainder: 2,
	priceFontSize: 40,
	suffix: '起',
	isSuffix: false,
	usePriceSlot: false,
})
const curGoodsInfo = computed(() => {
	const skuList = props.appletProductSpecDTOList || [];
	const minSkuInfo = filterSkuMin(skuList);
	return {
		...minSkuInfo,
		dailyCost: props.isCut ? minSkuInfo.dailyCost / 100 : 0,
		availStocks: minSkuInfo?.availStocks || 0,
		price: minSkuInfo?.price || 0,
		upper: minSkuInfo?.upper || 1,
	};
});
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
	return props.isCut ? props.price / 100 : props.price
})

const priceStyle = computed<StyleValue>(() => {
	return [
		{
			fontSize: isNumber(props.priceFontSize) ? `${props.priceFontSize}rpx` : props.priceFontSize,
		},
		props.customPriceStyle,
	]
})
</script>

<style lang="scss" scoped>
.shop-price {
	display: flex;
	align-items: center;
	color: var(--primary-color);
	margin-right: 20rpx;
	font-size: 24rpx;

	.price-icon,
	.price-warp {
		display: inline-block;
	}

	.price-icon {
		padding-top: 4rpx;
	}


	.price-warp {
		word-break: break-all;
		font-size: 40rpx;
		font-weight: bold;
	}

	.price-suffix {
		padding-top: 4rpx;
		color: #000;
	}
}

.cure-price {
	color: #fff;
	background-color: var(--primary-color);
	border-radius: 40rpx;
	padding: 8rpx 15rpx;
	margin-right: 10rpx;
	font-size: 20rpx;
}
</style>