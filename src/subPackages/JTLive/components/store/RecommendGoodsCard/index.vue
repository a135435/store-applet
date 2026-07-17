<!--
 * @module components/store/RecommendGoodsCard
 * @description 推荐商品卡片组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 显示当前正在讲解的推荐商品卡片，悬浮在商品入口按钮上方。
 * 支持普通商品和积分商品的差异化展示。
 *
 * @features
 * - 商品信息展示：图片、标题、价格
 * - 积分商品识别：自动识别并显示"积分兑换"标签
 * - 价格解析：支持多种价格字段来源（salePrice、price、SKU最低价）
 * - 点击跳转：点击卡片可进入商品详情页
 * - 动态显示：根据页面上下文控制显隐
 *
 * @example
 * ```vue
 * <RecommendGoodsCard class="feature-entry__recommend" />
 * ```
 -->
<template>
  <view
    v-if="recommendVisible && recommendGoods"
    class="recommend-goods-card"
    :class="{ 'recommend-goods-card--sold-out': isSoldOut }"
    @tap.stop="handleClick"
  >
    <view class="recommend-goods-card__image-wrap">
      <image
        v-if="recommendImage"
        class="recommend-goods-card__image"
        :src="recommendImage"
        mode="aspectFill"
      />
      <view v-else class="recommend-goods-card__image recommend-goods-card__image--empty">
        <text>商品</text>
      </view>
      <MaskBanner
        v-if="isSoldOut"
        :is-use-type-mask="true"
        type="soldOut"
      />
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
import { contrastMinPriceSku } from '@/utils/S/storeUtils'
import { isLiveIntegralGoods, isGoodsSoldOut } from '@/subPackages/JTLive/services/api/product'
import { reportAegisEvent } from '@/utils/monitor'
import MaskBanner from '@/components/MaskBanner/index.vue'

const pageContext = useLiveRoomPageContext()

const recommendVisible = computed(() => pageContext.showRecommendGoodsCard.value)
const recommendGoods = computed(() => pageContext.recommendGoods.value)
/** 售罄状态：isSoldOut === 0 视为售罄 */
const isSoldOut = computed(() => isGoodsSoldOut(recommendGoods.value))
const mergeGoodsPayloadInfo = computed(() => pageContext.mergeGoodsPayloadInfo.value)

const recommendTitle = computed(() => {
  const goods = recommendGoods.value
  return String(goods?.frontName || goods?.productName || goods?.goodsName || '推荐商品')
})

// 是否图片地址
const isImageUrl = (url: string) => {
  return /^(https?:\/\/|data:image\/)/.test(url)
}

const recommendImage = computed(() => {
  const goods = recommendGoods.value
  let productImg = isImageUrl(goods?.productImg) ? goods?.productImg : ''
  let productImgUrl = isImageUrl(goods?.productImgUrl) ? goods?.productImgUrl : ''
  let img = isImageUrl(goods?.img) ? goods?.img : ''
  let firstImg = isImageUrl(goods?.firstImg) ? goods?.firstImg : ''
  let mergeFirstImg = isImageUrl(mergeGoodsPayloadInfo.value.firstImg) ? mergeGoodsPayloadInfo.value.firstImg : ''

  return String(productImg || productImgUrl || img || firstImg || mergeFirstImg || '')
})

const isIntegralGoods = computed(() => isLiveIntegralGoods(recommendGoods.value))

const recommendPrice = computed(() => {
  const goods = recommendGoods.value
  const price = resolveRecommendPrice(goods)
  return price == null ? '--' : formatNumber(price)
})

function handleClick() {

  // 上报商品卡片点击
  try {
    reportAegisEvent('jtlive_recommend_goods_click', {
      ext1: JSON.stringify({
        goodsId: recommendGoods.value?.id || '',
        goodsName: recommendGoods.value?.frontName || recommendGoods.value?.productName || recommendGoods.value?.goodsName || '',
      }),
    })
  }
  catch (e) {
    console.warn('[RecommendGoodsCard]上报失败:', e)
  }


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

function resolveRecommendPrice(goods: Record<string, any> | null | undefined) {
  const directPrice = toNumber(goods?.salePrice ?? goods?.price ?? goods?.marketPrice ?? goods?.minPrice)
  if (directPrice != null) {
    return directPrice
  }

  // 有些推荐商品主对象没有价格，价格只挂在 SKU 上，这里兜底取最小可售价格。
  const skuList = Array.isArray(goods?.appletProductSpecDTOList) ? goods.appletProductSpecDTOList : []
  if (!skuList.length) {
    return null
  }

  const minPriceSku = contrastMinPriceSku(skuList)
  return toNumber(minPriceSku?.minPrice ?? minPriceSku?.activityPrice ?? minPriceSku?.price)
}

function formatNumber(value: number) {
  return (value / 100).toFixed(2)
}
</script>

<style scoped lang="scss">
.recommend-goods-card {
  width: 210rpx;
  padding: 8rpx;
  border-radius: 16rpx;
  background: #fff;
  box-sizing: border-box;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.14);
}

/* 售罄态：整体置灰（grayscale 不支持时降级为仅 opacity 淡化） */
.recommend-goods-card--sold-out {
  opacity: 0.6;
  filter: grayscale(1);
}

.recommend-goods-card__image-wrap {
  position: relative;
  width: 100%;
}

.recommend-goods-card__image {
  width: 100%;
  height: 194rpx;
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
