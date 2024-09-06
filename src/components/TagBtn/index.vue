<template>
    <view class="tag-btn" :class="{[`${props.type}-active`]:active}" :style="customStyle">
      <slot></slot>
    </view>
</template>

<script setup lang="ts">
import type { StyleValue } from "vue";
type BtnType = 'primary' | 'success' | 'warning' | 'danger';
const props = withDefaults(defineProps<{
   active:boolean;
   customStyle?:StyleValue;
   type?:BtnType;
}>(),{
   active:false,
   customStyle:'',
   type:'primary'
})
</script>

<style scoped lang="scss">
.primary-active {
    border-color: var(--primary-color) !important;
    background-color: #f5faff !important;
    color: var(--primary-color) !important;
}
.success-active {
    border-color: var(--success-color) !important;
    background-color: #f5faff !important;
    color: var(--success-color) !important;
}
.warning-active {
    border-color: #FF6864 !important;
    background-color: #f5faff !important;
    color: #FF6864 !important;
}
.danger-active {
    border-color: var(--error-color) !important;
    background-color: #f5faff !important;
    color: var(--error-color) !important;
}
.tag-btn{
    color: #999;
    font-size: 24rpx;
    padding: 6rpx 16rpx;
    border-radius: 80rpx;
    border: 2rpx solid #EEEEEE;
    white-space: nowrap;
}
</style>