<template>
    <view class="goodsContainer"
        @click="jumpToUrl('GoodsDetail', { id: goodsData.productId, isIntegral: GoodsExistIntegralEnum.Exist })">
        <view>
            <view class="goodsImage" :class="isErrImg ? 'errImg':''">
                <image :src="goodsData.firstImg" lazy-load mode="widthFix" @load="emits('imgLoad',goodsData)" @error="loadErrImg" />
                <MaskBanner type="stock" isUseTypeMask v-if="isNoStock(goodsData.appletPointSpecDTOS)"></MaskBanner>
            </view>
        </view>
        <view class="goodsInfo">
            <view class="goodsName">{{ goodsData.frontName }}</view>
            <!-- <view class="goodsNum">
                <view class="goodsPrice"> <text class="priceNum">{{ computedPrice(goodsData.appletPointSpecDTOS,'exchangePoints') }}</text>积分 </view>
                <view class="goodsMoney" v-if="computedPrice(goodsData.appletPointSpecDTOS, 'exchangePrice')">+<text
                        class="priceNum">{{(computedPrice(goodsData.appletPointSpecDTOS, 'exchangePrice') /100).toFixed(2) }}元</text>
                </view>
            </view> -->
            <integralPrice :integral="computedPrice(goodsData.appletPointSpecDTOS,'exchangePoints')" :money="computedPrice(goodsData.appletPointSpecDTOS, 'exchangePrice')" />
            <view @click.stop class="goodsBtn">
                <view class="convert">已兑{{ saleComputedSum(genSaleCount(goodsData.appletPointSpecDTOS)) }}</view>
                <van-button type="info" round @click="toExchange(goodsData)">去兑换</van-button>
            </view>
        </view>
    </view>
    <IntegralModal v-model:show="showIntegralModal" :state='modal' :safeBottom="true">
    </IntegralModal>
    <!-- <van-empty description="暂无商品" :image='empty' v-if="goodsData.length == 0" /> -->
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted } from 'vue'
import IntegralModal from "@/subPackages/GoodsDetail/components/IntegralModal/index.vue";
import { saleComputedSum, genSaleCount } from "@/utils/commonUtils";
import MaskBanner from "@/components/MaskBanner/index.vue";
import empty from "@/static/images/category/empty.png"
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import integralPrice from "@/components/PriceModal/integralPrice.vue"
import { useCommon } from "@/hooks";
const { jumpToUrl } = useCommon();
const props = defineProps<{
    goodsData: any
}>();


const modal = reactive({ productId: '' })
const showIntegralModal = ref(false)
const toExchange = (item) => {
    Object.assign(modal, item)
    showIntegralModal.value = true
}

const emits = defineEmits<{
    "imgLoad":[any]
}>()

const isErrImg = ref<boolean>(false);
const loadErrImg = ()=>{
    isErrImg.value = true
    emits('imgLoad',props.goodsData)
}

/**
 * @description 取出list中minKey最小的项的target值
 * @param list 数组
 * @param target 目标key值
 * @param minKey 最小的
 */
const computedPrice = (list: any[], target: string, minKey: string = 'exchangePoints') => {
    if(!list) return undefined;
    if (list.length === 0) return undefined; // 如果list为空，返回undefined

    let minItem = list[0];

    for (const item of list) {
        if (item[minKey] < minItem[minKey]) {
            minItem = item;
        }
    }

    return minItem[target];
}

const isNoStock = (skuList) => {
    if (!skuList) return true
    return !skuList.some(item => item.availStocks > 0)
}
</script>
<style scoped lang="scss">
.goodsContainer {

    // border: 1px solid red;
    display: flex;
    justify-content: space-between;
    flex-direction: column;
    gap: 12rpx;
    background: #FFFFFF;
    border-radius: 16rpx;

    .goodsImage {
        position: relative;
        // width: 320rpx;
        // min-height: 200rpx;
        border-radius: 16rpx;
        overflow: hidden;

        image {
            width: 100%;
            height: 100%
        }
    }
    .errImg{
        min-height: 320rpx;
    }



    .goodsInfo {
        padding: 16rpx;
        box-sizing: border-box;
        // CSS 变量声明移到嵌套规则之前，避免 SCSS 弃用警告
        --info-color-gradient:#ECF5FF;
        --button-info-background-color:var(--error-color-gradient);
        --button-info-border-color:var(--error-color-gradient);
        --button-info-color:var(--error-color-fill-color);

        .goodsName {
            box-sizing: border-box;
            margin-bottom: 16rpx;
            font-weight: bold;
            color: #333333;
            font-size: 28rpx;
            word-break: break-all;
            word-wrap: break-word;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }

        .goodsNum {
            margin-top: 16rpx;
            display: flex;
        }

        .goodsBtn {
            display: flex;
            align-items: center;
            justify-content: space-between;
            .convert{
                color: #999999;
                font-size: 24rpx;
            }

        }

    }
}
</style>