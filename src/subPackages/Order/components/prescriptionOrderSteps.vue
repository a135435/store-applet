<template>
  <view class="stepsWrapper" :class="infoMap[status].class">
    <view class="stepsText">{{ infoMap[status].name }}</view>
    <view class="stepsBox">
      <view class="stepsItem">
        <view class="stepsItem-icon">
          <view v-if="status == PrescriptionStatus.Pending">1</view>
          <image class="img" v-else :src="stepsSuccessIcon" mode="scaleToFill" />
        </view>
        <view class="stepsItem-title">填写信息</view>
      </view>
      <view class="stepsLineWrapper">
        <view class="stepsLine"></view>
      </view>
      <view class="stepsItem">
        <view class="stepsItem-icon">
          <view v-if="status == PrescriptionStatus.Pending">2</view>
          <image class="img" v-else :src="stepsSuccessIcon" mode="scaleToFill" />
        </view>
        <view class="stepsItem-title">提交处方</view>
      </view>
      <view class="stepsLineWrapper">
        <view class="stepsLine"></view>
      </view>
      <view class="stepsItem">
        <view class="stepsItem-icon">
          <view v-if="status == PrescriptionStatus.Pending">3</view>
          <image class="img" v-else :src="stepsWaitIcon" mode="scaleToFill" />
        </view>

        <view class="stepsItem-title">完成支付</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { PrescriptionStatus } from "@/enum/orderTypesEnum";
import stepsSuccessIcon from "@/static/images/order/confirmOrder/stepsSuccess.png";
import stepsWaitIcon from "@/static/images/order/confirmOrder/stepsWait.png";
const props = withDefaults(
  defineProps<{
    status?: PrescriptionStatus;
  }>(),
  {
    status: PrescriptionStatus.Pending,
  }
);

const infoMap = {
  [PrescriptionStatus.Pending]: {
    name: "购买处方药，提交订单后请补充处方信息",
    class: "prescription-type-wait",
  },
  [PrescriptionStatus.Issued]: {
    name: "医生已开方，请尽快付款",
    class: "prescription-type-success",
  },
};
</script>

<style scoped lang="scss">
$stepsColor: #999999;
@mixin radiusWrapper($background: #fff) {
  border-radius: 8px;
  box-sizing: border-box;
  padding: 14rpx 14rpx 0rpx 14rpx;
  background: $background;
}
.stepsWrapper {
  margin-bottom: 10px;
  .stepsText {
    font-size: 28rpx;
    text-align: center;
    margin-bottom: 20rpx;
  }
  .stepsBox {
    display: flex;
    justify-content: center;
    gap: 10rpx;
    @include radiusWrapper();
    padding: 32rpx;
    .stepsItem,
    .stepsLineWrapper {
      flex: 1;
    }
    .stepsItem {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10rpx;
      .stepsItem-icon {
        width: 40rpx;
        height: 40rpx;
        font-size: 28rpx;
        background: $stepsColor;
        border-radius: 50%;
        color: #fff;
        text-align: center;
      }
      .stepsItem-title {
        font-size: 24rpx;
        color: #666666;
      }
    }
    .stepsLineWrapper {
      width: 100rpx;
      height: 40rpx;
      display: flex;
      align-items: center;
      justify-content: center;
      .stepsLine {
        width: 100%;
        height: 6rpx;
      }
    }
  }
}

.prescription-type-wait {
  @include radiusWrapper(linear-gradient(180deg, #ffe2e2 0%, #ffffff 100%));
  color: #ff6864;
  .stepsLine {
    background: #eeeeee;
  }
}
.prescription-type-success {
  @include radiusWrapper(linear-gradient(180deg, #daffec 0%, #ffffff 100%));
  color: #3ed485;
  .img {
    width: 40rpx;
    height: 40rpx;
  }
  .stepsLine {
    background: #eef6ff;
  }
}
</style>
