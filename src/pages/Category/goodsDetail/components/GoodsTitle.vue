<template>
	<view class="content-header" :style="customStyle">
		<text v-if="state.type == 1">[{{ state.frontName }}]{{ state.name }}{{ specName }}</text>
		<text v-else-if="state.type == 2">{{ state.frontName }}</text>
		<text v-else>{{ state.productName }}{{ state.specName }}</text>
	</view>
</template>

<script setup lang="ts">
import { computed,type StyleValue } from "vue";
const props = withDefaults(defineProps<{
	state: any,
	customStyle: StyleValue,
}>(), {
	state: () => ({}),
	customStyle: () => ({})
})
const specName = computed(() => {
	let result = ''
	if (props.state.appletProductSpecDTOList) {
		result = props.state.appletProductSpecDTOList[0].name || ''
	} else {
		result = props.state.specName || ''
	}
	return result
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