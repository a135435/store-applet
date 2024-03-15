<template>
	<view class="sidebar-box">
		<view class="side-warp" @click="handleClick(item.value)" v-for="item in sideList" :key="item.value"
			:style="{ backgroundColor: tempValue.curId === item.value ? '#fff' : '' }">
			<view class="side-line" v-if="tempValue.curId === item.value"></view>
			<view class="side-item">{{ item.label }}</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, reactive } from "vue"
import type { Option } from "../../types";
interface Props {
	sideList: Option[];
	value: string | null;
}
interface ReactiveType {
    curId:string | number | null;
}
const props = withDefaults(defineProps<Props>(), {
	sideList: () => [],
	value: ''
})

const tempValue = reactive<ReactiveType>({
	curId: ''
})
const emits = defineEmits<{
	(e: 'update:value', value: string | number): void;
}>()
const handleClick = (id: string | number) => {
	console.log(id)
	tempValue.curId = id
	emits('update:value', tempValue.curId)
}
</script>

<style lang="scss" scoped>
@import '@/static/css/common.scss';

.sidebar-box {
	height: 100%;
	width: 150rpx;
	background-color: #f8f8f8;

	.side-warp {
		box-sizing: border-box;
		padding: 10rpx 5rpx;
		display: flex;
		align-items: center;

		.side-line {
			width: 10rpx;
			height: 50rpx;
			border-radius: 20rpx;
			background-color: #ff4c05;
		}

		.side-item {
			font-size: 26rpx;
			padding: 10rpx 30rpx;
			width: 100%;
			text-overflow: ellipsis;
			overflow: hidden;
			white-space: nowrap;
		}
	}
}
</style>