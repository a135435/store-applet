<template>
    <view class="img-msg">
        <image class="img-msg-img" :src="imgSrc" mode="widthFix" />
    </view>
</template>

<script setup lang="ts">
import defaultImg from "@/static/images/user/defaultAvatar.jpg";
const props = withDefaults(defineProps<{
    imgSrc: string
}>(), {
    imgSrc: defaultImg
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
