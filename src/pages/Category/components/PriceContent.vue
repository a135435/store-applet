<template>
	<view class="shop-price">
		<text class="price-icon">￥</text>
		<text class="price-warp" v-if="isAutoComputed">
			{{ priceInfo.min }}{{priceInfo.max?`~${priceInfo.max}`:''}}
		</text>
		<text class="price-warp" v-else>
			{{ price }}
		</text>
		<StockText :status='1' />
	</view>
</template>

<script setup lang="ts">
	import { computed } from "vue"
	import StockText from "./StockText.vue"
	interface Info {
		max : number;
		min : number;
	}
	const props = withDefaults(defineProps<{
		state : any,
		price?:number,
		isAutoComputed?:boolean,
	}>(), {
		state: () => ({}),
		price:0,
		isAutoComputed:true
	})
	const priceInfo = computed<Info>(() => {
		const priceList : number[] = props.state?.appletProductSpecDTOList?.map(item => item.price) || []
		const result = {
			max: 0,
			min: 0
		}
		if (props.state.appletProductSpecDTOList && props.state.appletProductSpecDTOList.length) {
			if (props.state.appletProductSpecDTOList.length > 1) {
				result.max = Math.max(...priceList) / 100
			}
			result.min = Math.min(...priceList) / 100   
		}
		return result
	})
</script>

<style lang="scss" scoped>
	.shop-price {
		display: flex;
		align-items: center;
		color: #FF4D00;
		margin-right: 20rpx;

		.price-icon,
		.price-warp {
			display: inline-block;
		}

		.price-icon {
			padding-top: 4rpx;
			font-size: 24rpx;
		}


		.price-warp {
			word-break: break-all;
			font-size: 28rpx;
			font-weight: bold;
		}
	}
</style>