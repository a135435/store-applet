<template>
  <view class="medical-card">
    <view class="medical-top">
      <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="48rpx" height="48rpx" :src='medicalDoctor'/>
      <text class="doctor-name">王小强</text>
      <text class="doctor-position">中医内科</text>
      <view class="medical-type">图文问诊</view>
<!--      :style="{background: ?'100%':''}"-->
      <view class="medical-static" >待支付</view>
    </view>
    <view class="medical-detail">
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">病情描述：</text>
        <text class="medical-detail-col-r">咳嗽，三天</text>
      </view>
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">就诊人：</text>
        <text class="medical-detail-col-r">**紫 88岁 男</text>
      </view>
      <view class="medical-detail-col medical-detail-col-conclusion">
        <text class="medical-detail-col-l">下单时间：</text>
        <text class="medical-detail-col-r">2025-01-21 12：09</text>
      </view>
    </view>
    <view class="medical-bottom">
      <van-button custom-style="background: #1677FF;
      border-radius: 4px 4px 4px 4px;
      font-weight: 500;
      font-size: 14px;
      color: #FFFFFF;
      line-height: 22px;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 6rpx 24rpx;
      float:right;
      height: 56rpx;"
      @click="viewPres(props.info.id)">去支付</van-button>
      <van-button custom-style="background: #ECF5FF;
      border-radius: 8rpx 8rpx 8rpx 8rpx;
      font-weight: 500;
      font-size: 28rpx;
      color: #1677FF;
      line-height: 44rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 6rpx 24rpx;
      float:right;
      height: 56rpx;
      margin-right: 16rpx;"
      @click="placeOrder(props.info.id)">问诊记录</van-button>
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

interface Props {
  info : any;
  placeOrderKey:any
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({}),
  placeOrderKey:null
})
const viewPres = (id)=>{
  navigateTo({
    url: RouteName.PrescriptionDetail,
    props:{
      id:id,
      placeOrderKey:props.placeOrderKey
    }
  })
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
.medical-card{
  // padding: 40rpx;
  box-sizing: border-box;
  background-color: white;
  border-radius: 24rpx 24rpx 24rpx 24rpx;
  .medical-top{
    display: flex;
    position: relative;
    padding: 32rpx 24rpx 24rpx 24rpx;
    .doctor-name{
      padding: 6rpx 0 6rpx 16rpx;
      font-weight: 500;
      font-size: 32rpx;
      color: #333333;
      line-height: 36rpx;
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
    .medical-type{
      background: #EDFCF4;
      border-radius: 8rpx 8rpx 8rpx 8rpx;
      padding: 4rpx 8rpx;
      font-weight: 400;
      font-size: 20rpx;
      color: #4BE092;
      height: 36rpx;
      line-height: 36rpx;
      margin-top: 4rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
    }
    .medical-static{
      position: absolute;
      right: 0;
      top: 0;
      border-radius: 0 24rpx 0 24rpx;
      padding: 8rpx 24rpx;
      background: #FF6864;
      font-weight: 400;
      font-size: 24rpx;
      color: #FFFFFF;
      line-height: 32rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
    }
  }
  .medical-detail{
    background: #F8F8F8;
    border-radius: 16rpx 16rpx 16rpx 16rpx;
    padding: 16rpx 24rpx;
    margin: 0 24rpx 24rpx 24rpx;
    .medical-detail-col{
      margin-bottom: 24rpx;
      .medical-detail-col-l{
        font-weight: 400;
        font-size: 28rpx;
        color: #999999;
        line-height: 40rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
      .medical-detail-col-r{
        font-weight: 400;
        font-size: 28rpx;
        color: #333333;
        line-height: 40rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
    }
    .medical-detail-col-conclusion{
      margin-bottom: 0;
    }
  }
  .medical-bottom{
    width: 100%;
    height: 56rpx;
    padding: 24rpx 0 32rpx 0;
  }
}
.goods{
  padding: 20rpx;
  .zan{
    text-align: center;
  }
  .goods-info{
    display: flex;
    font-size: 30rpx;
    .goods-img{
      image {
        width: 150rpx;
        height: 150rpx;
        border-radius: 10rpx;
      }
    }
    .goods-name{
      flex: 1;
      margin-left: 10rpx;
      .title{
        // width: 100%;
        font-weight: bold;


      }
      .spec{
        width: 100%;
        display: flex;
        justify-content: flex-end;
        margin-top: 10rpx;
      }

    }
  }
  .diagnosis{

    background-color: #F8F8F8;
    font-size: 30rpx;
    padding: 14rpx;
    margin-top: 10rpx;
    font-size: 26rpx;
    box-sizing: border-box;
  }
}
.preText-ellipsis{
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}
.buttonGroup {
  display: flex;
  background: #fff;
  padding: 10rpx;
  box-sizing: border-box;
  // font-weight: 600;
  .btnLeft {
    flex: 1;
    ::v-deep button {
      width: 100%;
      height: 65rpx !important;
      color: var(--primary-color) !important;
    }
  }

  .btnRight {
    margin-left: 10rpx;
    flex: 1;
    ::v-deep button {
      width: 100%;
      color: #F8F8F8 !important;
      height: 65rpx !important;

    }
  }
}

</style>
