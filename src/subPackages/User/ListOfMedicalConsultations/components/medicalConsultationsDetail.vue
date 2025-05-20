<template>
  <view class="medicalConsultationsDetail-background">
    <image
        :src="consultationStatus_List[model.consultationStatus].image_1"
        style="position: absolute; top:0; right: 0; width: 100%; z-index: 3; height: 576rpx"
    ></image>
    <image
        :src="consultationStatus_List[model.consultationStatus].image_2"
        style="position: absolute; top:0; right: 0; width: 100%; z-index: 2; height: 576rpx"
    ></image>
    <image
        :src="consultationStatus_List[model.consultationStatus].image_3"
        style="position: absolute; top:0; right: 0; width: 100%; z-index: 1; height: 576rpx"
    ></image>
    <Navigation @arrowLeftHander="GoBack()" :navBackgroundColor="'unset !important;'">
      <template #center>详情</template>
    </Navigation>
    <view class="medicalConsultationsDetail-top">
      <image
          :src="consultationStatus_List[model.consultationStatus].image_icon"
          mode="aspectFit"
          style="height: 118rpx;
          width: 148rpx;"
      ></image>
      <view class="medicalConsultationsDetail-top-r">
        <view class="medicalConsultationsDetail-top-t">{{ consultationStatus_List[model.consultationStatus].name }}</view>
        <view class="medicalConsultationsDetail-top-b">{{ consultationStatus_List[model.consultationStatus].desc }}</view>
      </view>
    </view>
    <view class="medicalConsultationsDetail-underline"
          :style="{
            background:consultationStatus_List[model.consultationStatus].underline_color
          }"
    ></view>
    <view class="medicalConsultationsDetail-bottom"
          :style="{
          height:consultationStatus_List[model.consultationStatus].height,
          backgroundImage:`url(${consultationStatus_List[model.consultationStatus].background_image})`
          }"
    >
      <view class="medicalConsultationsDetail-bottom-title">￥{{ (model.fee / 100).toFixed(1) }}</view>
      <view class="medicalConsultationsDetail-bottom-underline"></view>
      <view v-if="model.consultationStatus === 4" class="medicalConsultationsDetail-messages">
        <view v-if="model.fee" class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            退款金额
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            ￥{{ (model.fee / 100).toFixed(1) }}
          </view>
        </view>
        <view v-if="model.fee" class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            退款状态
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ afterSaleStatic[model.state]}}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            取消原因
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.cancelReason }}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            取消时间
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.cancelTime }}
          </view>
        </view>
      </view>
      <view class="medicalConsultationsDetail-messages">
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            订单金额
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            ￥{{ (model.fee / 100).toFixed(1) }}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            订单编号
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.code }}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            下单时间
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.createTime }}
          </view>
        </view>
      </view>
      <view v-if="model.consultationStatus === 0 || model.consultationStatus === 1" class="medicalConsultationsDetail-bottom-btn">
        <van-button
            round
            block
            custom-style="background: #1677FF;
            font-weight: 500;
            font-size: 28rpx;
            color: #FFFFFF;
            line-height: 40rpx;
            text-align: left;
            font-style: normal;
            border-radius: 16rpx 16rpx 16rpx 16rpx;
            text-transform: none;"
            @click="btnShow"
          >取消订单</van-button>
      </view>
    </view>
  </view>
  <van-dialog id="van-dialog" customClass="my-custom-class" @confirm="confirmBtn"/>
</template>

