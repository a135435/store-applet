<!--
 * @module components/store/RecommendGoodsCard
 * @description RecommendGoodsCard 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * RecommendGoodsCard 功能组件
 -->
<template>
  <view
    v-if="recommendVisible && recommendGoods"
    class="recommend-goods-card"
    @tap.stop="handleClick"
  >
    <image
      v-if="recommendImage"
      class="recommend-goods-card__image"
      :src="recommendImage"
      mode="aspectFill"
    />
    <view v-else class="recommend-goods-card__image recommend-goods-card__image--empty">
      <text>商品</text>
    </view>

    <view class="recommend-goods-card__title">{{ recommendTitle }}</view>

    <view class="recommend-goods-card__amount" :style="{ backgroundImage: `url(${cartBg})` }">
      <view class="recommend-goods-card__amount-main">
        <template v-if="!isIntegralGoods">
          <text class="recommend-goods-card__currency">￥</text>
          <text class="recommend-goods-card__price">{{ recommendPrice }}</text>
        </template>
        <text v-else class="recommend-goods-card__integral-text">积分兑换</text>
      </view>
      <view class="recommend-goods-card__action">抢</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import cartBg from '@/static/images/cart/cartBg.png'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

const pageContext = useLiveRoomPageContext()

const recommendVisible = computed(() => pageContext.showRecommendGoodsCard.value)
const recommendGoods = computed(() => pageContext.recommendGoods.value)

const recommendTitle = computed(() => {
  const goods = recommendGoods.value
  return String(goods?.frontName || goods?.productName || goods?.goodsName || '推荐商品')
})

const recommendImage = computed(() => {
  const goods = recommendGoods.value
  return String(goods?.productImg || goods?.productImgUrl || goods?.img || goods?.firstImg || '')
})

const isIntegralGoods = computed(() => Number(recommendGoods.value?.productType || recommendGoods.value?.type || 0) === 2)

const recommendPrice = computed(() => {
  const goods = recommendGoods.value
  const price = toNumber(goods?.salePrice ?? goods?.price ?? goods?.marketPrice ?? goods?.minPrice)
  return price == null ? '--' : formatNumber(price)
})

function handleClick() {
  if (!recommendGoods.value) {
    return
  }

  pageContext.handleGoodsAction(recommendGoods.value)
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }

  if (typeof value === 'string' && value.trim()) {
    const nextValue = Number(value)
    return Number.isFinite(nextValue) ? nextValue : null
  }

  return null
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? `${value}` : value.toFixed(2)
}
</script>

<style scoped lang="scss">
.recommend-goods-card {
  width: 156rpx;
  padding: 8rpx;
  border-radius: 16rpx;
  background: #fff;
  box-sizing: border-box;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.14);
}

.recommend-goods-card__image {
  width: 100%;
  height: 214rpx;
  border-radius: 12rpx;
  background: #f5f5f5;
}

.recommend-goods-card__image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 24rpx;
}

.recommend-goods-card__title {
  display: block;
  width: 100%;
  margin: 8rpx 0;
  overflow: hidden;
  color: #333;
  font-size: 26rpx;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.recommend-goods-card__amount {
  width: 100%;
  height: 48rpx;
  padding: 0 10rpx;
  box-sizing: border-box;
  background-size: 100% 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.recommend-goods-card__amount-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  color: #fff;
}

.recommend-goods-card__currency {
  font-size: 18rpx;
  line-height: 1;
}

.recommend-goods-card__price {
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
}

.recommend-goods-card__integral-text {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.recommend-goods-card__action {
  flex-shrink: 0;
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1;
}
</style>
