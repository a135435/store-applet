<template>
  <view :class="['pre-box',model.status !== PrescriptionStatus.Available?'pre-height':'']">
    <view class="pre-top">
      <text>处方状态:</text>
      <text style="color: #1677FF;margin: 0 8rpx;">{{ PrescriptionStatus_list[model.status].name }}</text>
      <text v-if="model.status == PrescriptionStatus.Available">{{ Countdown(model.expireTime) }}</text>
    </view>
    <view :class="['pre-detail',model.status !== PrescriptionStatus.Available?'pre-detail-height':'']">
      <view class="pre-detail-top">
        <view class="pre-detail-top-department">{{ model.webHospitalName }}</view>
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
          <text class="pre-basic-information-col-r">{{ model.patientName }} | {{ model.patientSex }} | {{ model.patientAge }}岁</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">就诊科室：</text>
          <text class="pre-basic-information-col-r">{{ model.departmentName }}</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">费别：</text>
          <text class="pre-basic-information-col-r">自费</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">开方时间：</text>
          <text class="pre-basic-information-col-r">{{ model.diagTime }}</text>
        </view>
        <view class="pre-basic-information-col">
          <text class="pre-basic-information-col-l">处方ID：</text>
          <text class="pre-basic-information-col-r">{{ model.id }}</text>
        </view>
      </view>
      <view class="pre-detail-card">
        <view class="pre-title">
          <view class="pre-title-icon"></view>
          临床诊断
        </view>
        <view class="pre-btn-box">
          <view v-for="(item,index) in model.clinicalDiagnosis.split(',')"
                class="pre-btn check"
                :key="index"
          >
            {{ item }}
          </view>
        </view>
      </view>
      <view class="pre-detail-card" >
        <view class="pre-title">
          <view class="pre-title-icon"></view>
          处方信息
        </view>
        <view style="padding-right: 184rpx;" v-if="model.type == PrescriptionDrugType.WesternMedicine" >
          <PharmaceuticalInformation :Pharmaceutical_information_list = "model.presRpList" ></PharmaceuticalInformation>
        </view>
         <chineseMedicine v-else :rpList="model.presRpList" />
      </view>
      <view class="pre-detail-bottom">
        <view class="pre-detail-bottom-signature">
          医师：
          <van-image
              v-if="model.doctorSignImg"
              width="144rpx"
              height="72rpx"
              :src="model.doctorSignImg"
          >
            <van-loading slot="loading" type="spinner" size="20" vertical />
          </van-image>
        </view>
        <view class="pre-detail-bottom-signature">
          审核：
          <van-image
            v-if="model.pharmacistSignImg"
            width="144rpx"
            height="72rpx"
            :src="model.pharmacistSignImg"
          >
            <van-loading slot="loading" type="spinner" size="20" vertical />
          </van-image>
        </view>
      </view>
    </view>
    <view v-if="model.pdfMinioUrlPatient && model.pdfMinioUrlPatient !== '-1'" class="pre-bottom" @click="toAgreement">
      查看原始处方<van-icon name="arrow" />
    </view>
    <view v-if="model.status == PrescriptionStatus.Available" class="footer">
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
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
  <drugAbnormal v-model:show="showDrugAbnormal"  :errList="errList"/>
</template>

<script lang="ts" setup>
import { PrescriptionDrugType } from "@/enum/prescriptionsEnum"
import { ref } from "vue";
import {onLoad, onShow} from "@dcloudio/uni-app";
import {GetFormulary, MyPrescript} from '@/services/api/prescription';
import PharmaceuticalInformation from "@/components/PharmaceuticalInformation/index.vue";
import chineseMedicine from "@/subPackages/Prescription/ListOfPrescriptions/components/chineseMedicine.vue";
import medicalDoctor from "@/static/images/user/medicalConsultation/medicalDoctor.png"
import type {preObj} from "@/subPackages/Prescription/ListOfPrescriptions/hooks/type";
import pre from "@/subPackages/Prescription/ListOfPrescriptions/hooks/prescriptions"
import pharmaceuticalInformation from "@/components/PharmaceuticalInformation/hook/pharmaceuticalInformation";
import {useCommon} from "@/hooks";
import ToastBanner from "@/components/ToastBanner/index.vue";
import {previewDocumentByUrl} from "@/utils/fileUtils";
import {Pres, PresConfirmOrder} from "@/services/api/Order";
import {PrescriptionStatus} from "@/enum/prescriptionsEnum";
import DrugAbnormal from "@/subPackages/Inquiry/components/drugAbnormal.vue";
import {navigateTo} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
const { jumpToUrl } = useCommon()
const {preFrom, PrescriptionStatus_list, Countdown} = pre()
const messageRef = ref({
  msg:'',
  show:false,
})
const enum PrescriptionErrEnum {
  /** 已使用 */
  USED = "USED",
  /** 已失效 */
  EXPIRED = "EXPIRED",
  /** 库存不足 */
  UNDERSTOCK = "UNDERSTOCK"
}
const showDrugAbnormal = ref<boolean>(false)
const errList = ref<string[]>([])
const ID = ref<string>('')
// 表单信息
const model = ref<preObj>(preFrom);
// 提交
async function preInt() {
  try{
    let resp = await GetFormulary(ID.value)
    if(resp){
      model.value = {...resp}
    }
  }
  catch(e){
    console.log(e)
  }
}
const viewPres = async () => {
  uni.showLoading({
    title:'加载中',
    mask:true,
    icon:'loading'
  })
  PresConfirmOrder(ID.value).then(res => {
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
  // jumpToUrl('OrderConfirm',{
  //   orderInfo: orderInfo,
  //   placeOrder:props.placeOrderKey
  // })
}

const toAgreement = async () => {
  try {
    await previewDocumentByUrl(model.value.pdfMinioUrlPatient)
  } catch (e) {
    throw e
  }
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
.pre-height{
  height: 100vh;
}
.pre-detail-height{
  height: calc(100vh - 168rpx - 48rpx) !important;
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