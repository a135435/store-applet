<template>
  <view class="message-card" @click="JumpTo('PrescriptionFormDetail')">
    <view class="message-top">
      <van-image round width="112rpx" height="112rpx" :src='medicalDoctor'/>
      <view class="message-title">
        <view class="message-text">
          <view class="message-text-r">
            <text class="doctor-name">王小强</text>
            <text class="doctor-position">主任医师 | 呼吸内科</text>
          </view>
          <view class="message-time">16：05</view>
        </view>
        <view class="message-chatting">
          [16：05]
        </view>
      </view>
    </view>
  </view>
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import medicalDoctor from '@/static/images/user/medicalConsultation/medicalDoctor.png'
import { TherapyPres } from "@/services/api/Order";
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateTo } from '@/routes/utils/navigateUtils';
import { placeTherapyPresConfirmOrder } from '@/services/api/placeOrder';
import cartEmpty from "@/static/images/cart/empty.png";
import {OrderStatusEnum} from "@/subPackages/Order/hooks/showConfigEum";
import FooterBtn from "@/subPackages/User/UserBuyerEdit/components/footerBtn.vue";
import useCommon from "@/hooks/useCommon";
const { jumpToUrl } = useCommon()
interface Props {
  info : any;
  placeOrderKey:any
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({}),
  placeOrderKey:null
})
const JumpTo = (str)=>{
  jumpToUrl(str, {})
}

const placeOrder = async(id) => {
  //下单
  try{
    let res;
    if(props.placeOrderKey == 1){
      res = await placeTherapyPresConfirmOrder(id);
    }else{
      res = await TherapyPres(id);
    }
    const orderInfo = encodeURIComponent(JSON.stringify(res));
    // navigateTo({
    //     // url:`/pages/Order/confirmOrder/index?orderInfo=${orderInfo}`
    //     url:RouteName.OrderConfirm,
    //     props:{
    //         orderInfo:orderInfo,
    //         placeOrder:props.placeOrderKey
    //     }
    // })
    if (props.info.orderJumpFlag === 1){
      // 跳转收银台
      await navigateTo({
        url: RouteName.Pay,
        props: {
          orderCode: props.info.orderCode,
          placeOrder: props.placeOrderKey
        }
      })
    }else if (props.info.orderJumpFlag === 0){
      // 跳转订单确认
      await navigateTo({
        url: RouteName.OrderConfirm,
        props: {
          orderInfo: orderInfo,
          placeOrder:props.placeOrderKey
        }
      })
    }else if (props.info.orderJumpFlag === 2){
      // 订单详情页
      await navigateTo({
        url: RouteName.OrderDetail,
        props: {
          orderCode: props.info.orderCode,
          placeOrder: props.placeOrderKey
        }
      })
    }
  }
  catch (e) {
    await uni.showToast({
      title: `处方单确认失败：${e}`,
      icon: "error",
      mask: true
    });
  }
}
</script>
<style scoped lang="scss" >
.message-card{
  // padding: 40rpx;
  box-sizing: border-box;
  background-color: white;
  .message-top{
    display: flex;
    position: relative;
    padding: 32rpx 24rpx 24rpx 24rpx;
    .message-title{
      padding-left: 20rpx;
      width: 100%;
      .message-text{
        display: flex;
        width: 100%;
        justify-content: space-between;
        .doctor-name{
          font-weight: 500;
          font-size: 32rpx;
          color: #333333;
          line-height: 48rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
        .doctor-position{
          padding: 8rpx 16rpx 8rpx 8rpx;
          font-weight: 400;
          font-size: 26rpx;
          color: #666666;
          line-height: 36rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
        .message-time{
          padding: 12rpx 0 4rpx 0;
          font-weight: 400;
          font-size: 24rpx;
          color: #666666;
          line-height: 32rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
      }
      .message-chatting{
        padding-top: 8rpx;
        font-weight: 400;
        font-size: 28rpx;
        color: #999999;
        line-height: 44rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
    }
  }
}
</style>
