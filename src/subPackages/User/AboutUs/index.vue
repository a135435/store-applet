<template>
    <view class="about-us">
        <view class="about-us-box" v-if="aboutUsInfo.title">
            <view class="about-us-title">{{ aboutUsInfo.title }}</view>
            <view class="about-us-time">{{ aboutUsInfo.createTime }}</view>
            <view class="about-us-content">
                <mp-html :content="aboutUsInfo.content" class="ql-editor" />
            </view>
       </view>
       <view class="emptyBox" v-if="!aboutUsInfo.title && !isLoading">
          <image class="emptyImg" :src="orderEmpty" />
          <view class="emptyNotice">暂无数据</view>
        </view>
    </view>
</template>

<script setup lang="ts">
import {onLoad} from "@dcloudio/uni-app";
import { getAboutUs } from "@/services/api/system";
import orderEmpty from "@/static/images/distribution/orderEmpty.png";
import {useMessages} from "@/hooks/S/useMessage"
import { ref } from "vue";
const {createMessageError,createMessageSuccess} = useMessages()
const isLoading = ref(false);
type AboutUsInfo = {
    title: string;
    content: string;
    createTime: string;
    updateTime: string;
}
const aboutUsInfo = ref<AboutUsInfo>({
    title: "",
    content: "",
    createTime:"",
    updateTime:""
});
onLoad(async () => { 
    isLoading.value = true;
    try {
        const res = await getAboutUs();
        if(res) {
            aboutUsInfo.value = res
        }
    } catch (error) {
        createMessageError(error)
    } finally {
        isLoading.value = false;
    }
})
</script>
<style lang="scss" scoped>
.about-us {
    padding: 24rpx;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    .about-us-box {
        width: 100%;
        .about-us-title {
            font-size: 40rpx;
            color: #333;
            font-weight: bold;
            margin-bottom: 16rpx;
        }
        .about-us-time {
            font-size: 28rpx;
            color: #999;
            margin-bottom: 48rpx;
        }
        .about-us-content {
            width: 100%;
            padding: 0 34rpx;
            box-sizing: border-box;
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