<template>
  <view class="prescription-card msg-module-card">
    <view class="prescription-card-header">
      <image :src="prescriptionCardIcon" class="prescription-card-header-icon" mode="widthFix" />
      <view class="prescription-card-header-title">处方单</view>
      <view class="prescription-card-header-link">详情<van-icon name="arrow" /></view>
    </view>
    <view class="prescription-card-body">
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">患者</view>
        <view class="prescription-card-body-item-content">朱颜（男 82岁）</view>
      </view>
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">诊断</view>
        <view class="prescription-card-body-item-content">朱颜（男 82岁）</view>
      </view>
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">诊断</view>
        <view class="prescription-card-body-item-content"></view>
      </view>
      <van-divider custom-style="margin: 20rpx 0;" />
      <view class="prescription-card-footer">
        <van-button  color="#1677FF" type="info" @click="handlePay" >
        去支付
        </van-button>
      </view>
      
    </view>
  </view>
</template>

<script setup lang="ts">
import prescriptionCardIcon from "@/static/images/inquiry/prescriptionCardIcon.png";

const handlePay = () => {
  // navigateTo(RouteName.PAYMENT);
}

</script>

<style lang="scss" scoped>
@import "@/subPackages/Inquiry/css/dialogueStyle.scss";
.prescription-card{
  &-footer{
    display: flex;
    justify-content: flex-end;
  }
}

</style>
