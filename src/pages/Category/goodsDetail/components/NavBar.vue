<template>
	<view class="nav-bar"  :style="{backgroundColor:bgColor}">
		<view class="left-box" @click="handleBack('backEv')">
			<van-icon :color='leftIconColor' name="arrow-left" />
			<slot name="left"></slot>
		</view>
		<view class="center-box">
			<slot name="center">
				<view class="title" :style="{color:titleColor}">{{title}}</view>
			</slot>
		</view>
		<view class="right-box" @click="handleBack('rightEv')">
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
		leftIconColor:"#000",
		titleColor:'#fff',
	})
	const emits = defineEmits<{
		(e:'backEv',value?:any):void;
		(e:'rightEv',value?:any):void;
	}>()
	const handleBack = (type:'backEv'|'rightEv')=>{
		emits(type)
	}
</script>

<style scoped lang="scss">
	.nav-bar{
		padding: 0 20rpx;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content:space-between;
		.title{

		}
	}
</style>