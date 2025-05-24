<template>
    <view class="text-msg" :style="customStyle"  >
        <view class="text-msg-content" >{{ JSON.parse(payload.data).content || '[文本异常]' }}</view>
    </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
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

const customStyle = computed(() => {
    return {
        borderRadius: props.type == 'out' ? '16rpx 0rpx 16rpx 16rpx' : '0rpx 16rpx 16rpx 16rpx'
    }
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
