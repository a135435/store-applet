<template>
  <view class="card" v-if="cardInfo.isShow">
    <view class="card-img">
      <MaskBanner :is-use-type-mask="true"
        :type="cardInfo.isPublish === 0 ? 'shelves' : totalStock == 0 ? 'stock' : null"
        v-if="cardInfo.isPublish === 0 || totalStock == 0"></MaskBanner>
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
      <view class="tip"
        v-if="props.playType == 0 && ruleInfo.isAutoShelf == 1 && ruleInfo.isShelfDownTip == 1 && isShowTip">
        {{
          autoDowmTip }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import GoodsTitle from "@/components/GoodsTitle.vue"
import { useExamStat } from "@/subPackages/S/components/JMedia/hooks/useExamState"
import PriceContent from "../../../components/PriceContent.vue"
import { contrastMinPriceSku, filterSkuMinIntegral } from "@/utils/S/storeUtils";
import MaskBanner from "@/components/MaskBanner/index.vue";
import { isNumber, isNullOrUnDef, isArray } from "@/utils/isUtils";
import IntegralContent from "@/pages/Category/components/IntegralContent.vue";
import { GoodsExistIntegralEnum, TipTypeEnum } from "@/enum/goodsTypeEnum";
import { useExamDetail } from '@/hooks/S/useExamDeatil';
import {useStreamIntervalData} from "@/subPackages/S/Demo/hooks/useStreamIntervalData";

const props = withDefaults(defineProps<{
  cardInfo: any,
  //课程模式 0录播 1直播
  playType: 0 | 1,
  existIntegral: GoodsExistIntegralEnum,
  cateId?: string,
  keyword?: string,
}>(), {
  cardInfo: () => ({}),
  playType: 0,
  existIntegral: GoodsExistIntegralEnum.NotExist,
  cateId: "",
  keyword: ""
})
const emits = defineEmits<{
  Evbuy: [string],
  updateDown: [any],
}>()
const { setVideoEndOnThisTurn, nowVideoTimeRef } = useExamStat()
const {courseDetailReactive,examRoomConfigReactive} = useExamDetail()
const {
	isInFirstChunk
} = useStreamIntervalData({
	courseIntervalSec:examRoomConfigReactive.intervalTime,
	courseStartTime:courseDetailReactive.playStartTime,
	courseMediaDurationSec:courseDetailReactive.duration,
	timeChunks:courseDetailReactive.timeChunks,
	courseId:courseDetailReactive.id
})

const ruleInfo = ref<any>({})
// const isShow = computed<boolean>(() => {
//   return props.cardInfo.isShow && (props.cateId === '' || props.cateId == props.cardInfo.cateId)
//     && !isNullOrUnDef(props.cardInfo.frontName) && props.cardInfo.includes(props.keyword)
// })
const tipTime = ref<number>(0)
const isShowTip = ref<boolean>(false)
const btnText = computed(() => {
  return props.existIntegral == GoodsExistIntegralEnum.Exist ? '立即兑换' : '立即购买'
})
const autoDowmTip = computed(() => {
  let result;
  if (!tipTime.value) {
    result = ''
  }
  //默认提示倒计时
  if (props.cardInfo.shelfDownTipType == TipTypeEnum.Custom) {
    result = props.cardInfo.shelfDownTipWord
  } else {
    result = `商品还有${tipTime.value}分钟下架，请尽快购买哦！`
  }
  return result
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
//获取满足上架的商品规则
function getGoodsRule() {
  const nowTime = nowVideoTimeRef.value + 1;
  return props.cardInfo.productAutoConfigList.find((item: any) => {
    const productShelfTime = Number(item.productShelfTime) || 0;
    //下架时间
    const productShelfDownTime = Number(item.productShelfDownTime) || 0
    let downTime = productShelfDownTime
    if (item.shelfDownType == 1) {
      downTime = productShelfTime + (productShelfDownTime * 60)
    }
		
    //设置了上架时间并且上架时间等于当前时间
    if (nowTime >= productShelfTime) {
			// 如果还设置了下架时间,且当前时间到了下架时间
			if (item.isAutoShelf == 1 && nowTime>= downTime){
				// 下架
				return false
			}
      return true;
    }
    return false;
  });
}
const handleUpdate = () => {
  if (!isArray(props.cardInfo.productAutoConfigList)) {
    return
  }
  const nowTime = nowVideoTimeRef.value + 1
  if (!Object.keys(ruleInfo.value).length) {
    const goodsRuleInfo = getGoodsRule()
    // console.log(goodsRuleInfo, '商品规则')
    if (!goodsRuleInfo) {
      // isShow.value = false
      emits('updateDown', {
        id: props.cardInfo.id,
        isShow: false
      })
      return
    }
    ruleInfo.value = goodsRuleInfo
  }
  console.log(ruleInfo.value, '======规则数据=====')
  // console.log(props.cardInfo.frontName, 'frontName')
  //下架提示时间
  const shelfDownTipTime = (Number(ruleInfo.value.shelfDownTipTime) || 0) * 60
  //上架时间
  const productShelfTime = Number(ruleInfo.value.productShelfTime) || 0
  //下架时间
  const productShelfDownTime = Number(ruleInfo.value.productShelfDownTime) || 0
  let downTime = productShelfDownTime
  if (ruleInfo.value.shelfDownType == 1) {
    downTime = productShelfTime + (productShelfDownTime * 60)
  }
  const downTimeTip = downTime - shelfDownTipTime
  console.log(nowTime, productShelfTime, downTime, '时间')
  if (nowTime >= productShelfTime) {
    // isShow.value = true
		// 如果还设置了下架时间,且当前时间到了下架时间
		if (ruleInfo.value.isAutoShelf == 1 && nowTime >= downTime){
			// 下架
			emits('updateDown', {
				id: props.cardInfo.id,
				isShow: false
			})
		}
    emits('updateDown', {
      id: props.cardInfo.id,
      isShow: true
    })
  } else {
    ruleInfo.value = {}
    // isShow.value = false
    emits('updateDown', {
      id: props.cardInfo.id,
      isShow: false
    })
  }
  if (ruleInfo.value.isAutoShelf == 0) {
    return
  }
  if (ruleInfo.value.isShelfDownTip == 1) {
    if (nowTime >= downTimeTip) {
      isShowTip.value = true
    } else {
      isShowTip.value = false
    }
    // console.log(nowTime, downTimeTip, '距离下架时');
  }
  const diffTime = downTime - nowTime
  // console.log(diffTime, 'diffTime');
  tipTime.value = Math.floor(diffTime / 60) || 1
  // const goodsInfo = {
  //   id: props.cardInfo.id,
  //   isPublish: 1
  // }
  if (diffTime <= 0) {
    isShowTip.value = false
    // goodsInfo.isPublish = 0
    ruleInfo.value = {}
    // isShow.value = false
    emits('updateDown', {
      id: props.cardInfo.id,
      isShow: false
    })
  }
  // emits('updateDown', goodsInfo)
  // console.log(downTime, '下架时间');
  // console.log(nowTime, '当前时间');
  // console.log(tipTime.value, '提示分钟');
}
if (props.playType == 0) {
  watch(() => nowVideoTimeRef.value, (val) => {
		// 如果录播的伪直播是第二轮，则不走上下架规则了
		if(examRoomConfigReactive.isStreamCycleMode && !isInFirstChunk()){
			// 跳过上下架规则，直接显示
			emits('updateDown', {
				id: props.cardInfo.id,
				isShow: true
			});
		}else{
			handleUpdate()
		}
  }, {
    immediate: true
  })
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
