<template>
  <view class="pre-box">
    <view class="pre-top">
      <text>处方状态:</text>
      <text style="color: #1677FF;margin: 0 8rpx;">{{ PrescriptionStatus_list[preFrom.status] }}</text>
      <text>{{ preFrom.expireTime }}</text>
    </view>
    <view class="pre-detail">
      <view class="pre-detail-top">
        <view class="pre-detail-top-department">{{ preFrom.webHospitalName }}</view>
        <view class="pre-detail-top-pre">处方笺</view>
        <!-- 自定义下划线 -->
        <view class="pre-detail-top-underline"></view>
        <view class="pre-detail-seal">
          <view class="pre-detail-seal-text">普通处方</view>
        </view>
      </view>
      <view class="pre-basic-information">
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">患者信息：</text>
          <text class="pre-basic-information-col-r">{{ preFrom.patientName }} | {{ preFrom.patientSex }} | {{ preFrom.patientAge }}岁</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">就诊科室：</text>
          <text class="pre-basic-information-col-r">{{ preFrom.departmentName }}</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">费别：</text>
          <text class="pre-basic-information-col-r">自费</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">开方时间：</text>
          <text class="pre-basic-information-col-r">{{ preFrom.diagTime }}</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">处方ID：</text>
          <text class="pre-basic-information-col-r">{{ preFrom.id }}</text>
        </view>
      </view>
      <view class="pre-detail-card">
        <view class="pre-title">
          <view class="pre-title-icon"></view>
          临床诊断
        </view>
        <view class="pre-btn-box">
          <view v-for="(item,index) in preFrom.clinicalDiagnosis.split(',')"
                class="pre-btn check"
                :key="index"
          >
            {{ item }}
          </view>
        </view>
      </view>
      <view class="pre-detail-card" style="padding-right: 184rpx;">
        <view class="pre-title">
          <view class="pre-title-icon"></view>
          处方信息
        </view>
        <PharmaceuticalInformation :Pharmaceutical_information_list = Pharmaceutical_information_list></PharmaceuticalInformation>
      </view>
      <view class="pre-detail-bottom">
        <view class="pre-detail-bottom-signature">
          医师：
        </view>
        <view class="pre-detail-bottom-signature">
          审核：
        </view>
      </view>
    </view>
    <view class="pre-bottom">
      查看原始处方<van-icon name="arrow" />
    </view>
    <view class="footer">
      <van-button
          @click="viewPres()"
          round
          block
          custom-style="background: #1677FF;
          font-weight: 500;
          font-size: 32rpx;
          color: #FFFFFF;
          line-height: 40rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;"
      >去支付</van-button>
    </view>
  </view>
</template>

<script lang="ts" setup>
import { ref } from "vue";
import {onLoad, onShow} from "@dcloudio/uni-app";
import {GetFormulary, MyPrescript} from '@/services/api/prescription';
import PharmaceuticalInformation from "@/components/PharmaceuticalInformation/index.vue";
import {queryPagePurchaseAgentPres} from "@/services/api/placeOrder";
import type {preObj} from "@/subPackages/Prescription/ListOfPrescriptions/hooks/type";
import pre from "@/subPackages/Prescription/ListOfPrescriptions/hooks/prescriptions"
import type {AdministrationMethod, DosageFrequency, DosageUnit} from "@/enum/prescriptionsEnum";
import pharmaceuticalInformation from "@/components/PharmaceuticalInformation/hook/pharmaceuticalInformation";
import {navigateTo} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import {useCommon} from "@/hooks";
const { jumpToUrl } = useCommon()
const {preFrom, PrescriptionStatus_list} = pre()
const ID = ref<string>('')
// 表单信息
const model = ref<preObj>(preFrom);
const Pharmaceutical_information_list = [
    {
      id: 0,
      productName: '地蓝片',
      specName: '0.1g*24片',
      routeOfAdministration: 0,
      routeOfAdministrationOther: '1111',
      frequencyOfAdministration: 0,
      frequencyOfAdministrationOther: '2222',
      dosage: 22,
      dosageUnits: 0,
      count: 10
    },{
      id: 0,
      productName: '地蓝片',
      specName: '0.1g*24片',
      routeOfAdministration: 1,
      routeOfAdministrationOther: '4444',
      frequencyOfAdministration: 1,
      frequencyOfAdministrationOther: '333',
      dosage: 11,
      dosageUnits: 1,
      count: 8
    },{
      id: 0,
      productName: '地蓝片',
      specName: '0.1g*24片',
      routeOfAdministration: 2,
      routeOfAdministrationOther: '555',
      frequencyOfAdministration: 2,
      frequencyOfAdministrationOther: '666',
      dosage: 22,
      dosageUnits: 0,
      count: 5
    },{
      id: 0,
      productName: '地蓝片',
      specName: '0.1g*24片',
      routeOfAdministration: 3,
      routeOfAdministrationOther: '777',
      frequencyOfAdministration: 3,
      frequencyOfAdministrationOther: '888',
      dosage: 34,
      dosageUnits: 1,
      count: 3
    },{
      id: 0,
      productName: '地蓝片',
      specName: '0.1g*24片',
      routeOfAdministration: 4,
      routeOfAdministrationOther: '',
      frequencyOfAdministration: 4,
      frequencyOfAdministrationOther: '',
      dosage: 12,
      dosageUnits: 1,
      count: 2
    }
    ]
