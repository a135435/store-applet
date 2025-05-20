<template>
    <view class="img-msg">
        <image class="img-msg-img" :src="JSON.parse(payload.data).orgin" mode="widthFix" />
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
        description: CustomMessageTypeEnum.IMG
    })
})

</script>

<style lang="scss" scoped>
.img-msg{
    width: 240rpx;
    &-img{
        width: 240rpx;
    }
}
</style>
