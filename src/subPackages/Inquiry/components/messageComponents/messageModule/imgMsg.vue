<template>
    <view class="img-msg">
        <image class="img-msg-img" lazy-load :src="JSON.parse(payload.data).originCdn || `error.png`" v-if="!isShowErr" @error="onImgErr" @click="previewImage" mode="widthFix" />
        <view class="img-msg-img-err" v-else>
            <image :src="imgErr" mode="widthFix" class="img-msg-img-err-img" />
            <text class="img-msg-img-err-text">图片资源丢失</text>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { CustomMessageTypeEnum } from "@/subPackages/Inquiry/types/IM";
import { CustomMessage } from "@/utils/imSdkUtils/sdkUtils";
import imgErr from "@/static/images/inquiry/imgErr.png";
import {useChat} from "@/hooks/useChat";
const { messageList } = useChat();
const props = withDefaults(defineProps<{
    payload: CustomMessage['payload']
}>(), {
    payload: () => ({
        data: "",
        description: CustomMessageTypeEnum.IMG
    })
})

const isShowErr = ref(false);
const onImgErr = () => {
    console.log("图片加载失败");
    isShowErr.value = true;
}

/** 预览图片 */
const previewImage = () => {
    const previewImages = [];
    messageList.value.forEach((item,index) => {
        if (item.payload.description === CustomMessageTypeEnum.IMG) {
            previewImages.push(JSON.parse(item.payload.data).originCdn || `error.png?${index}`);
        }
    });
   
    console.log(previewImages, "预览图片");
    
    uni.previewImage({
        urls: previewImages,
        current: JSON.parse(props.payload.data).originCdn
    })
}

</script>

<style lang="scss" scoped>
.img-msg{
    width: 240rpx;
    &-img{
        width: 240rpx;
        border-radius: 10rpx;
    }
    &-img-err{
        width: 240rpx;
        height: 320rpx;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 10rpx;
        background: #E8EAEC;
        border-radius: 10rpx;
        &-img{
            width: 100rpx;
            height: 100rpx;
        }
        &-text{
            font-size: 24rpx;
            color: #333333;
        }
    }
}
</style>
