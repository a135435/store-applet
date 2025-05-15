<template>
    <view class="message-container">
        <view class="message-container-content">
            <message-in v-if="props.flow === messageFlowEnum.in">
                <text-msg  />
            </message-in>
            <message-out v-if="props.flow === messageFlowEnum.out">
                <!-- <text-msg  /> -->
                <consultation-card :style="{width: '100%'}" />
            </message-out>
            <message-system v-if="props.flow === messageFlowEnum.system">
                <hint-msg content="医生接诊后将自动进入会话页，请耐心等待" v-if="false" />
                <view v-else style="padding: 0rpx 40rpx;box-sizing: border-box;">
                    <prescription-card />
                </view>
            </message-system>

        </view>
    </view>
</template>
<script setup lang="ts">
import messageIn from "./messageComponents/messageUser/messageIn.vue";
import messageOut from "./messageComponents/messageUser/messageOut.vue";
import messageSystem from "./messageComponents/messageUser/messageSystem.vue";
import textMsg from "./messageComponents/messageModule/textMsg.vue";
import imgMsg from "./messageComponents/messageModule/imgMsg.vue";
import hintMsg from "./messageComponents/messageModule/hintMsg.vue";
import consultationCard from "./messageComponents/messageModule/consultationCard.vue";
import prescriptionCard from "./messageComponents/messageModule/prescriptionCard.vue";
import { messageFlowEnum } from "@/subPackages/Inquiry/type";
const props = defineProps<{
    flow: messageFlowEnum
}>()

</script>
<style lang="scss" scoped>
@import "@/subPackages/Inquiry/css/dialogueStyle.scss";

</style>
