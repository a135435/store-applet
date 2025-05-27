<template>
  <view class="medical-card" @click.stop="jumpToUrl('PrescriptionFormDetail', {id:info.id})">
    <view class="medical-top">
      <text class="doctor-name">{{ info.patientName }}</text>
      <text class="doctor-position">{{ info.patientSex }} | {{info.patientAge}}岁</text>
      <view class="medical-type-red">处方单</view>
      <!--      :style="{background: ?'100%':''}"-->
      <view class="medical-static" :style="{background:PrescriptionStatus_list[info.status].static_color}">{{ PrescriptionStatus_list[info.status].name }}</view>
    </view>
    <view class="medical-detail">
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">就诊医生：</text>
        <text class="medical-detail-col-r">{{ info.doctorName }}</text>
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
    <view v-if="info.status == PrescriptionStatus.Available" class="medical-bottom">
      <view class="medical-bottom-right"
                  @click.stop="JumpTo">去支付</view>
    </view>
    <drugAbnormal v-model:show="showDrugAbnormal"  :errList="errList"/>
  </view>
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import {Pres} from '@/services/api/Order';
import useCommon from "@/hooks/useCommon";
import { PresConfirmOrder } from "@/services/api/Order";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import DrugAbnormal from "@/subPackages/Inquiry/components/drugAbnormal.vue";
import pre from "@/subPackages/Prescription/ListOfPrescriptions/hooks/prescriptions";
import type {preCard} from "@/subPackages/Prescription/ListOfPrescriptions/hooks/type";
import {PrescriptionStatus} from "@/enum/prescriptionsEnum";
const { jumpToUrl } = useCommon()
const {PrescriptionStatus_list} = pre()
interface Props {
  info : preCard;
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
})
const enum PrescriptionErrEnum {
  /** 已使用 */
  USED = "USED",
  /** 已失效 */
  EXPIRED = "EXPIRED",
  /** 库存不足 */
  UNDERSTOCK = "UNDERSTOCK"
}
const errList = ref<string[]>([])
const showDrugAbnormal = ref<boolean>(false)
const JumpTo = ()=>{
  uni.showLoading({
    title:'加载中',
    mask:true,
    icon:'loading'
  })
  PresConfirmOrder(props.info.id).then(res => {
    console.log(res)
    navigateTo({
      url: RouteName.OrderConfirm,
      props: {
        orderInfo: encodeURIComponent(JSON.stringify(res)),
        presVersionType:1
      }
    })
  }).catch(err => {
    const error = JSON.parse(err)
    if (error.formularyErrorEnum == PrescriptionErrEnum.UNDERSTOCK) {
      showDrugAbnormal.value = true;
      const list = error.errorMsg.split("\n")
      errList.value = list.map(item => item.slice(2))
      console.log(errList.value, '---');
    } else {
      uni.showToast({
        title: `处方单${error.formularyErrorEnum == PrescriptionErrEnum.USED ? "已使用" : "已失效"}`,
        icon: 'none'
      })
    }
    uni.hideLoading()
  })
  // showDrugAbnormal.value = true
  // jumpToUrl(str, {})
}

</script>
<style scoped lang="scss" >
.medical-card{
  // padding: 40rpx;
  padding-bottom: 32rpx;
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
    height: 56rpx;
    padding:  0 24rpx;
    .medical-bottom-right{
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #1677FF;
      border-radius: 4px 4px 4px 4px;
      font-weight: 500;
      font-size: 14px;
      color: #FFFFFF;
      line-height: 22px;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 3px 12px;
      float: right;
    }
  }
}

</style>
