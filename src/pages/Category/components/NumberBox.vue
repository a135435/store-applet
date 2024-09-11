<template>
	<view class="number-box">
		<view class="pre-btn" @click.stop="handleChange('decrease')">
			<van-icon name="minus" size="24rpx" />
		</view>
		<view class="content" @click.stop="()=>{}">
			<input type="text" :disabled="disabledInput" v-model="tempValue" @input="handleInput" @blur="handleBlur">
		</view>
		<view class="sub-btn" :class="{[props.theme]:true}" @click.stop="handleChange('add')">
			<van-icon name="plus" size="24rpx" />
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, getCurrentInstance, watch, nextTick } from "vue";
interface Props {
	value: number;
	maxSize?: number;
	minSize?: number;
	step?: number;
	maxStock?: number;
	isUseStockTip?: boolean;
	disabledInput?: boolean;
	disabledAdd?: boolean;
	disabledDecrease?: boolean;
	theme:'primary'|'danger'|'success'
}
type StepType = 'add' | 'decrease'
const props = withDefaults(defineProps<Props>(), {
	value: 1,
	maxSize: 1,
	minSize: 1,
	step: 1,
	maxStock: 1,
	isUseStockTip: true,
	disabledInput: true,
	theme:'danger'
})
const emits = defineEmits<{
	(e: 'update:value', value: number): void;
	(e: 'onStep', value: number, count: number): void;
}>()
const tempValue = ref<number | string>(props.value)
const handleChange = (type: StepType) => {
	let tempVal = Number(tempValue.value)
	switch (type) {
		case 'add':
			if (props.disabledAdd) return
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
			tempVal += props.step
			emits('onStep', props.step, tempVal)
			break;
		case 'decrease':
			if (props.disabledDecrease) return
			if (tempVal <= props.minSize) {
				uni.showToast({
					title: `低于最低购买件数！`,
					icon: 'none',
					mask: true
				})
				return
			}
			tempVal -= props.step
			emits('onStep', -props.step, tempVal)
			break;
		default:
			break;
	}
	tempValue.value = tempVal
	emits('update:value', tempVal)
}
const handleInput = async (e: Event) => {
	nextTick(() => {
		const target = e.target as HTMLInputElement
		const val = target.value.replace(/[^\d]/ig, '')
		tempValue.value = val
	})
}
const handleBlur = () => {
	let val = Number(tempValue.value)
	if (props.isUseStockTip && val > props.maxStock) {
		val = Math.min(props.maxSize, props.maxStock) || props.minSize
		tempValue.value = val
		return emits('update:value', val)
	}
	if (val < props.minSize) {
		val = props.minSize
		tempValue.value = val
	}
	if (val > props.maxSize) {
		val = props.maxSize
		tempValue.value = val
	}

	emits('update:value', val)
}
watch(() => props.value, (val) => {
	tempValue.value = val
})
</script>

<style scoped lang="scss">
.primary {
    background-color: var(--primary-color) !important;
}

.success {
    background-color: var(--success-color) !important;
}

.danger {
    background-color: var(--error-color) !important;
}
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
	}

	.pre-btn {
		border: 2rpx solid #EEEEEE;
		color: #D9D9D9;
	}

	.content {
		font-size: 28rpx;

		input {
			border: none;
			text-align: center;
			width: 70rpx;
			margin: 0 10rpx;
		}
	}

	.sub-btn {
		background-color: var(--error-color);
		color: #fff;
	}
}
</style>