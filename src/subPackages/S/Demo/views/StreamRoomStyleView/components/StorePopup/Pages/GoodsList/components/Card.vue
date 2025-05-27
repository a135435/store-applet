<template>
  <view class="card">
    <view class="card-img">
      <MaskBanner :is-use-type-mask="true" :type="totalStock == 0 ? 'stock' : null" v-if="totalStock == 0"></MaskBanner>
      <image mode="aspectFill" :src="cardInfo.firstImg"></image>
    </view>
    <view class="card-content">
      <GoodsTitle :state="cardInfo" :custom-style="{ fontSize: '28rpx' }">
      </GoodsTitle>
      <view class="content-footer">
        <view class="footer-left">
          <IntegralContent :numFontSize="36" :is-prefix="true" prefix="直播价" :skuInfo="minSkuInfo"
            v-if="existIntegral == GoodsExistIntegralEnum.Exist">
          </IntegralContent>
          <PriceContent v-else :is-prefix="true" prefix="直播价" :price="minSkuInfo.minPrice" />
        </view>
        <view @click.stop="handleClick">
          <van-button class="footer-right" :disabled="totalStock == 0" color="var(--error-color-gradient)" type="danger"
            size="small" round>
            {{ btnText }}
          </van-button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import GoodsTitle from "@/components/GoodsTitle.vue"
import PriceContent from "../../../components/PriceContent.vue"
import { contrastMinPriceSku, filterSkuMinIntegral } from "@/utils/S/storeUtils";
import MaskBanner from "@/components/MaskBanner/index.vue";
import IntegralContent from "@/pages/Category/components/IntegralContent.vue";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
const props = withDefaults(defineProps<{
  cardInfo: any,
  existIntegral: GoodsExistIntegralEnum,
}>(), {
  cardInfo: () => ({}),
  existIntegral: GoodsExistIntegralEnum.NotExist
})
const emits = defineEmits<{
  Evbuy: [string]
}>()
const btnText = computed(() => {
  return props.existIntegral == GoodsExistIntegralEnum.Exist ? '立即兑换' : '立即购买'
})
//最小规格数据
const minSkuInfo = computed(() => {
  let info: any = {}
  if (props.existIntegral == GoodsExistIntegralEnum.Exist) {
    info = filterSkuMinIntegral(skuList.value)
  } else {
    info = contrastMinPriceSku(skuList.value)
  }
  return {
    ...info,
    price: info?.price || 0,
    minPrice: info?.minPrice || 0,
    upper: info.upper || 0,
    availStocks: info.availStocks || 0
  }
})
const skuList = computed<any[]>(() => {
  let list = []
  if (props.existIntegral == GoodsExistIntegralEnum.Exist) {
    list = props.cardInfo?.appletPointSpecDTOS || []
  } else {
    list = props.cardInfo?.appletProductSpecDTOList || []
  }
  return list
});
//获取总库存数量
const totalStock = computed(() => {
  return skuList.value.reduce((pre, cur) => {
    return pre + (cur.availStocks || 0);
  }, 0);
})
const handleClick = () => {
  emits('Evbuy', props.cardInfo.id || props.cardInfo.productId)
}
</script>

<style lang="scss" scoped>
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
}
</style>
