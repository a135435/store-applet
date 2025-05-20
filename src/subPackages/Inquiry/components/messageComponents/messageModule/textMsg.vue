<template>
    <view class="text-msg">
        <view class="text-msg-content">{{ JSON.parse(payload.data).content }}</view>
    </view>
</template>

<script setup lang="ts">
import { CustomMessageTypeEnum } from "@/subPackages/Inquiry/types/IM";
import { CustomMessage } from "@/subPackages/Inquiry/utils/imSdkUtils/sdkUtils";
const props = withDefaults(defineProps<{
    payload: CustomMessage['payload']
}>(), {
    payload: () => ({
        data: "",
        description: CustomMessageTypeEnum.TEXT

    })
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
