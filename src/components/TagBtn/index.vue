<template>
    <view class="tag-btn" :class="{active:active}" :style="customStyle">
      <slot></slot>
    </view>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
   active:boolean;
   customStyle?:string;
}>(),{
   active:false,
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
    padding: 5rpx 20rpx;
    border-radius: 40rpx;
    border: 2rpx solid #EEEEEE;
}
</style>