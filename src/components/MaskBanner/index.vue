<template>
    <view class="mask" :style="customStyle">
        <slot></slot>
    </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
const props = withDefaults(defineProps<{ isFixed: boolean }>(), {
    isFixed: true,
})
const customStyle = computed(() => {
    let styles = {};
    if(props.isFixed){
        styles = {
            position:'absolute',
            left:0,
            top:0,
            zIndex:1
        }
    }
  return styles
})
</script>

<style scoped lang="scss">
.mask {
    border-radius: 20rpx;
    width: 100%;
    height: 100%;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(0, 0, 0, .4);
}
</style>