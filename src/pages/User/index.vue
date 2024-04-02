<template>
    <view class="user">
        <view class="header" :style="customStyle" @click="loginFn">
            <view class="haeder-avatar">
                <!-- <image src="https://img.yzcdn.cn/vant/cat.jpeg" mode="scaleToFill" /> -->
                <van-image round width="120rpx" height="120rpx" :src="userInfo.img ? userInfo.img : defaultAvatar "  >
                    <van-loading slot="loading" type="spinner" size="20" vertical />
                </van-image>
            </view>
            <view class="header-info">
                <view class="info-name">{{ userInfo.nickname ? userInfo.nickname : '未设置昵称' }}</view>
                <!-- <view class="info-id">{{ userInfo.id }}</view> -->
            </view>
        </view>
        <!-- 我的订单 -->
        <view class="myOrder">
            <view class="recipeHintBox" v-if="recipeHint">
                <view class="recipeHint">
                    <view class="hintTitle">您有处方待使用</view>
                    <view class="hintBtn" @click="toPreDetail" >去使用</view>
                </view>
            </view>
            <view class="order" :class="recipeHint ? 'mt5' : 'mt2'">
                <view class="order-top">
                    <view class="order-title">我的订单</view>
                    <view class="order-all" @click="jumpTo(RouteName.Order,{active:0})">全部订单</view>
                    <view class="right-icon"><van-icon name="arrow" /></view>
                </view>

                <view class="order-content">
                    <view class="order-item" v-for="(item, index) in orderItems" :key="index" @click="jumpTo(item.url,item.props)">
                        <view class="item-img">
                            <image :src="item.img" mode="scaleToFill" />
                            <view class="van-badge" v-if="item.count">{{ item.count }}</view>
                        </view>
                        <view class="item-info">{{ item.name }}</view>
                    </view>
                </view>
            </view>
        </view>
        <!-- 我的服务 -->
        <view class="myService">
            <view class="service-top">
                <view class="service-title">我的服务</view>
            </view>
            <view class="service-content">

                <view class="service-item" v-for=" (item, index) in serviceItems " :key="index" @click="jumpTo(item.url,item.props)">
                    <view class="item-icon">
                        <image :src="item.img" mode="scaleToFill" />
                        <view class="van-badge" v-if="item.count">{{ item.count }}</view>
                    </view>
                    <view class="item-info">{{ item.name }}</view>
                </view>
            </view>
        </view>
    </view>
</template>

