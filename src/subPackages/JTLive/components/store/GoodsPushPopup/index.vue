<!--
 * @module components/store/GoodsPushPopup
 * @description 商品推送弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 显示主播讲解商品的推送通知弹窗，支持上架/下架两种模式。
 * 当主播讲解某个商品时，会弹出此通知引导用户查看商品详情。
 *
 * @features
 * - 双模式支持：上架模式（引导购买）和下架模式（提示已下架）
 * - 积分商品识别：自动识别积分兑换商品，显示不同文案
 * - 商品信息展示：图片、标题、价格、描述
 * - 快捷操作：点击可直接进入商品详情或关闭弹窗
 * - 动态位置：固定在直播画面右下角
 *
 * @example
 * ```vue
 * <GoodsPushPopup />
 * ```
 -->
<template>
  <view
    v-if="popupVisible && popupGoods"
    class="goods-push-popup"
    @tap.stop="handlePrimaryAction"
  >
    <view class="goods-push-popup__card">
      <view class="goods-push-popup__badge" :class="`goods-push-popup__badge--${popupMode}`">
        {{ popupMode === 'up' ? '商品上架' : '商品下架' }}
      </view>
      <view class="goods-push-popup__close" @tap.stop="closePopup">关闭</view>

      <view class="goods-push-popup__body">
        <image
          v-if="popupImage"
          class="goods-push-popup__image"
          :src="popupImage"
          mode="aspectFill"
        />
        <view v-else class="goods-push-popup__image goods-push-popup__image--empty">
          <text>商品</text>
        </view>

        <view class="goods-push-popup__content">
          <text class="goods-push-popup__title">{{ popupTitle }}</text>
          <text class="goods-push-popup__desc">{{ popupDescription }}</text>
          <view class="goods-push-popup__footer">
            <text class="goods-push-popup__price">{{ popupPrice }}</text>
            <view
              class="goods-push-popup__button"
              :class="{ 'goods-push-popup__button--secondary': popupMode === 'down' }"
            >
              {{ popupActionText }}
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { isLiveIntegralGoods } from '@/subPackages/JTLive/services/api/product'

const pageContext = useLiveRoomPageContext()

const popupVisible = computed(() => pageContext.showGoodsPushPopup.value)
const popupGoods = computed(() => pageContext.goodsPushItem.value)
const popupMode = computed(() => pageContext.goodsPushMode.value)

const popupTitle = computed(() => {
  const goods = popupGoods.value
  return String(goods?.frontName || goods?.productName || goods?.goodsName || goods?.name || '商品动态')
})

const popupImage = computed(() => {
  const goods = popupGoods.value
  return String(goods?.productImg || goods?.productImgUrl || goods?.img || goods?.firstImg || goods?.goodsImage || '')
})

const popupPrice = computed(() => {
  const goods = popupGoods.value
  if (isLiveIntegralGoods(goods)) {
    return '积分兑换'
  }

  const price = Number(goods?.salePrice ?? goods?.price ?? goods?.marketPrice)
  if (!Number.isFinite(price)) {
    return '价格待确认'
  }

  return `¥${(price / 100).toFixed(2)}`
})

const popupDescription = computed(() => {
  if (popupMode.value === 'down') {
    return '当前商品已下架，可在商品列表查看其他在售商品。'
  }

  // S5: 支持自定义上架提示文案（参考文档 shelfTipWord）
  const goods = popupGoods.value
  const customTip = String(
    (goods as Record<string, unknown> | undefined)?.shelfTipWord || '',
  ).trim()
  if (customTip) {
    return customTip
  }

  return isLiveIntegralGoods(popupGoods.value)
    ? '当前讲解商品支持积分兑换，点击查看兑换详情。'
    : '当前讲解商品已上架，点击可进入商品详情继续购买。'
})

const popupActionText = computed(() => {
  if (popupMode.value === 'down') {
    return '我知道了'
  }

  return isLiveIntegralGoods(popupGoods.value) ? '去兑换' : '去看看'
})

function closePopup() {
  pageContext.closeGoodsPushPopup()
}

function handlePrimaryAction() {
  if (!popupGoods.value || popupMode.value === 'down') {
    closePopup()
    return
  }

  pageContext.handleGoodsAction(popupGoods.value)
}
</script>

<style scoped lang="scss">
.goods-push-popup {
  position: absolute;
  right: 24rpx;
  bottom: calc(env(safe-area-inset-bottom) + 120rpx);
  z-index: 24;
  width: 330rpx;
}

.goods-push-popup__card {
  position: relative;
  padding: 16rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 18rpx 40rpx rgba(0, 0, 0, 0.24);
}

.goods-push-popup__badge {
  position: absolute;
  top: -16rpx;
  left: 20rpx;
  min-width: 120rpx;
  height: 40rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  color: #fff;
  font-size: 22rpx;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.goods-push-popup__badge--up {
  background: linear-gradient(90deg, #ff9a61 0%, #ff5b3d 100%);
}

.goods-push-popup__badge--down {
  background: linear-gradient(90deg, #8d98a7 0%, #5b6470 100%);
}

.goods-push-popup__close {
  display: flex;
  justify-content: flex-end;
  color: #9a9a9a;
  font-size: 22rpx;
}

.goods-push-popup__body {
  display: flex;
  margin-top: 8rpx;
}

.goods-push-popup__image {
  width: 112rpx;
  height: 112rpx;
  border-radius: 20rpx;
  background: linear-gradient(135deg, #f7ede4 0%, #f0f0f0 100%);
  flex-shrink: 0;
}

.goods-push-popup__image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #bc8d6a;
  font-size: 22rpx;
  font-weight: 600;
}

.goods-push-popup__content {
  flex: 1;
  min-width: 0;
  margin-left: 16rpx;
}

.goods-push-popup__title {
  display: -webkit-box;
  overflow: hidden;
  color: #222;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.5;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.goods-push-popup__desc {
  margin-top: 8rpx;
  color: #7a7a7a;
  font-size: 20rpx;
  line-height: 1.5;
}

.goods-push-popup__footer {
  margin-top: 14rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.goods-push-popup__price {
  flex: 1;
  min-width: 0;
  color: #ff5a2f;
  font-size: 26rpx;
  font-weight: 700;
}

.goods-push-popup__button {
  min-width: 104rpx;
  height: 48rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #ff9b64 0%, #ff5a2f 100%);
  color: #fff;
  font-size: 22rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.goods-push-popup__button--secondary {
  background: linear-gradient(90deg, #a8b0ba 0%, #6e7782 100%);
}
</style>
