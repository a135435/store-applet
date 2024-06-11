<template>
	<scroll-view class="sidebar-box" :scroll-y="true" :style="customStyle">
		<view class="side-item" scroll-y @click="handleClick(item)" v-for="item in cateList" :key="item.id"
			:style="{ backgroundColor: props.value === item.id ? '#fff' : '' }">
			<view class="side-line" v-if="props.value === item.id"></view>
			<view class="side-item">
				<text>{{ item.name }}</text>
			</view>
		</view>
	</scroll-view>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, type StyleValue } from "vue"
import { useCateData } from "@/pages/Category/hooks";
interface Props {
	value: string | null;
	name: string | null;
	customStyle: StyleValue;
	type: GoodsNamesType;
}
export interface SideInfo {
	id: string;
	name: string;
}
const props = withDefaults(defineProps<Props>(), {
	value: '',
	name: '',
	customStyle: () => ({}),
	type: null
})
const initParams = {
	type:props.type
}
const modal = ref({...initParams})
const { cateList, getCateList } = useCateData({
	isAll: true,
	modal
})

const emits = defineEmits<{
	(e: 'update:value', value: string | number): void;
	(e: 'update:name', value: string | number): void;
	(e: 'onChange', value:SideInfo ): void;
}>()
const handleClick = (info: SideInfo) => {
	emits('update:value', info.id)
	emits('update:name', info.name)
	emits('onChange',{
		id:info.id,
		name:info.name
	})
}
watch(()=>props.type,(newVal)=>{
	modal.value.type = newVal
	getCateList()
})
</script>

<style lang="scss" scoped>
.sidebar-box {
	height: 100%;
	width: 150rpx;
	background-color: #f8f8f8;

	.side-item {
		box-sizing: border-box;
		padding: 10rpx 5rpx;
		display: flex;
		align-items: center;

		.side-line {
			width: 6rpx;
			min-width: 6rpx;
			height: 50rpx;
			border-radius: 20rpx;
			background-color: var(--primary-color);
		}

		.side-item {
			font-size: 26rpx;
			padding: 10rpx;
			width: 100%;

			text {
				text-overflow: ellipsis;
				overflow: hidden;
				white-space: nowrap;
			}
		}
	}
}
</style>