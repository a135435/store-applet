<template>
    <view class="message-in">
        <image class="message-in-avatar" :src="imageUrl" @error="handleError" mode="scaleToFill" />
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
import { ref } from "vue";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import { useChat } from "@/hooks/useChat";
const { chatConversationDTO } = useChat();

const handleError = (e: any) => {
    imageUrl.value = defaultAvatar
}

const imageUrl = ref(chatConversationDTO.value.doctorImg || defaultAvatar)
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


