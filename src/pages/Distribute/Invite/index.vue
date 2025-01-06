<template>
    <view class="invite_page" >
        <view class="invite_card" >
            <view class="title" >方式1：分享商品</view>
            <view class="invite_img" >
                <van-image :src="invite1" height="454rpx" width="100%" />
            </view>
        </view>
        <view class="invite_card" >
            <view class="title" >方式2：分享短视频【平台需发布短视频】</view>
            <view class="invite_img" >
                <van-image :src="invite2" height="576rpx" width="100%" />
            </view>
        </view>
        <view class="invite_card" >
            <view class="title" >方式3：分享小程序</view>
            <view class="invite_btn" >
                <van-button type="primary" round block open-type="share" >将本小程序分享给好友或群</van-button>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts" >
import invite1 from "@/static/images/distribution/invite1.png";
import invite2 from "@/static/images/distribution/invite2.png";
import { onShareAppMessage } from '@dcloudio/uni-app'
onShareAppMessage(() => {
    return {
      title: '点击进入小程序',
      path: '/pages/Home/index?id=123'
    }
})

</script>
<style scoped lang="scss" >
.invite_page{
    padding: 24rpx;
}
.invite_card{
    background: #FFFFFF;
    border-radius: 16rpx;
    margin-bottom: 20rpx;
    padding: 24rpx;
    .title{
        font-size: 32rpx;
        font-weight: bold;
        color: #333333;
    }
    .invite_img,.invite_btn{
        margin-top: 24rpx;
    }
}
</style>
<style>
page {
  background-color: #f5f5f5;
}
</style>