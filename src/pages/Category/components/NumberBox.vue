<template>
	<view class="number-box">
		<view class="pre-btn" @click.stop="handleChange('decrease')">-</view>
		<view class="content">{{ tempRef }}</view>
		<view class="sub-btn" @click.stop="handleChange('add')">
			+
		</view>
	</view>
</template>

<script setup lang="ts">
	import { ref } from "vue";
	interface Props {
		value : number;
		maxSize : number;
		minSize : number;
	}
	const props = withDefaults(defineProps<Props>(), {
		value: 0,
		maxSize: 99,
		minSize: 0,
	})
	const emits = defineEmits<{
		(e : 'update:value', value : number) : void;
	}>()
	const tempRef = ref<number>(props.value)
	const handleChange = (type : 'add' | 'decrease') => {
		switch (type) {
			case 'add':
				if (tempRef.value < props.maxSize) {
					tempRef.value++
				} else {
					tempRef.value = props.maxSize
					uni.showToast({
						title: `不能超出最大数量！`,
						icon: 'none',
						mask: true
					})
					return
				}
				break;
			case 'decrease':
				if (tempRef.value <= props.minSize) {
					uni.showToast({
						title: `不能小于最小值！`,
						icon: 'none',
						mask: true
					})
					tempRef.value = props.minSize
					return
				}
				tempRef.value--
				break;
			default:
				break;
		}
		emits('update:value', tempRef.value)
	}
</script>

<style scoped lang="scss">
	.number-box {
		display: flex;
		align-items: center;
		font-size: 28rpx;

		.pre-btn,
		.sub-btn {
			font-weight: bold;
			font-size: 40rpx;
			width: 50rpx;
			height: 50rpx;
			display: flex;
			align-items: center;
			justify-content: center;
			border-radius: 50%;
			box-sizing: border-box;
			padding-bottom: 7rpx;
		}

		.pre-btn {
			border: 2rpx solid #EEEEEE;
			color: #D9D9D9; 
		}

		.content {
			margin: 0 20rpx;
		}

		.sub-btn {
			background-color: #FF4D00;
			color: #fff;
		}
	}
</style>