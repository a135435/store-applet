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
            <view class="coupon-tag">{{ item.tagText || '满减' }}</view>
            
            <!-- 左侧金额区域 -->
            <view class="coupon-left">
              <view class="amount-wrap">
                <text class="symbol">¥</text>
                <text class="amount">{{ item.amount }}</text>
              </view>
              <view class="scope">{{ item.scopeText || '全部商品可用' }}</view>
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
                <text class="name">{{ item.name }}</text>
                <text class="date">有效期至 {{ item.validityDate }}</text>
                <text class="desc">{{ item.description }}</text>
              </view>
              <!-- 选择按钮 -->
              <view class="check-wrap">
                <view v-if="item.selected" class="checked">
                  <van-icon name="success" color="#fff" size="16px" />
                </view>
                <view v-else class="unchecked"></view>
              </view>
            </view>
          </view>

          <!-- 底部商品信息（在卡片外部） -->
          <view class="coupon-goods">
            <text class="goods-item" v-for="(goods, gIdx) in item.goodsList" :key="gIdx">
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
import { computed, ref } from "vue";
import closeIcon from "@/static/images/popup/closeIcon.png";

interface CouponItem {
  id: string | number;
  tagText?: string;
  amount: number | string;
  scopeText?: string;
  name: string;
  validityDate: string;
  description: string;
  goodsList: string[];
  selected?: boolean;
}

const props = withDefaults(
  defineProps<{
    show: boolean;
  }>(),
  {
    show: false,
  }
);

// Mock 数据
const couponList = ref<CouponItem[]>([
  {
    id: 1,
    tagText: '满减',
    amount: 60,
    scopeText: '全部商品可用',
    name: '满100-20 优惠券',
    validityDate: '2025-08-23',
    description: '本次现金抵扣额度以实际抵扣为准',
    goodsList: ['斯维诗', '男士复合维生素', '维B维C维E维D钙铁锌镁硒', '营养...'],
    selected: true
  },
  {
    id: 2,
    tagText: '满减',
    amount: 60,
    scopeText: '全部商品可用',
    name: '满100-20 优惠券',
    validityDate: '2025-08-23',
    description: '本次现金抵扣额度以实际抵扣为准',
    goodsList: ['斯维诗', '男士复合维生素', '维B维C维E维D钙铁锌镁硒', '营养...'],
    selected: false
  },
  {
    id: 3,
    tagText: '满减',
    amount: 60,
    scopeText: '全部商品可用',
    name: '满100-20 优惠券',
    validityDate: '2025-08-23',
    description: '本次现金抵扣额度以实际抵扣为准',
    goodsList: ['斯维诗', '男士复合维生素', '维B维C维E维D钙铁锌镁硒', '营养'],
    selected: false
  }
]);

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "confirm", value: CouponItem[]): void;
}>();

const showPopup = computed({
  get: () => props.show,
  set: (value) => emit("update:show", value),
});

const selectedCount = computed(() => {
  return couponList.value.filter((item) => item.selected).length;
});

const totalDiscount = computed(() => {
  return couponList.value
    .filter((item) => item.selected)
    .reduce((sum, item) => sum + Number(item.amount), 0)
    .toFixed(2);
});

const onSelectCoupon = (index: number) => {
  couponList.value[index].selected = !couponList.value[index].selected;
};

const onConfirm = () => {
  const selectedCoupons = couponList.value.filter((item) => item.selected);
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
  background: rgba(251, 78, 95, 0.1);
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
