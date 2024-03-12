<template>
	<text class="price-stock" :style="{color:stockMap[isPublish].color}">
		{{stockMap[isPublish].name}}
	</text>
</template>

<script setup lang="ts">
	interface StockMap {
		name : "库存充足" | "库存紧缺",
		color : '#00B42A' | '#FF4747'
	}
	const props = withDefaults(defineProps<{
		isPublish : 1 | 0
	}>(), {
		isPublish: null
	})
	const stockMap : Record<number, StockMap> = {
		1: {
			name: "库存充足",
			color: '#00B42A'
		},
		0: {
			name: "库存紧缺",
			color: "#FF4747"
		}
	}
</script>

<style scoped lang="scss">
	.price-stock {
		padding: 8rpx 0 0 8rpx;
		color: #00B42A;
		font-size: 20rpx;
		display: inline-block;
	}
</style>