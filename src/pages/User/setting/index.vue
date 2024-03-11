<template>
    <view class="setting"  >
        <view class="userInfo">
            <view class="userInfo-title">个人信息</view>
            <van-cell-group :border="false">
                <van-cell title="我的头像" center is-link @click="updateAvtar" >
                    <view>
                        <image src="https://img.yzcdn.cn/vant/cat.jpeg" mode="scaleToFill"
                            style="width: 60rpx; height: 60rpx; border-radius: 50%;" />
                    </view>
                </van-cell>
                <van-cell title="我的昵称" >
                    <input type="text" v-model="userInfo.nickName"  >
                </van-cell>
                <van-cell title="手机号码" :value="strReplace(3,7,userInfo.phone)"></van-cell>
                <view v-if="userInfo.authentication" >
                    <van-cell title="身份证号码" :value="strReplace(1,17,userInfo.cardId) "></van-cell>
                    <van-cell title="真实姓名" :value="strReplace(1,5,userInfo.name)"></van-cell>
                    <van-cell title="性别" :value="userInfo.sex"></van-cell>
                </view>
                <view v-else >
                    <van-cell title="身份认证" >
                        <view slot="right-icon" @click="toVerify" style="color: #1677FF;" >去认证<van-icon name="arrow" /></view>
                    </van-cell>
                </view>
            </van-cell-group>
        </view>

        <!-- 消息设置 -->
        <view class="messageSet">
            <view class="messageSet-title">消息设置</view>
            <van-cell-group :border="false">
                <van-cell title="接收微信通知" :border="true" >
                    <view><van-switch :checked="checked" @change="onchange" size="24px" active-color="#FF4D00" /></view>
                </van-cell>
            </van-cell-group>
        </view>

        <!-- 底部按钮 -->
        <view class="footerBtn" >
                <buttonGroup title="保存" @cancel="onCancel" @confirm="confirm" />
        </view>
    </view>
</template>

<script lang="ts" setup >
import { ref, reactive ,computed } from 'vue'
import { strReplace ,userRectInfo } from '../hooks/index'
import buttonGroup from "../components/buttonGroup.vue"

// 消息设置
const checked = ref(false)
const onchange = ({ detail }) => {
    checked.value = detail
}

// 用户信息
const userInfo = reactive({
    avatar: 'https://img.yzcdn.cn/vant/cat.jpeg',
    nickName: '阳阳杨',
    phone: '18888888888',
    cardId: '412825200114258967',
    name: '李子禾',
    sex:'男',
    authentication: false
})

// 更换头像
const updateAvtar = () => {
    uni.chooseImage({
        count: 1,
        success: (res) => {
            console.log(res,'成功');
        },
        fail: (err) => {
            console.log(err,'失败');
        }
    })
    
}

// 跳转到认证页面
const toVerify = () => {
    uni.navigateTo({
        url: '/pages/User/verify/index'
    })
}
// 取消回调
const onCancel = () => {
    console.log('取消');
    
}
// 保存回调
const confirm = () => {
    console.log('保存');
    
}
</script>

<style lang="scss" scoped >
.setting {
    padding: 20rpx;
    box-sizing: border-box;

    .userInfo-title,
    .messageSet-title {
        font-size: 32rpx;
        font-weight: bold;
        padding: 20rpx 20rpx 0rpx 25rpx;
    }

    .userInfo {
        background: #fff;
        border-radius: 16rpx;
        ::v-deep .van-cell__value{
            color: black;
        }
        ::v-deep .van-cell__title{
            color: black !important;
        }
    }

    .messageSet {
        margin-top: 20rpx;
        background: #fff;
        border-radius: 16rpx;
    }
    .footerBtn{
        background: #fff;
        width: calc(100%);
        box-sizing: border-box;
        padding: 0rpx 20rpx 20rpx 20rpx;
        position: fixed;
        bottom: 0px;
        left: 0rpx;
    }
}
</style>
<style>
page {
    background-color: #F8F8F8;
}
</style>