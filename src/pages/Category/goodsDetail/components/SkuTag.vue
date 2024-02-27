<template>
	<view class="tag-box" :class='{active:active}'>
		{{title}}
	</view>
</template>

<script setup lang="ts">
	const props = withDefaults(defineProps<{
		active : boolean,
		title : string,
		_attrs:any;
	}>(), {
		active: false,
		title: '',
	})
</script>

<style lang="scss" scoped>
	.active {
		color: #FF8A00;
		background-color: #FFEDE5;
		border-color: #FF8A00;
	}

	.tag-box {
		background-color: #F8F8F8;
		border-radius: 40rpx;
		border: 3rpx solid F8F8F8;
		padding: 10rpx 20rpx;
		font-size: 24rpx;
		white-space: nowrap;
		margin-right: 20rpx;
	}
</style>