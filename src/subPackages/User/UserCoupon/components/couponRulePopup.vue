<template>
	<van-popup
		v-model:show="showPopup"
		round
		position="bottom"
		close-on-click-overlay
		safe-area-inset-bottom
		:custom-style="`height: ${height}`"
		z-index="999"
		root-portal
	>
		<view class="rule-popup">
			<view class="rule-header">
				<text class="rule-title">{{ title }}</text>
				<view class="rule-close" @click="close">
					<van-icon name="cross" size="14px" color="#999" />
				</view>
			</view>
			<view class="rule-content" >
				<view v-for="(t, idx) in ruleList" :key="idx" class="rule-item">
					<text class="rule-index">{{ idx + 1 }}、</text>
					<text class="rule-text">{{ t }}</text>
				</view>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
	defineProps<{
		show: boolean
		title?: string
		height?: string
		ruleList: string[]
	}>(),
	{
		show: false,
		title: '优惠券使用规则',
		height: '45%',
		ruleList: () => [],
	}
)

const emit = defineEmits<{
	(e: 'update:show', value: boolean): void
}>()

const showPopup = computed({
	get: () => props.show,
	set: (value) => emit('update:show', value),
})

function close() {
	emit('update:show', false)
}

const title = computed(() => props.title)
const height = computed(() => props.height)
const ruleList = computed(() => props.ruleList)
</script>

<style lang="scss" scoped>
.rule-popup {
	height: 100%;
    background: #FFFFFF;
	border-radius: 24rpx 24rpx 0 0;
	overflow: hidden;
	display: flex;
	flex-direction: column;
}

.rule-header {
	position: relative;
	padding: 28rpx 32rpx;
	display: flex;
	justify-content: center;
	align-items: center;
}

.rule-title {
	font-size: 34rpx;
	font-weight: 600;
	color: #333;
}

.rule-close {
	position: absolute;
	right: 22rpx;
	top: 50%;
	transform: translateY(-50%);
	width: 44rpx;
	height: 44rpx;
	border-radius: 22rpx;
	background: #f2f2f2;
	display: flex;
	align-items: center;
	justify-content: center;
}

.rule-content {
	flex: 1;
	padding: 0rpx 32rpx;
	box-sizing: border-box;
    height: 100%;
}

.rule-item {
	display: flex;
	align-items: flex-start;
	font-size: 28rpx;
	line-height: 44rpx;
	color: #666;
	margin-top: 18rpx;
}

.rule-index {
	color: #666;
	flex: 0 0 auto;
}

.rule-text {
	color: #666;
}
</style>
