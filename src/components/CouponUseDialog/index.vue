<template>
  <van-popup
    v-model:show="showPopup"
    round
    position="bottom"
    custom-style="height: 70%"
    close-on-click-overlay
    safe-area-inset-bottom
    closeable
    :close-icon="closeIcon"
    @close="onClose"
    z-index="999"
    root-portal
  >
    <view class="coupon-dialog">
      <!-- 标题 -->
      <view class="dialog-header">
        <text class="title">可用优惠券（{{ couponList.length }}）</text>
      </view>

      <!-- 当前优惠提示 -->
      <view class="discount-tip">
        <text>当前为 </text>
        <text class="highlight">最佳优惠</text>
        <text>，使用{{ selectedCount }}张优惠券，共抵扣 </text>
        <text class="price">¥{{ totalDiscount }}</text>
      </view>

      <!-- 优惠券列表 -->
      <view class="coupon-list">
        <view
          v-for="(item, index) in couponList"
          :key="index"
          class="coupon-wrapper"
        >
          <!-- 优惠券卡片主体（带边框和挖孔） -->
          <view class="coupon-card" @click="onSelectCoupon(index)">
            <!-- 满减标签 - 右上角 -->
            <view class="coupon-tag">{{ getTagText(item) }}</view>
            
            <!-- 左侧金额区域 -->
            <view class="coupon-left">
              <view class="amount-wrap">
                <text class="symbol">¥</text>
                <text class="amount">{{ formatDiscountAmount(item) }}</text>
              </view>
              <view class="scope">{{ getScopeText(item) }}</view>
            </view>

            <!-- 中间挖孔装饰 -->
            <view class="coupon-holes">
              <view class="hole hole-top"></view>
              <view class="hole-line"></view>
              <view class="hole hole-bottom"></view>
            </view>

            <!-- 右侧信息区域 -->
            <view class="coupon-right">
              <view class="info">
                <text class="name">{{ item.couponName }}</text>
                <text class="date">有效期至 {{ item.endDate }}</text>
                <text class="desc">{{ formatDescription(item) }}</text>
              </view>
              <!-- 选择按钮 -->
              <view class="check-wrap">
                <view v-if="item.isSelector" class="checked">
                  <van-icon name="success" color="#fff" size="16px" />
                </view>
                <view v-else class="unchecked"></view>
              </view>
            </view>
          </view>

          <!-- 底部商品信息（在卡片外部） -->
          <view class="coupon-goods">
            <text class="goods-item" v-for="(goods, gIdx) in getGoodsList(item)" :key="gIdx">
              {{ goods }}
            </text>
          </view>
        </view>
      </view>

      <!-- 确认按钮 -->
      <view class="dialog-footer">
        <view class="confirm-btn" @click="onConfirm">确认</view>
      </view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { computed } from "vue";
