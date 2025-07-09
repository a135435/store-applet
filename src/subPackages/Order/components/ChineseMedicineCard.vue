<template>
  <view class="chinese-medicine-card">
    <view class="card-header">
      <view class="medicine-title">中药方剂</view>
      <view class="price">
        <text class="currency">￥</text>
        <text class="amount">111{{ medicineInfo.price || '00.00' }}</text>
      </view>
    </view>

    <view class="card-content">
        <text class="label">剂数</text>
        <text class="value">×{{ medicineInfo.dosage || '1' }}</text>
    </view>

    <view class="card-footer"  @click="showPrescriptionDetail" >
        <view class="detail-text">处方详情</view>
        <view><van-icon name="arrow" size="28rpx" color="#333333" /></view>
    </view>
  </view>
</template>

<script setup lang="ts">

// 定义props
interface MedicineInfo {
  price?: string | number;
  dosage?: string | number;
  prescriptionId?: string;
  medicineName?: string;
}

const props = defineProps<{
  medicineInfo?: MedicineInfo;
}>();

// 定义emits
const emit = defineEmits<{
  (e: 'showDetail', prescriptionId: string): void;
}>();

// 显示处方详情
const showPrescriptionDetail = () => {
  if (props.medicineInfo?.prescriptionId) {
    emit('showDetail', props.medicineInfo.prescriptionId);
  } else {
    // 默认行为，可以跳转到处方详情页面
    uni.navigateTo({
      url: '/subPackages/Order/PrescriptionDetail/index'
    });
  }
};
</script>
<style scoped lang="less">
.chinese-medicine-card {
  background: #FFFFFF;
  border-radius: 16rpx;

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24rpx;

    .medicine-title {
      font-size: 32rpx;
      font-weight: 600;
      color: #333333;
    }

    .price {
      display: flex;
      align-items: baseline;

      .currency {
        font-size: 24rpx;
        color: #333333;
        margin-right: 4rpx;
      }

      .amount {
        font-size: 36rpx;
        font-weight: 600;
        color: #333333;
      }
    }
  }

  .card-content {
    margin-bottom: 32rpx;
      display: flex;
      align-items: center;
      justify-content: space-between;

      .label {
        font-size: 28rpx;
        color: #666666;
        margin-right: 16rpx;
      }

      .value {
        font-size: 28rpx;
        color: #999999;
        font-weight: 500;
      }
  }

  .card-footer {
    background: #F8F8F8;
    border-radius: 8rpx 8rpx 8rpx 8rpx;
    height: 80rpx;
    padding: 20rpx;
    box-sizing: border-box;
    
      display: flex;
      justify-content: space-between;
      align-items: center;
      .detail-text {
        font-size: 28rpx;
        color: #333333;
      }

      .arrow {
        font-size: 24rpx;
        color: #CCCCCC;
        font-weight: bold;
      }
  }
}
</style>