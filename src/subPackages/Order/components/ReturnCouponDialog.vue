<template>
  <van-popup
    v-model:show="showPopup"
    round
    position="bottom"
    custom-style="height: 70%"
    close-on-click-overlay
    @click-overlay="onClose"
    safe-area-inset-bottom
    closeable
    :close-icon="closeIcon"
    @close="onClose"
    z-index="999"
    root-portal
  >
    <view class="return-coupon-dialog">
      <view class="dialog-header">
        <text class="title">{{ title }}（{{ couponList.length }}）</text>
      </view>

      <view class="coupon-list">
        <view v-for="(item, index) in couponList" :key="item.customerCouponId || item.id || index" class="coupon-wrapper">
          <view class="coupon-card">
            <view class="coupon-tag">{{ getTagText(item) }}</view>

            <view class="coupon-left">
              <view class="amount-wrap">
                <text class="symbol">¥</text>
                <text class="amount">{{ formatDiscountAmount(item) }}</text>
              </view>
              <view class="scope">{{ getScopeText(item) }}</view>
            </view>

            <view class="coupon-holes">
              <view class="hole hole-top"></view>
              <view class="hole-line"></view>
              <view class="hole hole-bottom"></view>
            </view>

            <view class="coupon-right">
              <view class="info">
                <text class="name">{{ item.couponName || '优惠券' }}</text>
                <text class="date">有效期至 {{ item.effectiveEndDate || '' }}</text>
                <text class="desc">{{ formatDescription(item) }}</text>
              </view>
            </view>
          </view>

          <view class="coupon-goods" v-if="getGoodsList(item).length">
            <text class="goods-item" v-for="(goods, gIdx) in getGoodsList(item)" :key="gIdx">
              {{ goods }}
            </text>
          </view>
        </view>
      </view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import closeIcon from '@/static/images/popup/closeIcon.png'

type CouponRecord = Record<string, any>

type GoodsRecord = Record<string, any>

const props = withDefaults(
  defineProps<{
    show: boolean
    title?: string
    couponList: CouponRecord[]
    goodsList?: GoodsRecord[]
  }>(),
  {
    show: false,
    title: '退回优惠券',
    couponList: () => [],
    goodsList: () => [],
  },
)

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
}>()

// 组件对外 v-model:show
const showPopup = computed({
  get: () => props.show,
  set: (value) => emit('update:show', value),
})

// 优惠券列表（仅展示，不维护选择态）
const couponList = computed(() => props.couponList || [])

// 将 productId 统一转为 string key，用于比较
const pidToKey = (pid: unknown) => {
  if (pid === null || pid === undefined || pid === '') return null
  return String(pid)
}

// 格式化展示券面额（单位：分 -> 元），并去掉无意义的 0
const formatDiscountAmount = (item: CouponRecord) => {
  const cents = Number(item?.discountAmount || 0)
  const str = (cents / 100).toFixed(2)
  return str.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
}

// 格式化展示使用门槛
const formatDescription = (item: CouponRecord) => {
  const thresholdCents = Number(item?.useThreshold || 0)
  const thresholdStr = (thresholdCents / 100).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
  return thresholdCents > 0 ? `满${thresholdStr}可用` : '无门槛'
}

// 卡片角标：满减/直减
const getTagText = (item: CouponRecord) => {
  const thresholdCents = Number(item?.useThreshold || 0)
  return thresholdCents > 0 ? '满减' : '直减'
}

// 适用范围：全部/指定
const getScopeText = (item: CouponRecord) => {
  if (item?.applyScope === 1 || !item?.applyScope) return '全部商品可用'
  return '指定商品可用'
}

// 券下方商品信息展示规则（对齐 confirmOrder 的视觉结构，仅展示）
const getGoodsList = (item: CouponRecord) => {
  // 1) 若后端已返回了绑定商品名，优先展示
  if (item?.productName) return [String(item.productName)]

  // 2) 若有绑定 productId，则从订单商品中匹配一个展示
  const pidKey = pidToKey(item?.productId)
  if (pidKey && props.goodsList?.length) {
    const found = props.goodsList.find((g) => pidToKey(g?.productId ?? g?.id) === pidKey)
    const name = found?.productFrontName || found?.productName
    if (name) return [String(name)]
  }

  // 3) 仅展示：为了对齐 confirmOrder 的“券下方商品信息”区域，默认展示订单商品名称列表
  const names: string[] = []
  for (const g of props.goodsList || []) {
    const name = g?.productFrontName || g?.productName
    if (!name) continue
    const s = String(name)
    if (!names.includes(s)) names.push(s)
  }
  return names
}

// 统一关闭弹窗：点击遮罩/右上角 close 都会走这里
const onClose = () => {
  emit('update:show', false)
}
</script>

<style lang="scss" scoped>
.return-coupon-dialog {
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
  background: #fff3f3;
}

.coupon-tag {
  position: absolute;
  top: 0;
  left: 0;
  padding: 6rpx 16rpx;
  font-size: 20rpx;
  background: #fe2b54;
  color: #fff3f3;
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
</style>
