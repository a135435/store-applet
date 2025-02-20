<template>
    <view class="resultContainer">
        <view class="imgBox">
            <image class="img" :src="addOrderSuccess" mode="widthFix" />
        </view>
        <view class="text">
            <view class="textTitle">订单创建成功</view>
            <view class="textHint">请将订单分享给客户，客户点击分享的订单即可打开订单详情页，点击【去支付】按钮完成支付。</view>
        </view>
        <view class="btnGroup">
            <van-button type="primary" round block open-type="share" :dataset="{orderCode}" >
                将订单发送给客户
            </van-button>
            <van-button  round block  custom-style="background:#ECF5FF;color:#4DA4FF;margin-top:24rpx;border:none;" @click="toPay" >
                帮助客户付款
            </van-button>
            <van-button  round block  custom-style="background:#ECF5FF;color:#4DA4FF;margin-top:24rpx;border:none;" @click="backTo" >
                返回代下单首页
            </van-button>
        </view>
    </view>
</template>

<script lang="ts" setup>
import addOrderSuccess from "@/static/images/order/addOrderSuccess.png"
import { onLoad } from "@dcloudio/uni-app";
import { ref } from "vue"
import { reLaunch,redirectTo,navigateTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
import useShare from './hooks/useShare';
let onShareAppMessage
const orderCode = ref(null)
onLoad((e)=>{
    orderCode.value = e.orderCode
     useShare({
        title:"请您查看订单详情并付款"
    })
})
const backTo = ()=>{
    reLaunch({url:RouteName.OrderAgent})
}
const toPay = ()=>{
    navigateTo({
        url: RouteName.Pay,
        props: { orderCode: orderCode.value,placeOrder:1 }
    })
}
</script>

<style lang="scss" scoped>
.resultContainer {
    padding: 152rpx 80rpx;
    box-sizing: border-box;
    text-align: center;

    .imgBox {
        width: 234rpx;
        margin-left: 218rpx;
        .img {
            width: 100%;
        }
    }

    .text {
        margin-top: 32rpx;
        .textTitle {
            font-size: 32rpx;
            color: #333333;
            font-weight: bold;
        }
        .textHint {
            margin-top: 24rpx;
            font-size: 24rpx;
            line-height: 38rpx;
            color: #666666;
        }
    }

    .btnGroup {
        margin-top: 96rpx;
    }
}
</style>