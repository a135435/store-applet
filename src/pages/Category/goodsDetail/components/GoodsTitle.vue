<template>
	<div class="content-header" :style="customStyle">
		<text>{{title}}</text>
	</div>
</template>

<script setup lang="ts">
	const props = withDefaults(defineProps<{
		title:string,
		customStyle:string | Object | null,
	}>(),{
		title:'',
		customStyle:()=>({})
	})
</script>

<style lang="scss" scoped>
	.content-header {
		width: 100%;
		word-break: break-all;
		font-weight: bold;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	
		.content-tag {
			font-weight: normal;
			font-size: 20rpx;
			color: #fff;
			background-color: #1677FF;
			border-radius: 6rpx;
			margin-right: 8rpx;
			padding: 0 10rpx;
            min-height: 32rpx;
			display: inline-block;
		}
	}
</style>