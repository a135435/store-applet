<template>
    <view class="message-out">
        <view class="message-out-content">
            <view class="message-out-content-body">
                <slot></slot>
            </view>
        </view>
        <image class="message-out-avatar" :src="info.img || defaultAvatar" mode="scaleToFill" @error="handleAvatarError" />
    </view>
</template>
<script setup lang="ts">
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
const userStore = useUserInfoStoreWithoutSetup();
const { info } = storeToRefs(userStore);

const handleAvatarError = () => {
    info.value.img = defaultAvatar;
}

</script>
<style lang="scss" scoped>
@import "@/subPackages/Inquiry/css/dialogueStyle.scss";

</style>

