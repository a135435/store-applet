<template>
    <view class="message-in">
        <image class="message-in-avatar" :src="defaultAvatar" mode="widthFix" />
        <view class="message-in-content">
            <view class="message-in-content-name">{{ doctorInfo.name }}</view>
            <!-- 默认插槽 -->
            <view class="message-in-content-body">
                <slot></slot>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts">
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";

const props = withDefaults(defineProps<{
    doctorInfo: any
}>(), {
    doctorInfo: () => ({
        // avatar: defaultAvatar,
        avatar: '',
        name: "用户"
    })
})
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