import closeIcon from "@/static/images/popup/closeIcon.png";
export interface CouponManageDTO {
    /** 适用商品范围：1-全部商品可用（默认） */
    applyScope?: number;
    /** 优惠券名称，最大25字符 */
    couponName?: string;
    /** 优惠券叠加：1-不可叠加（默认） */
    couponOverlay?: number;
    /** 优惠券类型：1-通用商品券（默认） */
    couponType?: number;
    /** 创建者 */
    createBy?: number;
    /** 创建时间 */
    createTime?: string;
    /** 用户优惠券领取记录表ID */
    customerCouponId?: number;
    /** 每日发放上限，默认1，0表示不限额，最大99999 */
    dailyIssueLimit?: number;
    /** 每日用户限领，默认1，0表示不限额，最大99999 */
    dailyUserLimit?: number;
    /** 优惠金额，最大99999（单位：分） */
    discountAmount?: number;
    /** 优惠方式：1-优惠金额（默认） */
    discountType?: number;
    /** 结束日期（按日期类型时有效） */
    endDate?: string;
    /** ID */
    id?: number;
    /** 是否选中 */
    isSelector?: boolean;
    /** 发放数量，默认1张，范围1-100000 */
    issueNum?: number;
    /** 冻结数量 */
    lockNumber?: number;
    /** 商品ID */
    productId?: number;
    /** 商品名称 */
    productName?: string;
    /** 已领取数量 */
    receivedNum?: number;
    /** 开始日期（按日期类型时有效） */
    startDate?: string;
    /** 优惠券状态：1-未开启，2-发放中，3-已结束，4-停止发放 */
    status?: number;
    /** 未领取数量 */
    unreceivedNum?: number;
    /** 更新者 */
    updateBy?: number;
    /** 更新时间 */
    updateTime?: string;
    /** 已使用数量 */
    usedNum?: number;
    /** 用户限领上限，默认1，0表示不限额，最大99999 */
    userLimit?: number;
    /** 使用门槛，最大99999（单位：分） */
    useThreshold?: number;
    /** 有效天数（领券后当天类型时有效），最大550天 */
    validityDays?: number;
    /** 有效期类型：1-按日期（默认），2-领券后当天 */
    validityType?: number;
}
export interface AppletCartItemDTO {
    /** 活动价（单位：分） */
    activityPrice?: number;
    /** 可用库存（可用库存=实际库存-冻结库存） */
    availStocks?: number;
    /** 中药剂数（西药无此属性） */
    chineseDosageCount?: number;
    /** 成本价格（单位：分） */
    costPrice?: number;
    /** 数量 */
    count?: number;
    /** 券后价（单位：分） */
    couponAfterPrice?: number;
    /** 客户ID */
    customerId?: number;
    /** 用药周期（单位：天） */
    cycle?: number;
    /** 日均费用（单位：分） */
    dailyCost?: number;
    /** 分账比例 */
    dealerAllocationRatio?: number;
    /** 经销商分佣比例 */
    dealerCommission?: number;
    /** 可抵扣金额（单位：分） */
    deductibleAmount?: number;
    /** 提货方式：0-到店自提，1-快递到家 */
    deliveryType?: number;
    /** 分销比例 */
    distributionRatio?: number;
    /** 定金单价（单位：分） */
    downPayment?: number;
    /** 福利券兑换数量 */
    exchangeCount?: number;
    /** 兑换积分 */
    exchangePoints?: number;
    /** 兑换金额（单位：分） */
    exchangePrice?: number;
    /** 主键 */
    id?: number;
    /** 是否分账：0-否，1-是 */
    isAllocation?: number;
    /** 是否支持物流代收：0-否，1-是 */
    isCashOnDelivery?: number;
    /** 是否分销：0-否，1-是 */
    isDistribution?: number;
    /** 是否支持定金支付：0-否，1-是 */
    isDownPayment?: number;
    /** 是否积分可用：0-否，1-是（默认否） */
    isPoint?: number;
    /** 是否处方药 */
    isPres?: number;
    /** 是否上架 */
    isPublish?: number;
    /** 规格是否删除 */
    isSpecDeleted?: number;
    /** 是否使用现金券：0-否，1-是 */
    isUseCashCoupon?: number;
    /** 是否虚拟商品：0-否，1-是 */
    isVirtual?: number;
    /** 冻结库存 */
    lockedStocks?: number;
    /** 划线价（单位：分） */
    marketPrice?: number;
    /** 药品类型：1-中草药 */
    medicineType?: number;
    /** minio路径 */
    minioPath?: string;
    /** 首图路径 */
    path?: string;
    /** 积分规格ID */
    pointSpecId?: number;
    /** 关联处方ID */
    presId?: number;
    /** 规格价格 */
    price?: number;
    /** 价格类型 */
    priceType?: number;
    /** 商品前端名称 */
    productFrontName?: string;
    /** 商品ID */
    productId?: number;
    /** 商品名称 */
    productName?: string;
    /** 返还积分 */
    returnPoints?: number;
    /** 商品销售场景：0-通用，1-商城，2-社群 */
    sellingScenario?: number;
    /** 产品SKU */
    sku?: string;
    /** 已售数量（已售数量=实际已售数量+初始已售数量） */
    soldQty?: number;
    /** 来源ID（分销员或门店ID） */
    sourceId?: number;
    /** 规格ID */
    specId?: number;
    /** 商品规格名称 */
    specName?: string;
    /** 商品规格数量 */
    specNumber?: number;
    /** 商品SPU（用于标识商品款式） */
    spu?: string;
    /** 供应商ID */
    supplierId?: number;
    /** 商品类别：1-药品，2-疗法 */
    type?: number;
    /** 修改时间 */
    updateTime?: string;
    /** 每次购买数量上限 */
    upper?: number;
    /** 购买上限（0表示无上限） */
    upperLimit?: number;
    /** 核销方式：0-无需核销，1-下单后待核销，2-下单自动核销，3-下单门店到货后核销 */
    verificationType?: number;
}

const props = withDefaults(
  defineProps<{
    show: boolean;
    goodsList?: AppletCartItemDTO[];
    couponList: CouponManageDTO[];
  }>(),
  {
    show: false,
    goodsList: () => [],
    couponList: () => [],
  }
);

const couponList = computed(() => props.couponList);

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "confirm", value: CouponManageDTO[]): void;
}>();

const showPopup = computed({
  get: () => props.show,
  set: (value) => emit("update:show", value),
});

const selectedCount = computed(() => {
  return props.couponList.filter((item) => item.isSelector).length;
});

const totalDiscount = computed(() => {
  const totalCents = props.couponList
    .filter((item) => item.isSelector)
    .reduce((sum, item) => sum + Number(item.discountAmount || 0), 0);
  return (totalCents / 100).toFixed(2);
});

const formatDiscountAmount = (item: CouponManageDTO) => {
  const cents = Number(item.discountAmount || 0);
  const str = (cents / 100).toFixed(2);
  return str.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
};

const formatDescription = (item: CouponManageDTO) => {
  const thresholdCents = Number(item.useThreshold || 0);
  const thresholdStr = (thresholdCents / 100).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
  return thresholdCents > 0 ? `满${thresholdStr}可用` : "无门槛";
};

