<template>
    <view class="text-msg">
        <view class="text-msg-content" :style="{borderRadius:type == 'out' ? '16rpx 16rpx 16rpx 0rpx' : '0rpx 16rpx 16rpx 16rpx'}" >{{ JSON.parse(payload.data).content || '[文本异常]' }}</view>
    </view>
</template>

<script setup lang="ts">
import { CustomMessageTypeEnum } from "@/enum/IM";
import { CustomMessage } from "@/utils/imSdkUtils/sdkUtils";
const props = withDefaults(defineProps<{
    payload: CustomMessage['payload']
    type:'in' | 'out'
}>(), {
    type:'in',
    payload: () => ({
        data: "",
        description: CustomMessageTypeEnum.TEXT

    })
})

</script>

<style lang="scss" scoped>
.text-msg{
    background: #FFFFFF;
    padding: 20rpx;
    display: inline-block;
    .text-msg-content{
        font-style: normal;
        color: #333333;
        font-size: 28rpx;
        word-break: break-all;
        text-align: left;
    }
}

</style>
