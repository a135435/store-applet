<template>
	<view class="number-box">
		<view class="pre-btn" @click.stop="handleChange('decrease')">-</view>
		<view class="content">{{ value }}</view>
		<view class="sub-btn" @click.stop="handleChange('add')">
			+
		</view>
	</view>
</template>

<script setup lang="ts">
	interface Props {
		value : number;
		maxSize : number;
		minSize : number;
		step:number;
		maxStock:number;
		isUseStockTip:boolean;
	}
	type StepType = 'add' | 'decrease'
	const props = withDefaults(defineProps<Props>(), {
		value: 1,
		maxSize: 99,
		minSize: 1,
		step: 1,
		maxStock:1,
		isUseStockTip:true,
	})
	const emits = defineEmits<{
		(e : 'update:value', value : number) : void;
		(e : 'onStep', value : number,count:number) : void;
	}>()
	const handleChange = (type : StepType) => {
		let tempVal = props.value
		switch (type) {
			case 'add':
			    if (props.isUseStockTip && tempVal >= props.maxStock) {
					uni.showToast({
						title: `库存不足`,
						icon: 'none',
						mask: true
					})
					return
				}
				if (tempVal >= props.maxSize) {
					uni.showToast({
						title: `不能超出购买上限！`,
						icon: 'none',
						mask: true
					})
					return
				}
				tempVal+=props.step
				emits('onStep',props.step,tempVal)
				break;
			case 'decrease':
				if (tempVal <= props.minSize) {
					uni.showToast({
						title: `低于最低购买件数！`,
						icon: 'none',
						mask: true
					})
					return
				}
				tempVal-=props.step
				emits('onStep',-props.step,tempVal)
				break;
			default:
				break;
		}
		emits('update:value',tempVal)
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
			width: 48rpx;
			height: 48rpx;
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
			margin: 0 24rpx;
			font-size: 28rpx;
		}

		.sub-btn {
			background-color: var(--primary-color);
			color: #fff;
		}
	}
</style>