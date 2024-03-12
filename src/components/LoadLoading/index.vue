<template>
	<view :style="customStyle" v-if="loading" class="flex-center">
		<van-loading size="18px">{{loadText}}</van-loading>
	</view>
</template>

<script setup lang="ts">
	import { ref } from "vue"
	interface Props {
		loading:boolean;
		loadText:string;
		customStyle?:object | (object | string)[] | string;
	}
	const props = withDefaults(defineProps<Props>(),{
		loading:false,
		loadText:'加载中...',
		customStyle:()=>({})
	})
</script>

<style lang="scss" scoped>
	@import '@/static/css/common.scss';
</style>