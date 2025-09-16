<template>
    <view class="business-qualification">
        <view v-if="list.length">
            <view class="business-qualification-title">行业资质</view>
            <view v-for="(item, index) in list" :key="index" class="business-qualification-box">
                <image class="business-qualification-img" lazy-load :src="item.imagePath"
                    @click="previewImage(item.imagePath)" mode="widthFix" />
                <!-- <van-image :lazy-load="true" width="100%" height="100%" :src="item.imagePath" /> -->
                 <view class="business-qualification-text">{{ item.qualificationName }}</view>
            </view>
        </view>
        <view class="emptyBox" v-if="!list.length && !isLoading">
            <image class="emptyImg" :src="orderEmpty" alt="" />
            <view class="emptyNotice">暂无资质展示</view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { ref } from 'vue';
import { getBusinessQualification } from "@/services/api/system";
import orderEmpty from "@/static/images/distribution/orderEmpty.png";
import { useMessages } from "@/hooks/S/useMessage"
const { createMessageError, createMessageSuccess } = useMessages()
const isLoading = ref(false);
const list = ref([]);
/** 预览图片 */
const previewImage = (url) => {
    uni.previewImage({
        urls: [url],
    })
}
onLoad(async () => {
    isLoading.value = true;
    try {
        const res = await getBusinessQualification();
        if (res) {
            list.value = res;
        }
    } catch (error) {
        createMessageError(error)
    } finally {
        isLoading.value = false;
    }
})
</script>
<style lang="scss" scoped>
.business-qualification {
    padding: 24rpx;
    width: 100%;
    height: 100%;
    box-sizing: border-box;

    .business-qualification-title {
        font-size: 40rpx;
        font-weight: bold;
        color: #333;
        white-space: pre-wrap;
        word-wrap: break-word;
        overflow-wrap: break-word;
        width: 100%;
        text-align: center;
        margin-bottom: 40rpx;
    }

    .business-qualification-box {
        display: flex;
        justify-content: center;
        align-items: center;
        flex-direction: column;
        width: 100%;
        margin-bottom: 40rpx;
        .business-qualification-text {
            font-size: 28rpx;
            color: #666;
            white-space: pre-wrap;
            word-wrap: break-word;
            overflow-wrap: break-word;
            width: 100%;
            text-align: center;
            margin-top: 24rpx;

        }
    }

    .emptyBox {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        margin-top: 200rpx;

        .emptyImg {
            width: 400rpx;
            height: 400rpx;
        }

        .emptyNotice {
            font-size: 28rpx;
            color: #666666;
        }
    }
}
</style>