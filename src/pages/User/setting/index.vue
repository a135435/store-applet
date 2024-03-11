<template>
    <view class="setting">
        <view class="userInfo">
            <view class="userInfo-title">个人信息</view>
            <van-cell-group :border="false">
                <van-cell title="我的头像" center is-link>
                    <button open-type="chooseAvatar" @chooseavatar="updateAvtar" >
                        <view>
                            <van-image round width="60rpx" height="60rpx" :src=userInfo.img></van-image>
                        </view>
                    </button>
                </van-cell>

                <van-cell title="我的昵称">
                    <input type="nickname" v-model="userInfo.nickname" @blur="changeNickname" >
                </van-cell>
                <van-cell title="手机号码" :value="userInfo.mobile"></van-cell>
                <view v-if="userInfo.authentication">
                    <van-cell title="身份证号码" :value="strReplace(1, 17, userInfo.idNo)"></van-cell>
                    <van-cell title="真实姓名" :value="strReplace(1, 5, userInfo.name)"></van-cell>
                    <van-cell title="性别" :value="userInfo.gender"></van-cell>
                </view>
                <view v-else>
                    <van-cell title="身份认证">
                        <view slot="right-icon" @click="toVerify" style="color: #1677FF;">去认证<van-icon name="arrow" />
                        </view>
                    </van-cell>
                </view>
            </van-cell-group>
        </view>
        <!-- 消息设置 -->
        <view class="messageSet">
            <view class="messageSet-title">消息设置</view>
            <van-cell-group :border="false">
                <van-cell title="接收微信通知" :border="true">
                    <view><van-switch :checked="checked" @change="onchange" size="24px" active-color="#FF4D00" /></view>
                </van-cell>
            </van-cell-group>
        </view>
        <!-- 底部按钮 -->
        <view class="footerBtn">
            <buttonGroup title="保存" @cancel="onCancel" @confirm="confirm" />
        </view>
    </view>
</template>

<script lang="ts" setup >
import { ref, reactive, computed } from 'vue'
import { strReplace, userRectInfo } from '../hooks/index'
import { onLoad, onShow } from "@dcloudio/uni-app";
import buttonGroup from "../components/buttonGroup.vue"
import { getUserInfo, editUserInfo , updateAvatar } from '@/services/api/user'
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
const userStore = useUserInfoStoreWithoutSetup();


// 消息设置
const checked = ref(false)
const onchange = ({ detail }) => {
    checked.value = detail
}
// 用户信息
const userInfo = reactive({
    img: 'https://img.yzcdn.cn/vant/cat.jpeg',
    nickname: '阳阳杨',
    mobile: '18888888888',
    idNo: '412825200114258967',
    name: '李子禾',
    gender: '男',
    authentication: false,
    id: ''
})

onShow(async () => {
    getUserInfoFn()
})

// 获取个人信息
const getUserInfoFn = () => {
    // 获取用户信息
    getUserInfo().then((res) => {
        userInfo.img = res.img
        userInfo.nickname = res.nickname
        userInfo.mobile = res.mobile
        userInfo.idNo = res.idNo
        userInfo.name = res.name
        userInfo.id = res.id
        if (userInfo.idNo && userInfo.name) {
            userInfo.authentication = true
            userStore.setUserInfo(res)
        }
    }).catch((err) => {
        console.log(err);
    })
}


// 更换头像
const updateAvtar = (e) => {
    console.log(e);
    const image = e.detail.avatarUrl
    
// TODO上传
}

// 修改昵称
const changeNickname = (e) => {
    console.log(e,'修改昵称');
    editUserInfoFn({ nickname: e.detail.value })
}

// 修改个人信息
const editUserInfoFn = (data) => {
    editUserInfo({ csid:userInfo.id,...data }).then((res) => {
        console.log(res);
    }).catch((err) => {
        console.log(err);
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

        ::v-deep .van-cell__value {
            color: black;
        }

        ::v-deep .van-cell__title {
            color: black !important;
        }
    }

    .messageSet {
        margin-top: 20rpx;
        background: #fff;
        border-radius: 16rpx;
    }

    .footerBtn {
        background: #fff;
        width: calc(100%);
        box-sizing: border-box;
        padding: 0rpx 20rpx 20rpx 20rpx;
        position: fixed;
        bottom: 0px;
        left: 0rpx;
    }
}

button::after {
    border: none;
}

button {
    position: relative;
    display: block;
    margin-left: auto;
    margin-right: auto;
    padding-left: 0px;
    padding-right: 0px;
    box-sizing: border-box;
    // font-size: 18px;
    text-align: center;
    text-decoration: none;
    // line-height: 1;
    line-height: 1.35;
    // border-radius: 5px;
    -webkit-tap-highlight-color: transparent;
    overflow: hidden;
    color: #000000;
    background-color: transparent;
    width: auto;
    height: auto;
    text-align: end;
}
</style>
<style>
page {
    background-color: #F8F8F8;
}
</style>