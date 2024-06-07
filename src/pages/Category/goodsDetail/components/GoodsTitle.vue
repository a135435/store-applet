<template>
	<view class="content-header" :style="customStyle">
		<text v-if="state.type == GoodsType.OTC_DRUG">[{{ state.frontName }}]{{ state.name }}{{ specName }}</text>
		<text v-else-if="state.type == GoodsType.THERAPY">{{ state.frontName }}</text>
		<text v-else>{{ state.productName }}</text>
	</view>
</template>

<script setup lang="ts">
import { computed,type StyleValue } from "vue";
import { GoodsType } from "@/enum/goodsTypeEnum";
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
	font-size: 32rpx;
}
</style>