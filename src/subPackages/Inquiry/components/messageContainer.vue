<template>
    <view class="message-container">
        
        <view class="message-container-content">
            <TimeStamp :time="message.time" v-if="isOverOneMinute" />
            <message-in v-if="flowComputed === messageFlowEnum.in" :doctorInfo="doctorInfo">
                <text-msg :style="{width: '100%'}" v-if="message.payload.description === CustomMessageTypeEnum.TEXT" :payload="message.payload" type="in" />
                <img-msg v-if="message.payload.description === CustomMessageTypeEnum.IMG" :payload="message.payload" />
                <prescription-card v-if="message.payload.description === CustomMessageTypeEnum.FORMULARY_CARD" :payload="message.payload" />
            </message-in>
            <message-out v-if="flowComputed === messageFlowEnum.out">
                <!-- <text-msg  /> -->
                <text-msg v-if="message.payload.description === CustomMessageTypeEnum.TEXT" :payload="message.payload" type="out" />
                <consultation-card :style="{width: '100%'}" v-if="message.payload.description === CustomMessageTypeEnum.PRES_CARD" :payload="message.payload" />
                <img-msg v-if="message.payload.description === CustomMessageTypeEnum.IMG" :payload="message.payload" />
            </message-out>
            <message-system v-if="flowComputed === messageFlowEnum.system">
                <hint-msg v-if="message.payload.description === CustomMessageTypeEnum.SYS" :payload="message.payload" />
                <view v-if="message.payload.description === CustomMessageTypeEnum.FORMULARY_CARD" style="padding: 0rpx 40rpx;box-sizing: border-box;">
                    <prescription-card :payload="message.payload" />
                </view>
            </message-system>

        </view>
    </view>
</template>
<script setup lang="ts">
import { computed } from "vue";
import messageIn from "./messageComponents/messageUser/messageIn.vue";
import messageOut from "./messageComponents/messageUser/messageOut.vue";
import messageSystem from "./messageComponents/messageUser/messageSystem.vue";
import textMsg from "./messageComponents/messageModule/textMsg.vue";
import imgMsg from "./messageComponents/messageModule/imgMsg.vue";
import hintMsg from "./messageComponents/messageModule/hintMsg.vue";
import consultationCard from "./messageComponents/messageModule/consultationCard.vue";
import prescriptionCard from "./messageComponents/messageModule/prescriptionCard.vue";
import { useChat } from "@/hooks/useChat";
const { chatConversationDTO } = useChat()
import { messageFlowEnum } from "@/enum/inquiryEnum";
import { CustomMessageTypeEnum } from "@/enum/IM";
import TimeStamp from "./timeStamp.vue";
import dayjs from "dayjs";
const props = defineProps<{
    message: any;
    /** IM用户信息 */
    IMUserId?: String
    /** 医生信息 */
    doctorInfo?: any
    /** 上一条消息的时间 秒级别时间戳 */
    lastMessageTime?: number
}>()

/** 判断上一条消息距离这一条是否超过一分钟 */
const isOverOneMinute = computed(() => {
    const current = dayjs.unix(props.message.time)
    const last = dayjs.unix(props.lastMessageTime)

    return current.diff(last, 'minute') > 0
})



/** 消息来源 （优先级：自定义消息类型 > 自定义消息来源 > 默认消息来源from字段和当前登录id对比） */
const flowComputed = computed(() => {
    /** 如果自定义消息类型是系统消息，则消息来源为系统 */
    if (props.message.payload.description == CustomMessageTypeEnum.SYS || props.message.payload.description == CustomMessageTypeEnum.FORMULARY_CARD) {
        return messageFlowEnum.system
    }
    if (props.message.customFlow) {
        return props.message.customFlow
    }
    /** 默认消息来源 */
    return JSON.parse(props.message.payload.data).fromUserId == chatConversationDTO.value.doctorId ? messageFlowEnum.in : messageFlowEnum.out
})

const messageContent = computed(() => {
    return props.message.payload
})

</script>
<style lang="scss" scoped>
@import "@/subPackages/Inquiry/css/dialogueStyle.scss";

</style>
