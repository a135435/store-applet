<template>
    <view class="text-msg">
        <view class="text-msg-content">{{ content }}</view>
    </view>
</template>

<script setup lang="ts">

const props = withDefaults(defineProps<{
    content?: string
}>(), {
    content: "文本消息文本消息文本消息文本消息文本消息,,,文本消息文本消息文本消息文本消息文本消息文本消息"
})

</script>

<style lang="scss" scoped>
.text-msg{
    background: #FFFFFF;
    border-radius: 0rpx 16rpx 16rpx 16rpx;
    padding: 20rpx;
    display: inline-block;
    .text-msg-content{
        font-style: normal;
        color: #333333;
        font-size: 28rpx;
    }
}

</style>
