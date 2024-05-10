<template>
	<view class="shop-price">
		<text class="price-icon">￥</text>
		<text class="price-warp" v-if="isAutoComputed">
			<template v-if="priceInfo.max>0">
				{{ priceInfo.min }}{{priceInfo.max?`~${priceInfo.max}`:''}}
			</template>
			<template v-else>
				{{ priceInfo.min }}
			</template>
		</text>
		<text class="price-warp" v-else>
			{{ price }}
		</text>
	</view>
</template>

<script setup lang="ts">
	import { computed } from "vue"
	interface Info {
		max : number;
		min : number;
	}
	const props = withDefaults(defineProps<{
		appletProductSpecDTOList : any[],
		price?:number,
		isAutoComputed?:boolean,
	}>(), {
		appletProductSpecDTOList: () => ([]),
		price:0,
		isAutoComputed:true
	})
	const priceInfo = computed<Info>(() => {
		const priceList : number[] = props.appletProductSpecDTOList?.map(item => item.price) || []
		const result = {
			max: 0,
			min: 0
		}
		if (props.appletProductSpecDTOList && props.appletProductSpecDTOList.length) {
			if (props.appletProductSpecDTOList.length > 1) {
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
		color: var(--primary-color);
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