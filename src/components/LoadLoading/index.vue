<template>
	<view :style="customStyle" v-if="show" class="flex-center load-warp">
		<van-loading size="24rpx" v-if="status==='loading'">{{statusMap[status]}}</van-loading>
		<view v-else>{{statusMap[status]}}</view>
	</view>
</template>

<script setup lang="ts">
	interface StatusMap {
		loading:string;
		noData:string
	}
	interface Props {
		show:boolean;
		status:'loading'|'noData',
		statusMap:StatusMap,
		customStyle?:object | (object | string)[] | string;
	}
	const props = withDefaults(defineProps<Props>(),{
		show:false,
		status:'loading',
		statusMap:()=>({
			loading:'加载中...',
			noData:"没有更多数据了"
		}),
		customStyle:()=>({})
	})
</script>

<style lang="scss" scoped>
	@import '@/static/css/common.scss';
	.load-warp{
		color: #969799;
		padding: 10rpx;
		font-size: 24rpx;
	}
</style>