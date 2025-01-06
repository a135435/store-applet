<template>
    <view class="customer_list" >
        <view class="customer_card" v-for="item in 3" >
            <view class="customer_img">
              <van-image :src="brokerageIcon" width="100%" height="100%" />
            </view>
            <view class="customer_info">
              <view class="customer_name">用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟用户嘟嘟</view>
              <view class="customer_phone">2022-13-12 14:25:03 加入</view>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts" >
import brokerageIcon from "@/static/images/distribution/brokerage.png";

</script>
<style scoped lang="scss" >
.customer_list{
    padding: 24rpx;
    box-sizing: border-box;
    .customer_card{
        background: #FFFFFF;
        border-radius: 16rpx;
        display: flex;
        gap: 20rpx;
        padding: 20rpx 36rpx 36rpx 36rpx;
        box-sizing: border-box;
        margin-bottom: 20rpx;
        .customer_img{
            width: 72rpx;
            height: 72rpx;
            flex-shrink: 0;
        }
        .customer_name{
            // 文本两行溢出隐藏
            overflow: hidden;
            text-overflow: ellipsis;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            font-size: 28rpx;
            color: #333333;
            font-weight: bold;
        }
        .customer_phone{
            font-size: 24rpx;
            color: #999999;
            margin-top: 4rpx;
        }
    }
}
</style>
<style>
page {
  background-color: #f5f5f5;
}
</style>