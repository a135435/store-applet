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
        v-if="cardInfo.isPublish === 0 || totalStock == 0"
        :is-use-type-mask="true"
        :type="cardInfo.isPublish === 0 ? 'shelves' : totalStock == 0 ? 'stock' : null"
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
          <van-button class="footer-right" :disabled="totalStock == 0" color="var(--error-color-gradient)" type="danger"
            size="small" round>
            {{ btnText }}
          </van-button>
        </view>
      </view>
      <view
        v-if="props.playType == 0 && ruleInfo.isAutoShelf == 1 && ruleInfo.isShelfDownTip == 1 && isShowTip"
        class="tip"
      >
        {{ autoDowmTip }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GoodsTitle from "@/components/GoodsTitle.vue"
import PriceContent from "../../../components/PriceContent.vue"
import { contrastMinPriceSku, filterSkuMinIntegral } from "@/utils/S/storeUtils";
import MaskBanner from "@/components/MaskBanner/index.vue";
import IntegralContent from "@/pages/Category/components/IntegralContent.vue";
import { GoodsExistIntegralEnum, TipTypeEnum } from "@/enum/goodsTypeEnum";
import { isNullOrUnDef } from "@/utils/isUtils";
import { useLiveRoomPageContext } from "@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext";

const props = withDefaults(defineProps<{
  cardInfo: any,
  //è¯¾ç¨‹æ¨¡å¼ 0å½•æ’­ 1ç›´æ’­
  playType: 0 | 1,
  existIntegral: GoodsExistIntegralEnum,
  videoPlayTime?: number,
  cateId?: string,
  keyword?: string,
}>(), {
  cardInfo: () => ({}),
  playType: 0,
  existIntegral: GoodsExistIntegralEnum.NotExist,
  videoPlayTime: 0,
  cateId: "",
  keyword: ""
})

const emits = defineEmits<{
  Evbuy: [string],
  updateDown: [any],
}>()
const pageContext = useLiveRoomPageContext()

const ruleInfo = ref<any>({})
const tipTime = ref<number>(0)
const isShowTip = ref<boolean>(false)
const isReplaySecondRound = computed(() => {
  const status = pageContext.liveCourseDetailReactive.courseFirstFinishStatus
  return status === true || status === 'true'
})
const btnText = computed(() => {
  return props.existIntegral == GoodsExistIntegralEnum.Exist ? '立即兑换' : '立即购买'
})
const autoDowmTip = computed(() => {
  if (!tipTime.value) {
    return ''
  }

  if (props.cardInfo.shelfDownTipType == TipTypeEnum.Custom) {
    return props.cardInfo.shelfDownTipWord
  }

  return `商品还有${tipTime.value}分钟下架，请尽快购买哦！`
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
  // S6: 小程序商品（有 appId）库存最小值显示 99
  if (props.cardInfo?.appId) {
    return 99
  }

  return skuList.value.reduce((pre, cur) => {
    return pre + (cur.availStocks || 0)
  }, 0)
})
const currentVideoTime = computed(() => {
  return Math.max(0, Number(props.videoPlayTime || 0)) + 1
})

const handleClick = () => {
  emits('Evbuy', props.cardInfo.id || props.cardInfo.productId)
}

const emitGoodsVisibleChange = (isShow: boolean) => {
  emits('updateDown', {
    id: props.cardInfo.id || props.cardInfo.productId,
    isShow,
  })
}

function resolveDownTime(rule: Record<string, any>) {
  const productShelfTime = Number(rule.productShelfTime) || 0
  const productShelfDownTime = Number(rule.productShelfDownTime) || 0

  if (rule.shelfDownType == 1) {
    return productShelfTime + (productShelfDownTime * 60)
  }

  return productShelfDownTime
}

function resolveRuleList() {
  if (Array.isArray(props.cardInfo.productAutoConfigList) && props.cardInfo.productAutoConfigList.length > 0) {
    return props.cardInfo.productAutoConfigList
  }

  const hasTopLevelRule = [
    'productShelfTime',
    'productShelfDownTime',
    'shelfDownType',
    'isAutoShelf',
    'isShelfDownTip',
    'shelfDownTipTime',
    'shelfDownTipType',
    'shelfDownTipWord',
  ].some((key) => !isNullOrUnDef(props.cardInfo?.[key]) && props.cardInfo[key] !== '')

  return hasTopLevelRule ? [props.cardInfo] : []
}

function getGoodsRule() {
  const nowTime = currentVideoTime.value
  return resolveRuleList().find((item: any) => {
    const productShelfTime = Number(item.productShelfTime) || 0
    const downTime = resolveDownTime(item)

    if (nowTime < productShelfTime) {
      return false
    }

    if (item.isAutoShelf == 1 && nowTime >= downTime) {
      return false
    }

    return true
  }) || null
}

function handleUpdate() {
  const ruleList = resolveRuleList()
  if (!ruleList.length) {
    return
  }

  const nowTime = currentVideoTime.value
  if (isReplaySecondRound.value) {
    isShowTip.value = false
    ruleInfo.value = {}
    emitGoodsVisibleChange(false)
    return
  }

  if (!Object.keys(ruleInfo.value).length) {
    const goodsRuleInfo = getGoodsRule()
    if (!goodsRuleInfo) {
      isShowTip.value = false
      emitGoodsVisibleChange(false)
      return
    }
    ruleInfo.value = goodsRuleInfo
  }

  const shelfDownTipTime = (Number(ruleInfo.value.shelfDownTipTime) || 0) * 60
  const productShelfTime = Number(ruleInfo.value.productShelfTime) || 0
  const downTime = resolveDownTime(ruleInfo.value)
  const downTimeTip = downTime - shelfDownTipTime

  if (nowTime >= productShelfTime) {
    if (ruleInfo.value.isAutoShelf == 1 && nowTime >= downTime) {
      emitGoodsVisibleChange(false)
      return
    }

    emitGoodsVisibleChange(true)
  }
  else {
    ruleInfo.value = {}
    emitGoodsVisibleChange(false)
    return
  }

  if (ruleInfo.value.isAutoShelf == 0) {
    const courseDuration = Math.max(0, Number(pageContext.liveCourseDetailReactive.duration || 0))
    if (courseDuration > 0 && nowTime >= courseDuration) {
      isShowTip.value = false
      ruleInfo.value = {}
      emitGoodsVisibleChange(false)
      return
    }

    return
  }

  if (ruleInfo.value.isShelfDownTip == 1) {
    isShowTip.value = nowTime >= downTimeTip
  }

  const diffTime = downTime - nowTime
  tipTime.value = Math.floor(diffTime / 60) || 1

  if (diffTime <= 0) {
    isShowTip.value = false
    ruleInfo.value = {}
    emitGoodsVisibleChange(false)
  }
}

watch(() => props.videoPlayTime, () => {
  if (props.playType !== 0) {
    return
  }

  handleUpdate()
}, {
  immediate: true,
})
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
