<template>
    <view class="hint-msg">
            <text class="hint-msg-content">{{ SYSMessageMap[JSON.parse(payload.data).type] }}</text>
    </view>
</template>

<script setup lang="ts">
import { CustomMessageTypeEnum, SYSMessageTypeEnum } from "@/subPackages/Inquiry/types/IM";
import { CustomMessage } from "@/subPackages/Inquiry/utils/imSdkUtils/sdkUtils";
const props = withDefaults(defineProps<{
    payload: CustomMessage['payload']
}>(), {
    payload: () => ({
        data: "",
        description: CustomMessageTypeEnum.SYS

    })
})

console.log(JSON.parse(props.payload.data),'payload');


const SYSMessageMap = {
    [SYSMessageTypeEnum.PRESCRIPTION_WAITING]: "医生接诊后将自动进入会话页，请耐心等待",
    [SYSMessageTypeEnum.THE_SERVICE_HAS_BEGUN]: "服务已开始，请详细描述症状信息，以便医生为您提供更优质的服务",
    [SYSMessageTypeEnum.THE_SERVICE_HAS_ENDED]: "本次服务已结束，医生回复仅为建议，如您后续有病情变化，请及时上线咨询或线下就诊，以免延误病情。",
    [SYSMessageTypeEnum.PRESCRIPTION_AUDIT_PASSED]: "处方审核通过，请点击【去支付】按钮下单。用药前请仔细阅读说明书，排除禁忌和其它不适用情况，用药期间一旦出现不适请及时线下就诊，以免延误病情。",
    [SYSMessageTypeEnum.PRESCRIPTION_AUDIT_NOT_PASSED]: "处方审核不通过",
    [SYSMessageTypeEnum.PRESCRIPTION_OPEN]: "开出处方",
}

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
