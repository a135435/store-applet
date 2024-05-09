<template>
	<view class="shop-price">
		<text class="price-icon">￥</text>
		<text class="price-warp">
			{{ price/100 }}
		</text>
	</view>
</template>

<script setup lang="ts">
	import { computed } from "vue"
	const props = withDefaults(defineProps<{
		state : any,
		price?:number,
	}>(), {
		state: () => ({}),
		price:0,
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
			font-size: 30rpx;
			font-weight: bold;
		}
	}
</style>