const getTagText = (item: CouponManageDTO) => {
  const thresholdCents = Number(item.useThreshold || 0);
  return thresholdCents > 0 ? "满减" : "直减";
};

const getScopeText = (item: CouponManageDTO) => {
  if (item.applyScope === 1 || !item.applyScope) return "全部商品可用";
  return "指定商品可用";
};

const getGoodsList = (item: CouponManageDTO) => {
  if (item.productName) return [item.productName];
  if (item.productId && props.goodsList?.length) {
    const targetId = Number(item.productId);
    const found = props.goodsList.find((g) => Number(g?.productId ?? g?.id) === targetId);
    const name = found?.productFrontName || found?.productName;
    return name ? [name] : [];
  }
  return [];
};

const onSelectCoupon = (index: number) => {
  props.couponList[index].isSelector = !props.couponList[index].isSelector;
};

const onConfirm = () => {
  const selectedCoupons = props.couponList.filter((item) => item.isSelector);
  emit("confirm", selectedCoupons);
  emit("update:show", false);
};

const onClose = () => {
  emit("update:show", false);
};
</script>

<style lang="scss" scoped>
.coupon-dialog {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fff;
}

.dialog-header {
  padding: 36rpx 0 20rpx;
  text-align: center;
  background: #fff;

  .title {
    font-size: 34rpx;
    font-weight: 600;
    color: #333;
  }
}

.discount-tip {
  padding: 20rpx 32rpx 28rpx;
  font-size: 26rpx;
  color: #333;
  background: #fff;

  .highlight {
    color: #fb4e5f;
    font-weight: 500;
  }

  .price {
    color: #fb4e5f;
    font-weight: 600;
  }
}

.coupon-list {
  flex: 1;
  padding: 20rpx 24rpx;
  box-sizing: border-box;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.coupon-wrapper {
  margin-bottom: 24rpx;
}

.coupon-card {
  position: relative;
  display: flex;
  align-items: stretch;
  border-radius: 16rpx;
  border: 2rpx solid #ffe0e0;
  overflow: visible;
  background: #FFF3F3;
}

.coupon-tag {
  position: absolute;
  top: 0;
  left: 0;
  padding: 6rpx 16rpx;
  font-size: 20rpx;
  background: #FE2B54;
  color: #FFF3F3;
  border-radius: 14rpx 0 14rpx 0;
}

.coupon-left {
  width: 180rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32rpx 0;
  border-radius: 14rpx 0 0 14rpx;

  .amount-wrap {
    display: flex;
    align-items: baseline;
    color: #fb4e5f;

    .symbol {
      font-size: 28rpx;
      font-weight: 600;
    }

    .amount {
      font-size: 72rpx;
      font-weight: 700;
      line-height: 1;
      font-family: 'DIN Alternate', 'Helvetica Neue', sans-serif;
    }
  }

  .scope {
    font-size: 20rpx;
    color: #fb4e5f;
    margin-top: 8rpx;
  }
}

.coupon-holes {
  position: relative;
  width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;

  .hole {
    width: 24rpx;
    height: 24rpx;
    background: #fff;
    border-radius: 50%;
    position: absolute;
    left: -12rpx;
    box-sizing: border-box;
  }

  .hole-top {
    top: -13rpx;
    border-bottom: 2rpx solid #ffe0e0;
  }

  .hole-bottom {
    bottom: -13rpx;
    border-top: 2rpx solid #ffe0e0;
  }

  .hole-line {
    position: absolute;
    top: 16rpx;
    bottom: 16rpx;
    left: -1rpx;
    width: 0;
    border-left: 2rpx dashed #ffe0e0;
  }
}

.coupon-right {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 28rpx 24rpx 28rpx 32rpx;
  border-radius: 0 14rpx 14rpx 0;

  .info {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;

    .name {
      font-size: 30rpx;
      font-weight: 600;
      color: #fb4e5f;
      margin-bottom: 12rpx;
    }

    .date {
      font-size: 24rpx;
      color: #999;
      margin-bottom: 8rpx;
    }

    .desc {
      font-size: 22rpx;
      color: #999;
    }
  }

  .check-wrap {
    display: flex;
    align-items: center;
    padding-left: 20rpx;

    .checked {
      width: 44rpx;
      height: 44rpx;
      border-radius: 50%;
      background: #fb4e5f;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .unchecked {
      width: 44rpx;
      height: 44rpx;
      border-radius: 50%;
      border: 2rpx solid #d9d9d9;
      box-sizing: border-box;
      background: #fff;
    }
  }
}

.coupon-goods {
  padding: 16rpx 24rpx 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;

  .goods-item {
    font-size: 22rpx;
    color: #999;
  }
}

.dialog-footer {
  padding: 20rpx 32rpx;
  padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
  background: #fff;

  .confirm-btn {
    height: 96rpx;
    line-height: 96rpx;
    text-align: center;
    background: linear-gradient(90deg, #ff7a7a 0%, #fb4e5f 100%);
    border-radius: 48rpx;
    font-size: 34rpx;
    font-weight: 500;
    color: #fff;
  }
}
</style>