// 提交
async function preInt() {
  // try{
  //   let resp = await GetFormulary(ID.value)
  //   if(resp){
  //     form.value = resp.records
  //   }
  //   if(resp.records.length == 0){
  //     emptyRef.value = true
  //   }
  //   loading.value = false
  // }
  // catch(e){
  //   console.log(e)
  // }
}
const viewPres = ()=>{
  // jumpToUrl('OrderConfirm',{
  //   orderInfo: orderInfo,
  //   placeOrder:props.placeOrderKey
  // })
}
onShow(()=>{
  if (ID.value){
    preInt()
  }
})
onLoad(async (e) => {
  ID.value = e.id
});
</script>
<style scoped lang="scss">
.pre-box{
  background: #F3F3F3;
  height: calc(100vh - 180rpx);
  .pre-top{
    padding: 24rpx 0 16rpx 24rpx;
    font-weight: 400;
    font-size: 28rpx;
    color: #666666;
    line-height: 44rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
  }
  .pre-detail{
    background: #FFFFFF;
    border-radius: 16rpx 16rpx 16rpx 16rpx;
    height: calc(100vh - 180rpx - 168rpx - 48rpx);
    overflow-y: auto;
    padding: 24rpx;
    margin: 0 24rpx;
    .pre-detail-top{
      width: 100%;
      position: relative;
      text-align: center;
      .pre-detail-top-department{
        padding-top: 24rpx;
        font-weight: 400;
        font-size: 24rpx;
        color: #666666;
        line-height: 38rpx;
        font-style: normal;
        text-transform: none;
      }
      .pre-detail-top-pre{
        font-weight: 500;
        font-size: 28rpx;
        color: #333333;
        line-height: 38rpx;
        font-style: normal;
        text-transform: none;
      }
      .pre-detail-top-underline{
        background-color: #ebedf0;
        margin: 32rpx 0;
        height: 2rpx;
      }
      .pre-detail-seal{
        margin: 4rpx;
        position: absolute;
        top: 0;
        right: 0;
        border-radius: 3rpx 3rpx 3rpx 3rpx;
        border: 1rpx solid #EEEEEE;
        width: 56rpx;
        height: 56rpx;
        font-weight: 400;
        font-size: 15rpx;
        color: #333333;
        line-height: 23rpx;
        text-align: center;
        font-style: normal;
        text-transform: none;
        .pre-detail-seal-text{
          padding: 8rpx;
        }
      }
    }
    .pre-basic-information{
      margin-bottom: 24rpx;
      .pre-basic-information-col{
        margin-bottom: 24rpx;
        .pre-basic-information-col-l{
          font-weight: 400;
          font-size: 28rpx;
          color: #999999;
          line-height: 40rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
        .pre-basic-information-col-r{
          font-weight: 400;
          font-size: 28rpx;
          color: #333333;
          line-height: 40rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
      }
    }
    .pre-detail-card{
      margin: 24rpx 0;
      .pre-title{
        display: flex;
        font-weight: 500;
        font-size: 32rpx;
        color: #333333;
        line-height: 48rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
        .pre-title-icon{
          width: 6rpx;
          height: 24rpx;
          background: #1677FF;
          border-radius: 198rpx 198rpx 198rpx 198rpx;
          margin: 12rpx 16rpx 12rpx 0;
        }
      }
      .pre-btn-box{
        display: flex;
        flex-wrap: wrap;
        gap: 24rpx;
        padding: 12rpx 0 24rpx 0;
        .pre-btn{
          font-size: 28rpx;
          padding: 6rpx 24rpx;
          line-height: 44rpx;
          font-weight: 400;
          border-radius: 8rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
          background-color: #ECF5FF !important;
          color: #1677FF !important;
          border: 2rpx solid #1677FF;
        }
      }
    }
    .pre-detail-bottom{
      display: flex;
      margin: 48rpx 0;
      .pre-detail-bottom-signature{
        flex: 1;
        font-weight: 400;
        font-size: 28rpx;
        color: #999999;
        line-height: 40rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
    }
  }
  .pre-bottom{
    padding: 16rpx 0 24rpx 24rpx;
    font-weight: 400;
    font-size: 28rpx;
    color: #1677FF;
    line-height: 44rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
  }
}
.footer {
  box-sizing: border-box;
  width: 100%;
  position: fixed;
  bottom: 0;
  height: 180rpx;
  background-color: #ffffff;
  padding: 24rpx;
}
</style>