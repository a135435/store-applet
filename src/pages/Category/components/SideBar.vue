<template>
	<scroll-view class="sidebar-box" :scroll-y="true" :style="customStyle">
		<view class="side-item" :class="{active: props.value === item.id}" @click="handleClick(item)" v-for="item in list" :key="item.id">
			<view class="side-line" v-if="props.value === item.id"></view>
			<view class="side-value">
				<text>{{ item.name }}</text>
			</view>
		</view>
	</scroll-view>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, type StyleValue } from "vue"
interface Props {
	value: string | null;
	customStyle: StyleValue;
	list:any[];
}
const props = withDefaults(defineProps<Props>(), {
	value: '',
	customStyle: () => ({}),
	list:()=>([])
})
const emits = defineEmits<{
	(e: 'update:value', value: string): void;
}>()
const handleClick = (info: any) => {
	emits('update:value', info.id)
}
</script>

<style lang="scss" scoped>
.active {
	background-color: #fff !important;
	color: var(--primary-color) !important;
}
.sidebar-box {
	height: 100%;
	width: 150rpx;
	background-color: #f8f8f8;

	.side-item {
		box-sizing: border-box;
		padding: 30rpx 5rpx;
		display: flex;
		align-items: center;
		border-top-right-radius: 16rpx;
		border-bottom-right-radius: 16rpx;

		.side-line {
			width: 6rpx;
			min-width: 6rpx;
			height: 40rpx;
			border-top-right-radius: 16rpx;
			border-bottom-right-radius: 16rpx;
			background-color: var(--primary-color);
		}

		.side-value {
			font-size: 26rpx;
			padding: 10rpx;
			max-width: 100%;
			text-overflow: ellipsis;
			overflow: hidden;
			white-space: nowrap;
		}
	}
}
</style>