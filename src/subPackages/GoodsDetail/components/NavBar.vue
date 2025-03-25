<template>
	<view class="nav-bar"  :style="{backgroundColor:bgColor}">
		<view class="left-box" @click="emits('backEv')">
			<van-icon size="40rpx" :color='leftIconColor' name="arrow-left" />
			<slot name="left"></slot>
		</view>
		<view class="center-box">
			<slot name="center">
				<view class="title" :style="{color:titleColor}">{{title}}</view>
			</slot>
		</view>
		<view class="right-box" @click="emits('rightEv')">
			<slot name="right"></slot>
		</view>
	</view>
</template>

<script setup lang="ts">
	import { ref } from "vue"
	interface Props {
		title:string;
		bgColor:string;
		leftIconColor:string;
		titleColor:string;
	}
	const props = withDefaults(defineProps<Props>(),{
		title:"标题",
		bgColor:'transparent',
		leftIconColor:"#fff",
		titleColor:'#fff',
	})
	const emits = defineEmits<{
		(e:'backEv',value?:any):void;
		(e:'rightEv',value?:any):void;
	}>()
</script>

<style scoped lang="scss">
	.nav-bar{
		padding: 0 20rpx;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content:space-between;
		box-sizing: border-box;
		.title{

		}
	}
</style>