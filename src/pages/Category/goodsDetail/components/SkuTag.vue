<template>
	<view class="tag-box" :style="customStyle" :class='{active:active}'>
		{{title}}
	</view>
</template>

<script setup lang="ts">
	const props = withDefaults(defineProps<{
		active : boolean,
		title : string,
		customStyle:string | Object | null;
	}>(), {
		active: false,
		title: '',
		customStyle:()=>({})
	})
</script>

<style lang="scss" scoped>
	.active {
		color: #FF8A00;
		background-color: #FFEDE5 !important;
		border: 3rpx solid #FF8A00 !important;
	}

	.tag-box {
		background-color: #F8F8F8;
		border-radius: 40rpx;
		border: 3rpx solid #F8F8F8;
		padding: 10rpx 20rpx;
		font-size: 24rpx;
		white-space: nowrap;
	}
</style>