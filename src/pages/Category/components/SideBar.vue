<template>
	<scroll-view class="sidebar-box" :scroll-y="true" :style="customStyle">
		<view class="side-item" scroll-y @click="handleClick(item)" v-for="item in tempValue.list" :key="item.value"
			:style="{ backgroundColor: props.value === item.value ? '#fff' : '' }">
			<view class="side-line" v-if="props.value === item.value"></view>
			<view class="side-item">
				<text>{{ item.label }}</text>
			</view>
		</view>
	</scroll-view>
</template>

<script setup lang="ts">
	import { ref, reactive, watch, onMounted } from "vue"
	import { categoryList } from "@/services/api/product"
	interface Option {
		label : string;
		value : string;
	}
	interface Props {
		value : string | null;
		name : string | null;
		customStyle : any;
	}
	interface ReactiveType {
		list : Option[];
	}
	const props = withDefaults(defineProps<Props>(), {
		value: '',
		name:'',
		customStyle: () => ({})
	})

	const tempValue = reactive<ReactiveType>({
		list: []
	})
	const emits = defineEmits<{
		(e : 'update:value', value : string | number) : void;
		(e : 'update:name', value : string | number) : void;
	}>()
	const handleClick = (info : Option) => {
		emits('update:value', info.value)
		emits('update:name', info.label)
	}
	const getCategoryList = async () => {
		try {
			const res = await categoryList()
			tempValue.list = res.map(item => {
				return {
					label: item.name,
					value: item.id
				}
			})
			//默认选中第一个
			if (tempValue.list.length) {
				const info = tempValue.list[0]
				handleClick(info)
			}
		} catch (e) {
			uni.showToast({
				title: `获取失败：${e}`,
				icon: 'none',
				mask: true
			})
		}
	}
	onMounted(() => {
		getCategoryList()
	})
</script>

<style lang="scss" scoped>
	@import '@/static/css/common.scss';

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
				background-color: #ff4c05;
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