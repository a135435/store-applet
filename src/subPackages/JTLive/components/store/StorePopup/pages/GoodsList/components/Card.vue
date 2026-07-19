<!--
 * @module components/store/StorePopup/pages/GoodsList/components/Card.vue
 * @description Card 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * Card 功能组件
 -->
<template>
  <view class="card" v-if="cardInfo.isShow">
    <view class="card-img">
      <MaskBanner
        v-if="cardInfo.isPublish === 0 || isSoldOut || totalStock == 0"
        :is-use-type-mask="true"
        :type="cardInfo.isPublish === 0 ? 'shelves' : isSoldOut ? 'soldOut' : totalStock == 0 ? 'stock' : null"
      />
      <image mode="aspectFill" :src="cardInfo.firstImg"></image>
    </view>
    <view class="card-content">
      <GoodsTitle :state="cardInfo" :custom-style="{ fontSize: '28rpx' }">
      </GoodsTitle>
      <view class="content-footer">
        <view class="footer-left">
          <IntegralContent
            v-if="existIntegral == GoodsExistIntegralEnum.Exist"
            :numFontSize="36"
            :is-prefix="true"
            prefix="直播价"
            :skuInfo="minSkuInfo"
          >
          </IntegralContent>
          <PriceContent v-else :is-prefix="true" prefix="直播价" :price="minSkuInfo.minPrice" />
        </view>
        <view @click.stop="handleClick">
          <van-button class="footer-right" :disabled="totalStock == 0 || isSoldOut" color="var(--error-color-gradient)" type="danger"
            size="small" round>
            {{ btnText }}
          </van-button>
        </view>
      </view>
      <view
        v-if="props.playType == 0 && cardInfo._shelfDownTip?.isShowTip"
        class="tip"
      >
        {{ cardInfo._shelfDownTip?.tipText }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GoodsTitle from "@/components/GoodsTitle.vue"
import PriceContent from "../../../components/PriceContent.vue"
import { contrastMinPriceSku, filterSkuMinIntegral } from "@/utils/S/storeUtils";
import MaskBanner from "@/components/MaskBanner/index.vue";
import { isGoodsSoldOut } from "@/subPackages/JTLive/services/api/product";
import IntegralContent from "@/pages/Category/components/IntegralContent.vue";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";

const props = withDefaults(defineProps<{
  cardInfo: any,
  playType: 0 | 1,
  existIntegral: GoodsExistIntegralEnum,
}>(), {
  cardInfo: () => ({}),
  playType: 0,
  existIntegral: GoodsExistIntegralEnum.NotExist,
})

const emits = defineEmits<{
  Evbuy: [string],
  detail: [cardInfo: any],
}>()

/** 售罄状态：isSoldOut === 0 视为售罄 */
const isSoldOut = computed(() => isGoodsSoldOut(props.cardInfo))
const btnText = computed(() => {
  if (isSoldOut.value) {
    return '售罄'
  }
  return props.existIntegral == GoodsExistIntegralEnum.Exist ? '立即兑换' : '立即购买'
})
const skuList = computed<any[]>(() => {
  if (props.existIntegral == GoodsExistIntegralEnum.Exist) {
    return props.cardInfo?.appletPointSpecDTOS || []
  }

  return props.cardInfo?.appletProductSpecDTOList || []
})
const minSkuInfo = computed(() => {
  let info: any = {}
  if (props.existIntegral == GoodsExistIntegralEnum.Exist) {
    info = filterSkuMinIntegral(skuList.value)
  }
  else {
    info = contrastMinPriceSku(skuList.value)
  }
  return {
    ...info,
    price: info?.price || 0,
    minPrice: info?.minPrice || 0,
    upper: info.upper || 0,
    availStocks: info.availStocks || 0,
  }
})
const totalStock = computed(() => {
  if (props.cardInfo?.appId) {
    return 99
  }

  return skuList.value.reduce((pre, cur) => {
    return pre + (cur.availStocks || 0)
  }, 0)
})

const handleClick = () => {
  // 售罄：不下单，通知父级跳转详情弹窗（售罄可前往详情）
  if (isSoldOut.value) {
    emits('detail', props.cardInfo)
    return
  }
  emits('Evbuy', props.cardInfo.id || props.cardInfo.productId)
}
</script>

<style lang="scss" scoped>
.shelve {
  filter: opacity(50%);
  pointer-events: none;
}

.card {
  width: 100%;
  background-color: #fff;
  margin-bottom: 50rpx;
  display: flex;
  box-sizing: border-box;

  .card-img {
    position: relative;
    margin-right: 16rpx;
    width: 128rpx;
    height: 128rpx;

    image {
      width: 100%;
      height: 100%;
      border-radius: 8rpx;
      object-fit: contain;
    }
  }

  .card-content {
    flex: 1;
  }

  .content-footer {
    margin-top: 16rpx;
    display: flex;
    justify-content: space-between;
    align-items: center;

    .footer-left {
      margin-right: 20rpx;
    }

    .footer-right {
      color: #fff;
      padding: 4rpx 24rpx;
    }
  }

  .tip {
    margin-top: 4px;
    color: red;
    font-size: 12px;
  }
}
</style>
