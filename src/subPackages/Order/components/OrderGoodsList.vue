<template>
  <view class="details-message">
    <van-row gutter="">
      <van-col span="8">
        <view class="details-title" style="margin-bottom: 20rpx">商品信息</view>
      </van-col>
    </van-row>
    <template v-if="!isChineseMedicine">
      <van-row v-for="(item,index) in props.order.orderItemDTOList" :key="index">
        <van-col span="5">
          <van-image radius="16rpx" width="112rpx" fit="contain" height="112rpx" :src="item.productImgPath" />
        </van-col>
        <van-col span="19">
          <van-row>
            <van-col :span="isIntegral=='1'?14:18">
              <text class="details-top-r no-break">{{ productStr(item) }}</text>
            </van-col>
            <van-col :span="isIntegral=='1'?10:6" style="text-align: right;">
              <text v-if="isIntegral=='1'" class="details-top-l" style="white-space: nowrap;">{{(item.exchangePoints || 0) + (item.exchangePrice?'积分+￥' + item.exchangePrice / 100:'积分')}}</text>
              <text v-else class="details-top-l">￥{{ (item.couponAfterPrice || item.price) / 100 }}</text>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="18">
              <text class="details-desc no-break">{{item.specName}}</text>
            </van-col>
            <van-col span="6" style="float: right">
              <text class="details-desc">X{{item.count}}</text>
            </van-col>
          </van-row>
        </van-col>
      </van-row>
    </template>
    <view v-else style="margin-bottom: 10rpx;">
      <chineseMedicineCard :medicine-info="{
        price: props.order.chineseMedicineUnitPrice || 0,
        dosage: props.order.orderItemDTOList[0]?.count,
        prescriptionId: props.order.presId
      }" />
    </view>
    <van-row>
      <van-col span="24">
        <view v-if="props.order.status === OrderStatusEnum.Unpaid" class="details-price" style="float: right">待付款￥{{props.order.money / 100}}</view>
        <view v-else-if="props.order.status === OrderStatusEnum.Cancel" class="details-price" style="float: right">合计￥{{props.order.money / 100}}</view>
        <view v-else class="details-price" style="float: right;">实付款￥{{props.order.money / 100}}</view>
      </van-col>
    </van-row>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { order } from '../hooks'
import { OrderStatusEnum } from '../hooks/showConfigEum'
import { PrescriptionDrugType } from '@/enum/prescriptionsEnum'
import chineseMedicineCard from './ChineseMedicineCard.vue'

// 订单商品列表（商品信息区块），从 OrderDetails 抽取，供订单详情与 app-pay 复用
const props = defineProps<{
  order: any
  isIntegral?: string
}>()

const { productStr } = order()

const isChineseMedicine = computed(
  () => props.order?.orderItemDTOList?.[0]?.medicineType === PrescriptionDrugType.ChineseMedicine
)
</script>

<style lang="scss" scoped>
.details-message {
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
  .ethicals {
    background-color: #1677FF;
    color: #FFFFFF;
    font-size: 16rpx;
    padding: 6rpx 10rpx;
    border-radius: 4rpx;
  }
  .details-title {
    font-weight: bold;
    font-size: 32rpx;
    color: #333333;
    line-height: 40rpx;
  }
  .details-top-r {
    font-weight: bold;
    font-size: 24rpx;
    color: #333333;
    line-height: 28rpx;
  }
  .details-top-l {
    font-weight: bold;
    font-size: 24rpx;
    color: #333333;
    line-height: 28rpx;
  }
  .details-desc {
    font-weight: 400;
    font-size: 24rpx;
    color: #999999;
    line-height: 28rpx;
  }
  .details-price {
    font-weight: bold;
    font-size: 28rpx;
    color: #333333;
    line-height: 33rpx;
  }
}
</style>
