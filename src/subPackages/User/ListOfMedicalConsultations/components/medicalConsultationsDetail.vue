<template>
  <view class="medicalConsultationsDetail-background">
    <image
        :src="medical_completeType[model.status].image_1"
        style="position: absolute; top:0; right: 0; width: 100%; z-index: 3; height: 576rpx"
    ></image>
    <image
        :src="medical_completeType[model.status].image_2"
        style="position: absolute; top:0; right: 0; width: 100%; z-index: 2; height: 576rpx"
    ></image>
    <image
        :src="medical_completeType[model.status].image_3"
        style="position: absolute; top:0; right: 0; width: 100%; z-index: 1; height: 576rpx"
    ></image>
    <Navigation @arrowLeftHander="handleBack()" :navBackgroundColor="'unset !important;'">
      <template #center>详情</template>
    </Navigation>
    <view class="medicalConsultationsDetail-top">
      <image
          :src="medical_completeType[model.status].image_icon"
          mode="aspectFit"
          style="height: 118rpx;
          width: 148rpx;"
      ></image>
      <view class="medicalConsultationsDetail-top-r">
        <view class="medicalConsultationsDetail-top-t">{{ medical_completeType[model.status].name }}</view>
        <view class="medicalConsultationsDetail-top-b">{{ medical_completeType[model.status].desc }}</view>
      </view>
    </view>
    <view class="medicalConsultationsDetail-underline"
          :style="{
            background:medical_completeType[model.status].underline_color
          }"
    ></view>
    <view class="medicalConsultationsDetail-bottom"
          :style="{
          height:medical_completeType[model.status].height,
          backgroundImage:`url(${medical_completeType[model.status].background_image})`
          }"
    >
      <view class="medicalConsultationsDetail-bottom-title">￥{{ (model.order_amount / 100).toFixed(1) }}</view>
      <view class="medicalConsultationsDetail-bottom-underline"></view>
      <view v-if="model.status === 4" class="medicalConsultationsDetail-messages">
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            退款金额
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            ￥{{ (model.order_amount / 100).toFixed(1) }}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            退款状态
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            ￥{{ model.refund_status?afterSaleStatic[model.refund_status]:''}}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            取消原因
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.cancel_reason }}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            取消时间
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.cancel_date }}
          </view>
        </view>
      </view>
      <view class="medicalConsultationsDetail-messages">
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            订单金额
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            ￥{{ (model.order_amount / 100).toFixed(1) }}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            订单编号
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.order_code }}
          </view>
        </view>
        <view class="medicalConsultationsDetail-messages-col">
          <view class="medicalConsultationsDetail-messages-col-l">
            下单时间
          </view>
          <view class="medicalConsultationsDetail-messages-col-r">
            {{ model.order_date }}
          </view>
        </view>
      </view>
      <view v-if="model.status === 0 || model.status === 1" class="medicalConsultationsDetail-bottom-btn">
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
          >取消订单</van-button>
      </view>
    </view>
  </view>
</template>

<script lang="ts" setup>
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import Navigation from "@/components/Navigation/index.vue";
import medicalConsultations from "../hooks/index"
const {
  Pharmaceutical_information_list,
  medical_completeType,
  afterSaleStatic
} = medicalConsultations()
const model = ref<any>(Pharmaceutical_information_list[0])
const count = ref<number>(0)
// 提交
async function handleBack() {
  count.value += 1
  model.value = Pharmaceutical_information_list[count.value]
}

onLoad(async (e) => {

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