<script lang="ts" setup >
import { ref, reactive, computed } from 'vue'
import { userRectInfo } from './hooks/index'
import { onLoad, onShow } from "@dcloudio/uni-app";
import type { ItemInfo } from "./types"
import { getUserInfo , getPres } from "@/services/api/user";
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import defaultAvatar from '@/static/images/user/defaultAvatar.jpg';
import { navigateTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';

const userStore = useUserInfoStoreWithoutSetup();

const { getRectSizeInfo, rectInfo } = userRectInfo()
const userInfo = reactive({
    nickname: '',
    id: '',
    img: ''
})

onLoad(async () => {
    //获取头部信息
    getRectSizeInfo()
})

onShow(() => {
    if (userStore.token) {
        getUserInfoFn();
        getPresFn()
    }else{
        userInfo.nickname = '点此登录'
    }
})

// 获取个人信息
const getUserInfoFn = () => {
    getUserInfo().then((res) => {
        userInfo.nickname = res.nickname
        userInfo.id = res.id
        userInfo.img = res.img
        userStore.setUserInfo(res)

    }).catch((err) => {
        console.log(err);
    })
}


// 距离顶部距离
const customStyle = computed(() => {
    return {
        marginTop: `${rectInfo.value.mTSize + rectInfo.value.rectbtnHeight}px`
    }
})
// 是否有处方
const recipeHint = ref(false)
const preId = ref('')
const getPresFn = () => {
    getPres().then((res) => {
        preId.value = res?.id || '';
        recipeHint.value = !!res?.id;
    }).catch((err) => {
        console.log(err);
    })
}
// 去处方详情
const toPreDetail = () => {
    navigateTo({
        url:RouteName.PrescriptionDetail,
        props:{
            id:preId.value
        }
    })
}

const orderItems: ItemInfo[] = [
    {
        img: "../../static/images/user/waitPay.png",
        name: "待付款",
        url: RouteName.Order,
        props:{active:1},
        count: 0
    },
    {
        img: "../../static/images/user/waitConsign.png",
        name: "待发货",
        url: RouteName.Order,
        props:{active:2},
        count: 0
    },
    {
        img: "../../static/images/user/waitGather.png",
        name: "待收货",
        url: RouteName.Order,
        props:{active:3},
        count: 0
    }
]

const serviceItems: ItemInfo[] = [
    {
        img: "../../static/images/user/shippingAddress.png",
        name: "收货地址",
        url: RouteName.UserAddress,
        count: 0
    },
    {
        img: "../../static/images/user/myRecipe.png",
        name: "我的处方",
        url: RouteName.PrescriptionList,
        count: 0
    },
    {
        img: "../../static/images/user/setting.png",
        name: "设置",
        url: RouteName.UserSettings,
        count: 0
    }
]

const jumpTo = (url:RouteName,props:Record<string,string|number>): void => {
    navigateTo({url,props})
}

// 登录
const loginFn = () => {
    if (!userStore.token) {
        navigateTo({
            url: RouteName.Login
        })
    }
}

</script>

<style scoped lang="scss" >
.user {
    padding: 40rpx;
    box-sizing: border-box;

    .header {
        display: flex;

        .haeder-avatar {
            width: 120rpx !important;
            height: 120rpx;
            border-radius: 50%;
            overflow: hidden;
            margin-right: 40rpx;

            image {
                width: 100%;
                height: 100%;
            }
        }

        .header-info {
            display: flex;
            width: calc( 100% - 120rpx - 40rpx ) !important;
            flex-direction: column;
            justify-content: center;

            .info-name {
                font-size: 32rpx;
                font-weight: bold;
            }

            .info-id {
                font-size: 28rpx;
                color: #999;
            }
        }
    }

    .myOrder {
        .recipeHintBox {
            background: linear-gradient(90deg, #FF8902 0%, #FD4F01 100%);
            border-radius: 20rpx 20rpx 0 0;
            height: 140rpx;

            .recipeHint {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 20rpx;
                margin-top: 40rpx;

                .hintTitle {
                    font-size: 32rpx;
                    font-weight: bold;
                    color: #FEE9B4;
                }

                .hintBtn {
                    padding: 10rpx 20rpx;
                    background-color: #fff;
                    color: #FF5C00;
                    border-radius: 30rpx;
                    font-size: 24rpx;
                }
            }
        }

        .order {
            background: #fff;
            border-radius: 20rpx;

            &.mt5 {
                margin-top: -50rpx;
            }

            &.mt2 {
                margin-top: 20rpx;
            }

            .order-top {
                display: grid;
                grid-template-columns: 9fr 2.5fr 0.5fr;
                padding: 20rpx 20rpx;
                border-bottom: 1px solid #f5f5f5;

                .order-title {
                    font-size: 28rpx;
                    font-weight: bold;
                }

                .order-all {
                    font-size: 28rpx;
                    color: #999;
                }

                .right-icon {
                    font-size: 28rpx;
                    color: #999;
                }
            }

            .order-content {
                margin-top: 20rpx;
                padding: 20rpx;
                box-sizing: border-box;
                background-color: #fff;
                border-radius: 20rpx;
                display: flex;
                justify-content: space-around;

                .order-item {
                    width: 116rpx;
                    display: flex;
                    flex-direction: column;
                    align-items: center;

                    .item-img {
                        width: 60rpx;
                        height: 60rpx;

                        image {
                            width: 100%;
                            height: 100%;
                        }
                    }

                    .item-info {
                        font-size: 20rpx;
                    }
                }
            }
        }
    }

    .myService {
        margin-top: 40rpx;
        background: #fff;
        border-radius: 20rpx;

        .service-top {
            padding: 20rpx;
            border-bottom: 1px solid #f5f5f5;

            .service-title {
                font-size: 28rpx;
                font-weight: bold;
            }
        }

        .service-content {
            display: flex;
            padding: 20rpx;
            justify-content: space-around;
            box-sizing: border-box;
            height: 132rpx;

            .service-item {
                display: flex;
                flex-direction: column;
                align-items: center;
                width: 100rpx;

                .item-icon {
                    width: 48rpx;
                    height: 48rpx;

                    image {
                        width: 100%;
                        height: 100%;
                    }
                }

                .item-info {
                    font-size: 20rpx;
                    margin-top: 10rpx;
                }
            }

        }
    }

    // 徽标
    .myService,
    .myOrder {

        .item-img,
        .item-icon {
            position: relative;

            .van-badge {
                position: absolute;
                top: -10rpx;
                right: -10rpx;
                width: 28rpx;
                height: 28rpx;
                background: red;
                color: #ffffff;
                font-size: 20rpx;
                text-align: center;
                line-height: 30rpx;
                border-radius: 50%;
            }
        }
    }

}</style>
<style lang="scss" >page {
    // 背景渐变
    background: linear-gradient(180deg, #FFEDE9 0%, #FFECD7 25%, #F8F8F8 50%, #F8F8F8 100%);
}</style>