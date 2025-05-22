<template>
    <view class="message-in">
        <image class="message-in-avatar" :src="chatConversationDTO.doctorImg || defaultAvatar" mode="widthFix" />
        <view class="message-in-content">
            <view class="message-in-content-name">{{ chatConversationDTO.doctorName }}</view>
            <!-- 默认插槽 -->
            <view class="message-in-content-body">
                <slot></slot>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts">
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import { useChat } from "@/hooks/useChat";
const { chatConversationDTO } = useChat();

</script>

<style lang="scss" scoped>
@import "@/subPackages/Inquiry/css/dialogueStyle.scss";
.message-in{
    
    .message-in-content{
        display: flex;
        flex-direction: column;
        gap: 10rpx;
    }
}
</style>


