<template>
  <view class="medical-card" @click.stop="JumpTo('PrescriptionFormDetail')">
    <view class="medical-top">
      <text class="doctor-name">{{ info.patientName }}</text>
      <text class="doctor-position">{{ info.patientSex }} | {{info.patientAge}}岁</text>
      <view class="medical-type-red">处方单</view>
      <!--      :style="{background: ?'100%':''}"-->
      <view class="medical-static" >{{ PrescriptionStatus_list[info.status] }}</view>
    </view>
    <view class="medical-detail">
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">就诊医生：</text>
        <text class="medical-detail-col-r">{{ info.doctorName }} 主治医师</text>
      </view>
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">就诊科室：</text>
        <text class="medical-detail-col-r">{{ info.departmentName }}</text>
      </view>
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">诊断结果：</text>
        <text class="medical-detail-col-r">{{ info.clinicalDiagnosis }}</text>
      </view>
      <view class="medical-detail-col medical-detail-col-conclusion">
        <text class="medical-detail-col-l">开方时间：</text>
        <text class="medical-detail-col-r">{{ info.diagTime }}</text>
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
                  @click.stop="JumpTo('ListOfMedicalConsultations')">去支付</van-button>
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
                  @click.stop="placeOrder(props.info.id)">问诊记录</van-button>
    </view>
    <drugAbnormal v-model:show="showDrugAbnormal" />
  </view>
  <drugAbnormal v-model:show="showDrugAbnormal" />
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import { TherapyPres } from "@/services/api/Order";
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateTo } from '@/routes/utils/navigateUtils';
import { placeTherapyPresConfirmOrder } from '@/services/api/placeOrder';
import useCommon from "@/hooks/useCommon";
import DrugAbnormal from "@/subPackages/Inquiry/components/drugAbnormal.vue";
import pre from "@/subPackages/Prescription/ListOfPrescriptions/hooks/prescriptions";
import type {preCard} from "@/subPackages/Prescription/ListOfPrescriptions/hooks/type";
const { jumpToUrl } = useCommon()
const {PrescriptionStatus_list} = pre()
interface Props {
  info : preCard;
  placeOrderKey:any
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({
    id: '0',
    status: 0,
    diagTime: "string",
    clinicalDiagnosis: "string",
    patientName: "string",
    patientSex: "string",
    patientAge: 0,
    doctorName: "string",
    departmentName: "string",
    presRpList:[]
  }),
  placeOrderKey:null
})
const showDrugAbnormal = ref<boolean>(false)
const JumpTo = (str)=>{
  showDrugAbnormal.value = true
  // jumpToUrl(str, {})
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
    .medical-type-red{
      background: #FFF0EF;
      border-radius: 8rpx 8rpx 8rpx 8rpx;
      padding: 4rpx 8rpx;
      font-weight: 400;
      font-size: 20rpx;
      color: #FF6864;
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