<script lang="ts" setup>
import {ref} from "vue";
import {onLoad, onShow} from "@dcloudio/uni-app";
import {navigateBack, navigateTo, redirectTo, switchTab} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import Navigation from "@/components/Navigation/index.vue";
import medicalConsultations from "../hooks/index"
import {useCommon} from "@/hooks";
import type {medicalConsultations_detail} from "@/subPackages/User/ListOfMedicalConsultations/hooks/type";
import {cancelPres, getPresDetail} from '@/services/api/user';
import Dialog from "@/wxcomponents/vant/dialog/dialog";
const {
  consultationStatus_List,
  afterSaleStatic
} = medicalConsultations()
const { handleBack } = useCommon()
const id = ref<string>('')
const model = ref<medicalConsultations_detail>({
  id: "",
  createTime: "",
  code: "",
  consultationStatus: 0,
  fee: 0,
  cancelTime: "",
  cancelReason: "",
  state: 0,
  refundAmount: 0
})
const count = ref<number>(0)
const btnShow = () =>{
  Dialog.confirm({
    title: '取消订单',
    message: '',
    confirmButtonColor:'#1677FF',
    cancelButtonColor:'#333333',
  })
}
const confirmBtn = async () => {
  cancelPres(id.value).then(e=>{
    redirectTo({
      url:RouteName.MedicalConsultationFormDetail,
      props:{
        id:id.value,
      }
    })
  }).catch(async err => {
    await uni.showToast({
      title: `${err}`,
      icon: "error",
      mask: true
    });
  })
}
const getDetail = async () => {
  await uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  try {
    model.value = await getPresDetail(id.value)
  } catch (e) {
    await uni.showToast({
      title: `${e}`,
      icon: "error",
      mask: true
    });
    setTimeout(async function () {
      await handleBack()
    },2000)
  } finally {
    uni.hideLoading();
  }
}
const GoBack = () => {
  navigateBack()
}

onLoad( (e) => {
  id.value = e.id
  getDetail()
});
</script>
<style scoped lang="scss">
.medicalConsultationsDetail-background{
  position: relative;
  width: 100vw;
  height: 100vh;
  background: #F8F8F8;
  .medicalConsultationsDetail-top{
    position: absolute;
    top: 236rpx;
    z-index: 4;
    display: flex;
    width: 100%;
    justify-content: center;
    .medicalConsultationsDetail-top-r{
      margin-left: 24rpx;
      .medicalConsultationsDetail-top-t{
        font-weight: 500;
        font-size: 40rpx;
        color: #1662CC;
        text-align: left;
        font-style: normal;
        text-transform: none;
        margin-top: 10rpx;
      }
      .medicalConsultationsDetail-top-b{
        font-weight: 400;
        font-size: 24rpx;
        color: #1662CC;
        line-height: 40rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
        margin-top: 4rpx;
      }
    }
  }
  .medicalConsultationsDetail-underline{
    z-index: 4;
    top: 402rpx;
    left: 32rpx;
    right: 32rpx;
    height: 20rpx;
    position: absolute;
    background: #378BFE;
    border-radius: 198rpx 198rpx 198rpx 198rpx;
  }
  .medicalConsultationsDetail-bottom{
    position: absolute;
    top: 385rpx;
    height: 656rpx;
    z-index: 4;
    width: 100vw;
    background-size: cover;
    .medicalConsultationsDetail-bottom-title{
      margin-top: 60rpx;
      font-weight: 400;
      font-size: 64rpx;
      color: #333333;
      font-style: normal;
      text-transform: none;
      text-align: center;
    }
    .medicalConsultationsDetail-messages{
      margin: 0 48rpx;
      .medicalConsultationsDetail-messages-col{
        display: flex;
        margin: 12rpx 24rpx;
        padding-top: 8rpx;
        .medicalConsultationsDetail-messages-col-l{
          font-weight: 400;
          font-size: 28rpx;
          color: #666666;
          line-height: 40rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
        .medicalConsultationsDetail-messages-col-r{
          font-weight: 400;
          font-size: 28rpx;
          color: #333333;
          line-height: 40rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
          margin-left: 16rpx;
        }
      }
    }
    .medicalConsultationsDetail-bottom-underline{
      border: 2rpx dashed #EEEEEE;
      text-align: center;
      z-index: 4;
      margin: 24rpx 72rpx 32rpx 72rpx;
    }
    .medicalConsultationsDetail-bottom-btn{
      width: calc(100vw - 500rpx);
      margin: auto;
      padding-top: 48rpx;
    }
  }
}
.my-custom-class {
  ::v-deep .van-dialog__header {
    font-weight: 400;
    font-size: 32rpx;
    color: #333333;
    line-height: 48rpx;
    text-align: center;
    font-style: normal;
    text-transform: none;
  }

  ::v-deep .van-button--default{
    font-weight: 400;
    font-size: 32rpx;
    line-height: 48rpx;
    text-align: center;
    font-style: normal;
    text-transform: none;
  }
}
</style>