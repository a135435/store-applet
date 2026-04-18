<!--
 * @module components/store/GoodsPushPopup
 * @description 商品推送弹窗组件（居中弹窗样式）
 * @author JTLive Team
 * @date 2026-04-18
 *
 * @description
 * 显示主播讲解商品的推送通知弹窗，支持上架/下架两种模式。
 * 当主播讲解某个商品时，会弹出此通知引导用户查看商品详情。
 *
 * @features
 * - 双模式支持：上架模式（引导购买）和下架模式（提示已下架）
 * - 居中弹窗样式：使用 van-popup 实现
 * - 商品信息展示：图片、标题、提示文案
 * - 快捷操作：上架可跳转，下架仅提示
 *
 * @example
 * ```vue
 * <GoodsPushPopup />
 * ```
 -->
<template>
  <van-popup round :show="popupVisible" :custom-style="customStyle">
    <view class="popup-box" :style="popupBoxStyle">
      <view class="popup-container">
        <view class="content-box">
          <view class="swiper-item">
            <view class="goods-tip">
              {{ goodsTipText }}
            </view>
            <image :src="popupImage" mode="aspectFill" />
            <view class="goods-name">
              {{ popupTitle }}
            </view>
          </view>
        </view>
        <view class="goods-btn" @click="handleClick">
          {{ popupActionText }}
        </view>
      </view>
      <view class="close-icon" @click.stop="handleClose">
        <van-icon name="close" size="30px" color="#fff" />
      </view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, type StyleValue } from 'vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { isLiveIntegralGoods } from '@/subPackages/JTLive/services/api/product'
import shelvesBg from "@/static/images/common/shelves.png";

const pageContext = useLiveRoomPageContext()

const popupVisible = computed(() => pageContext.showGoodsPushPopup.value)
const popupGoods = computed(() => pageContext.goodsPushItem.value)
const popupMode = computed(() => pageContext.goodsPushMode.value)

// 解析 comment JSON 字符串（商品推送消息中商品数据在 comment 字段）
function parseCommentData(goods: any): Record<string, any> | null {
  if (!goods) return null

  // comment 可能是顶层字段，也可能在 customData 中
  const commentStr = goods.comment || goods.customData?.comment || ''

  if (!commentStr || typeof commentStr !== 'string') return null

  try {
    return JSON.parse(commentStr)
  } catch (e) {
    console.warn('[GoodsPushPopup] 解析 comment 失败:', e)
    return null
  }
}

// 调试日志
console.log('[GoodsPushPopup] popupVisible:', popupVisible.value, 'popupMode:', popupMode.value)

// 弹窗容器样式
const customStyle = computed<StyleValue>(() => {
  return 'overflow: initial; background-color: transparent;'
})

// 弹窗主体样式（背景图）
const popupBoxStyle = computed<StyleValue>(() => {
  if (shelvesBg) {
    return { backgroundImage: `url(${shelvesBg})` }
  }
  // 无背景图时使用渐变背景
  if (popupMode.value === 'down') {
    return { background: 'linear-gradient(135deg, #8d98a7 0%, #5b6470 50%, #6e7782 100%)' }
  }
  return { background: 'linear-gradient(135deg, #ff9a61 0%, #ff5b3d 50%, #ff7844 100%)' }
})

// 商品标题
const popupTitle = computed(() => {
  const goods = popupGoods.value
  // 尝试从 comment JSON 中解析
  const commentData = parseCommentData(goods)
  return String(commentData?.frontName || goods?.frontName || goods?.productName || goods?.goodsName || goods?.name || '商品动态')
})

// 商品图片（按 normalizeLiveGoodsItem 函数的字段填充优先级）
const popupImage = computed(() => {
  const goods = popupGoods.value
  // 尝试从 comment JSON 中解析
  const commentData = parseCommentData(goods)
  // 优先级：comment.firstImg > productImg > firstImg > productImgUrl > img > goodsImage
  const image = commentData?.firstImg || goods?.productImg || goods?.firstImg || goods?.productImgUrl || goods?.img || goods?.goodsImage || ''
  console.log('[GoodsPushPopup] popupImage:', image, 'commentData:', commentData)
  return String(image || '')
})

// 商品提示文案
const goodsTipText = computed(() => {
  const goods = popupGoods.value
  // 尝试从 comment JSON 中解析
  const commentData = parseCommentData(goods)

  if (popupMode.value === 'down') {
    // 下架模式：使用 shelfDownTipWord 或默认文案
    const customTip = String(commentData?.shelfDownTipWord || goods?.shelfDownTipWord || '').trim()
    return customTip || '商品即将下架，请尽快购买！'
  }

  // 上架模式：使用 shelfTipWord 或默认文案
  const customTip = String(commentData?.shelfTipWord || goods?.shelfTipWord || '').trim()
  if (customTip) {
    return customTip
  }

  return isLiveIntegralGoods(goods)
    ? '当前讲解商品支持积分兑换，点击查看兑换详情。'
    : '当前讲解商品已上架，点击可进入商品详情继续购买。'
})

// 按钮文案
const popupActionText = computed(() => {
  // if (popupMode.value === 'down') {
  //   return '我知道了'
  // }

  return isLiveIntegralGoods(popupGoods.value) ? '去兑换' : '去购买'
})

// 关闭弹窗
function handleClose() {
  console.log('[GoodsPushPopup] handleClose 被调用，原因追踪')
  pageContext.closeGoodsPushPopup()
}

// 弹窗显示状态变化（van-popup 关闭时触发）
function handlePopupVisibleChange(value: boolean) {
  console.log('[GoodsPushPopup] handlePopupVisibleChange:', value)
  if (!value) {
    handleClose()
  }
}

// 按钮点击
function handleClick() {
  if (!popupGoods.value || popupMode.value === 'down') {
    handleClose()
    return
  }

  handleClose()
  pageContext.handleGoodsAction(popupGoods.value)
}
</script>

<style scoped lang="less">
@import "@/styles/default.less";

:deep(.van-swipe__indicators) {
  bottom: 37px !important;
}

.popup-box {
  position: relative;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  height: 430px;
  width: 70vw;

  .popup-container {
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    padding: 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-direction: column;
    padding: 32px;

    .content-box {
      margin-top: 128px;
      width: 100%;

      .swiper-item {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        flex-direction: column;
        padding: 5px;
        box-sizing: border-box;

        .goods-tip {
          text-align: center;
          font-size: 14px;
          font-weight: bold;
          margin-bottom: 12px;
          max-width: 100%;
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          overflow: hidden;
        }

        image {
          border-radius: 8px;
          width: 100%;
          height: 104px;
        }

        .goods-name {
          margin-top: 6px;
          font-size: 12px;
          color: #999999;
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          overflow: hidden;
        }
      }
    }

    .goods-btn {
      // 橙色渐变按钮（上架模式）
      background: linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%);
      border-radius: 40px;
      padding: 10px 64px;
      color: #fff;
    }

    .goods-btn--down {
      // 灰色渐变按钮（下架模式）
      background: linear-gradient(90deg, #a8b0ba 0%, #6e7782 100%);
    }
  }

  .close-icon {
    position: absolute;
    bottom: -37px;
    left: 50%;
    transform: translateX(-50%);
    margin-top: 15px;
  }
}
</style>