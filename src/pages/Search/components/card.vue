<template>
    <view class="goodsList">
        <view class="goods-info">
            <view class="goods-img">
                <view class="type" v-if="props.cardInfo.type == GoodsType.THERAPY">
                    {{ props.cardInfo.type == GoodsType.THERAPY ? '疗法' : '' }}
                </view>
                <MaskBanner :is-use-type-mask="true"
                    :type="totalStock == 0 ? 'stockPlain' : props.cardInfo.isPublish == 0 ? 'shelves' : props.cardInfo.isPres == 1 ? 'pres' : null"
                    v-if="(totalStock == 0 || props.cardInfo.isPublish == 0 || props.cardInfo.isPres == 1) && props.cardInfo.type != 2"
                    :customStyle="{ 'fontSize': '19rpx' }">
                </MaskBanner>
                <image mode="aspectFill" :src="props.cardInfo.firstImg"></image>
            </view>
            <view class="goods-name">
                <!-- <text class="title" v-if="item.type == GoodsType.OTC_DRUG">[{{item.frontName }}]{{item.name }}{{ item.specName }}</text>
                    <text class="title" v-if="item.type == GoodsType.THERAPY || item.type == GoodsType.COMMON_GOODS">{{item.frontName }}</text> -->
                <GoodsTitle :state="props.cardInfo" :custom-style="{ fontSize: '28rpx' }" />
                <view class="spec">
                    <!-- <text class="therapyPrice"  v-if="item.type == GoodsType.THERAPY">￥{{priceSufix(item?.appletProductSpecDTOList[0].dailyCost)}}元/日</text> -->
                    <IntegralContent :custom-price-style="{ 'fontSize': '31rpx' }" :skuInfo="minSkuInfo" v-if="props.existIntegral == GoodsExistIntegralEnum.Exist"/>
                    <PriceContent v-else :priceFontSize="31" :sku-info="minSkuInfo"
                                    :is-suffix="false"
                                    price-key="minPrice"
                                    :is-use-slot="props.cardInfo.type == GoodsType.THERAPY"
                                    :customSlotDefaultStyle="{ 'fontSize': '25rpx' }" />
                    <text class="soldQty" v-if="systemStore.isProductSalesDisplay">{{ qtySufix }}</text>
                </view>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts">
import { ref, computed, type StyleValue } from "vue";
import { useCommon } from "@/hooks";
import MaskBanner from "@/components/MaskBanner/index.vue";
import GoodsTitle from "@/components/GoodsTitle.vue";
import { GoodsType,GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { contrastMinPriceSku,filterSkuMinIntegral } from "@/utils/commonUtils";
import { saleComputedSum,genSaleCount } from "@/utils/commonUtils";
import { isNumber, isNullOrUnDef } from "@/utils/isUtils";
import PriceContent from "@/pages/Category/components/PriceContent.vue";
import IntegralContent from "@/pages/Category/components/IntegralContent.vue"
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";


type Props = { cardInfo: any,existIntegral: GoodsExistIntegralType; }
const props = withDefaults(defineProps<Props>(),
    { 
        cardInfo: ()=>({}),
        existIntegral: 0
    }
);
const systemStore = useSystemStoreWithoutSetup();
const skuList = computed<any[]>(() => {
    let list = []
	if (props.existIntegral == GoodsExistIntegralEnum.Exist) {
		list = props.cardInfo && props.cardInfo?.appletPointSpecDTOS || []
	} else {
		list = props.cardInfo && props.cardInfo?.appletProductSpecDTOList || [];
	}
	return list  
});
const formatterPrice = (price: any): number => {
    return isNullOrUnDef(price) ? 0 : isNumber(price) ? price : Number(price)
}
const qtySufix = computed(() => {
    const _text = props.existIntegral == GoodsExistIntegralEnum.Exist?'已兑换':'已售'
    const sumCount = genSaleCount(skuList.value)
    return _text + saleComputedSum(sumCount)
})
const normalMaxSize = ref<number>(0);
//最小规格数据
const minSkuInfo = computed(() => {
    let info:any = {}
    if(props.existIntegral == GoodsExistIntegralEnum.Exist){
        info = filterSkuMinIntegral(skuList.value)
    }else{
        info = contrastMinPriceSku(skuList.value)
    }
    return {
        ...info,
        price: info.price || 0,
        minPrice: info?.minPrice || 0,
		exchangePrice: info?.exchangePrice || 0,
        upper: info.upper || normalMaxSize.value,
        availStocks: info.availStocks || 0
    }
})

//获取总库存数量
const totalStock = computed(() => {
    return skuList.value.reduce((pre, cur) => {
        return pre + (cur.availStocks || 0);
    }, 0);
})
</script>
<style scoped lang="scss" >
.goodsList {
    margin-top: 30rpx;
}

.goods-info {
    display: flex;
    font-size: 30rpx;
    margin-top: 22rpx;

    .goods-img {
        position: relative;
        width: 125rpx;
        height: 125rpx;

        image {
            height: 100%;
            width: 100%;
            border-radius: 16rpx;
        }

        .type {
            position: absolute;
            left: 0;
            top: 0;
            border-top-left-radius: 10rpx;
            border-bottom-right-radius: 10rpx;
            padding: 2rpx 8rpx;
            color: #fff;
            background-color: var(--error-color);
            font-size: 18rpx;
            z-index: 1;
        }
    }

    .goods-name {
        flex: 1;
        margin-left: 10rpx;
        position: relative;

        .title {
            font-weight: bold;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
            text-overflow: ellipsis;
            position: absolute;
            top: 0;
            font-size: 28rpx;

        }

        .spec {
            width: 100%;
            display: flex;
            justify-content: space-between;
            margin-top: 10rpx;
            position: absolute;
            bottom: 0;
        }

        .price {
            color: var(--primary-color);
            font-size: 28rpx;
        }

        .therapyPrice {
            background-color: var(--primary-color);
            color: #fff;
            padding: 10rpx;
            border-radius: 50rpx;
            font-size: 25rpx;
        }

        .soldQty {
            font-size: 24rpx;
            color: #999999;
        }

    }
}

.empty {
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
}</style>