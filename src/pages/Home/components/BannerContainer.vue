<template>
    <view class="banner-container" :style="{'background-color':bgColor}">
      <view class="header" v-if="isShowTitle">
        <view class="header-line" :style="{'background-color':lineColor}"></view>
        <view class="header-title">{{title}}</view>
      </view>
      <slot></slot>
    </view>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
    title:string;
    lineColor:string;
    bgColor:string;
    isShowTitle:boolean;
}>(),{
    title:"标题",
    lineColor:"#4DA4FF",
    bgColor:"#fff",
    isShowTitle:true,
})
</script>

<style scoped lang="scss">
.banner-container{
    width: 100%;
    padding: 15rpx;
    box-sizing: border-box;
    border-radius: 20rpx;
    .header{
        padding-left: 10rpx;
        display: flex;
        align-items: center;
        margin: 10rpx 0 30rpx 0;
        .header-line{
            width: 6rpx;
            height: 30rpx;
            border-radius: 20rpx;
        }
        .header-title{
            font-size: 30rpx;
            font-weight: 600;
            margin-left: 10rpx;
        }
    }
}
</style>