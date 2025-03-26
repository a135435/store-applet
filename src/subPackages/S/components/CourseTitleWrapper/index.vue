<template>
    <view class="course-title-wrapper">
        <view class="boder long left"></view>
        <view class="boder short left"></view>
        <slot></slot>
        <view class="boder short right"></view>
        <view class="boder long right"></view>
    </view>
</template>
<script setup lang="ts">
   



</script>
<style scoped lang="less">
 .course-title-wrapper {
     display: flex;
     align-items: center;
     justify-content: center;
     padding: 12px 0px;
     .boder {
         &.long {
             height: 14px;
         }

         &.short {
             height: 12px
         }

         &.left {
             margin-right: 5px;
         }

         &.right {
             margin-left: 5px;
         }

         width: 4px;
         background: #FF4D00;
         border-radius: 2px 2px 2px 2px;
     }

     p {
         font-size: 18px;
         color: #333333;
         line-height: 19px;
         font-weight: 600;
     }
 }
</style>