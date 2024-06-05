<template>
    <view class="banner-container" :style="[{'background-color':bgColor},customStyle]">
      <view class="header" v-if="isShowTitle">
        <view class="header-line" v-if="isShowLine" :style="{'background-color':lineColor}"></view>
        <view class="header-title">{{title}}</view>
      </view>
      <slot></slot>
    </view>
</template>

<script setup lang="ts">
import type {StyleValue} from "vue";
const props = withDefaults(defineProps<{
    title:string;
    lineColor:string;
    bgColor:string;
    isShowTitle:boolean;
    isShowLine:boolean;
    customStyle?:StyleValue;
}>(),{
    title:"标题",
    lineColor:"#4DA4FF",
    bgColor:"#fff",
    isShowTitle:true,
    isShowLine:true,
    customStyle:""
})
</script>

<style scoped lang="scss">
.banner-container{
    width: 100%;
    padding: 16rpx;
    box-sizing: border-box;
    border-radius: 16rpx;
    .header{
        display: flex;
        align-items: center;
        margin: 18rpx 0 24rpx 0;
        .header-line{
            width: 6rpx;
            height: 32rpx;
            border-radius: 20rpx;
            margin-right: 10rpx;
        }
        .header-title{
            font-size: 32rpx;
            font-weight: 600;
        }
    }
}
</style>