<template>
	<van-checkbox :value="value" :shape='shape' :disabled='disabled' :checked-color='checkedColor' @change="handleChange" >
		<slot></slot>
	</van-checkbox>
</template>

<script setup lang="ts">
	const props = withDefaults(defineProps<{
		disabled:boolean;
		value:boolean,
		checkedColor:string,
		shape:'round'|'square',
	}>(),{
		disabled:false,
		value:false,
		checkedColor:'#1989fa',
		shape:'round'
	})
	const emits = defineEmits<{
		(e:'update:value',val:boolean):void;
	}>()
	const handleChange = (e)=>{
		emits('update:value',e.detail)
	}
</script>

<style lang="scss" scoped>
</style>