<template>
    <InquiryCountDown :time="1747224000000" :status="0" />
    <view class="inquiry-dialogue-content">
        <TimeStamp :time="1747224000000" />
        <MessageContainer :flow="messageFlowEnum.in" />
        <MessageContainer :flow="messageFlowEnum.out" />
        <MessageContainer :flow="messageFlowEnum.system" />
    </view>

</template>
<script setup lang="ts">
import InquiryCountDown from "@/subPackages/Inquiry/components/inquiryCountDown.vue";
import MessageContainer from "@/subPackages/Inquiry/components/messageContainer.vue";
import TimeStamp from "@/subPackages/Inquiry/components/timeStamp.vue";
import { messageFlowEnum } from "@/subPackages/Inquiry/type";
import { doctorRecommend } from "@/services/api/inquiry";

import { onLoad, onHide , onUnload } from "@dcloudio/uni-app";

onLoad(() => {
    console.log("onLoad1");
})

onUnload(() => {
    /* 此处告诉后端最后一条消息id */
    console.log("onHidepending1");
})

</script>

<style lang="scss" scoped>
@import "../css/dialogueStyle.scss";


</style>
<style>
page{
    background-color: #F8F8F8;
}
</style>