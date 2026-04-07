<!--
 * @module components/store/StorePopup/components/NumberBox.vue
 * @description NumberBox 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * NumberBox 功能组件
 -->
<template>
	<view class="number-box" :class="{disabled:props.disabledInput}">
		<view class="pre-btn" @click.stop="handleChange('decrease')">
			<van-icon name="minus" size="12" />
		</view>
		<view class="content">
			<input type="text" :value="tempValue" @input="handleInput"
				@blur="handleBlur">
		</view>
		<view class="sub-btn" @click.stop="handleChange('add')">
			<van-icon name="plus" size="12" />
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref,getCurrentInstance,watch } from "vue";
interface Props {
	value: number;
	maxSize: number;
	minSize: number;
	step: number;
	maxStock: number;
	isUseStockTip: boolean;
	disabledInput:boolean;
}
type StepType = 'add' | 'decrease'
const props = withDefaults(defineProps<Props>(), {
	value: 1,
	maxSize: 1,
	minSize: 1,
	step: 1,
	maxStock: 1,
	isUseStockTip: true,
	disabledInput: false,
})
const emits = defineEmits<{
	(e: 'update:value', value: number): void;
	(e: 'onStep', value: number, count: number): void;
}>()
const instance = getCurrentInstance()
const tempValue = ref<number | string>(props.value)
const handleChange = (type: StepType) => {
	let tempVal = Number(tempValue.value)
	switch (type) {
		case 'add':
			if (props.isUseStockTip && tempVal >= props.maxStock) {
				uni.showToast({
					title: `库存不足`,
					icon: 'none',
					duration: 2000
				})
				return
			}
			if (tempVal >= props.maxSize) {
				uni.showToast({
					title: `不能超出购买上限！`,
					icon: 'none',
					duration: 2000
				})
				return
			}
			tempVal += props.step
			emits('onStep', props.step, tempVal)
			break;
		case 'decrease':
			if (tempVal <= props.minSize) {
				uni.showToast({
					title: `低于最低购买件数！`,
					icon: 'none',
					duration: 2000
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
const handleInput = (e: Event) => {
	const target = e.target as HTMLInputElement
	const val = target.value.replace(/[^\d]/ig, '')
	tempValue.value = val
	instance.proxy.$forceUpdate()
}
const handleBlur = () => {
	let val = Number(tempValue.value)
	if (props.isUseStockTip && val >= props.maxStock) {
		val = props.maxStock
		tempValue.value = val
		return emits('update:value', val)
	}
	if (val > props.maxSize) {
		val = props.maxSize
		tempValue.value = val
	}
	
	if (val < props.minSize) {
		val = props.minSize
		tempValue.value = val
	}
	emits('update:value', val)
}
watch(() => props.value, (val) => {
	tempValue.value = val
})
</script>

<style scoped lang="scss">
.disabled{
    filter: opacity(50%);
    cursor: not-allowed;
    pointer-events: none;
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
		border: 1px solid #EEEEEE;
		color: #D9D9D9;
	}

	.content {
		font-size: 28rpx;

		input {
			border: none;
			text-align: center;
		    width: 60rpx;
		}
	}

	.sub-btn {
		background-color: var(--error-color);
		color: #fff;
	}
}
</style>
