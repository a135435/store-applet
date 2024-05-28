<template>
    <view class="tag-btn" :class="{active:active}" :style="customStyle">
      <slot></slot>
    </view>
</template>

<script setup lang="ts">
import type { StyleValue } from "vue";
const props = withDefaults(defineProps<{
   active:boolean;
   customStyle?:StyleValue;
}>(),{
   active:false,
   customStyle:''
})
</script>

<style scoped lang="scss">
.active {
    border-color: var(--primary-color) !important;
    background-color: #f5faff !important;
    color: var(--primary-color) !important;
}
.tag-btn{
    color: #999;
    font-size: 24rpx;
    padding: 6rpx 16rpx;
    border-radius: 80rpx;
    border: 2rpx solid #EEEEEE;
}
</style>