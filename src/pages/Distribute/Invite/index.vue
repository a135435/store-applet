<template>
    <view class="notify" >
        按以下指引分享内容，客户注册成功后都能和你绑定。
    </view>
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
                <van-button type="primary" round block open-type="share" :loading="loading" loading-text="获取分享信息..." >将本小程序分享给好友或群</van-button>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts" >
import { ref } from "vue";
import invite1 from "@/static/images/distribution/invite1.png";
import invite2 from "@/static/images/distribution/invite2.png";
import distributeCover from "@/static/images/distribution/distributeCover.png";
import { onShareAppMessage,onShow } from '@dcloudio/uni-app';
import { isDef , isEmpty } from "@/utils/isUtils";
import {querySharingInfo} from "@/services/api/product";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
const systemStore = useSystemStoreWithoutSetup();

onShow(()=>{
    getInviteKey()
});
const loading = ref(false);
const getInviteKey = ()=>{
    if (isEmpty(systemStore.inviteKey)) {
        loading.value = true;
        querySharingInfo().then((res)=>{
            systemStore.setInviteKey(res);
        }).catch((err)=>{
            uni.showToast({
                title: `获取分享key失败${err}`,
                icon: 'none'
            })
        }).finally(()=>{
            loading.value = false;
        })
    }
}
onShareAppMessage(() => {
    return {
      title: '点击进入小程序',
      path: `/pages/Home/index?sharingInfo=${systemStore.inviteKey}`,
      imageUrl:distributeCover
    }
})

</script>
<style scoped lang="scss" >
.notify{
    height: 80rpx;
    width: 100%;
    font-weight: 500;
    font-size: 28rpx;
    color: #4DA4FF;
    line-height: 80rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
    background: #ECF5FF;
    border-radius: 16rpx;
    text-align: center;
    position: fixed;
    top: 0px;
    z-index: 99;
}
.invite_page{
    padding: 24rpx;
    padding-top: calc(80rpx + 24rpx);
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
}

</style>
<style>
page {
  background-color: #f5f5f5;
}
</style>