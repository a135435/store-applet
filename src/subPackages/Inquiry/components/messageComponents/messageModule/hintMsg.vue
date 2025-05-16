<template>
    <view class="hint-msg">
            <text class="hint-msg-content">{{ content }}</text>
    </view>
</template>

<script setup lang="ts">

const props = withDefaults(defineProps<{
    content: string
}>(), {
    content: '医生接诊后将自动进入会话页，请耐心等待'
})

</script>

<style lang="scss" scoped>
.hint-msg{
    width: 100%;
    display: flex;
    justify-content: center;
    .hint-msg-content{
        border-radius: 16rpx;
        background: #E8EAEC;
        display: inline-block;
        line-height: 36rpx;
        color: #666666;
        font-size: 24rpx;
        padding: 16rpx 32rpx ;
    }

}

</style>
