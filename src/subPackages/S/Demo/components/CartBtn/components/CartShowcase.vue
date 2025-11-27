<template>
    <view v-if='!showRecommendProduct' class="recommendProductWrapper" @click.stop="clickRecommendProductHandler">
        <image :src="recommendProductInfo.firstImg" mode="aspectFill"></image>
        <view class="product-title">{{ recommendProductInfo.frontName }}</view>
        <view class="amount-wrapper" :style="{ backgroundImage: `url(${cartBg})` }">
            <view v-if="recommendProductInfo.productType == 1">
                <text>￥</text>
                <text class="amount">{{ minSkuInfo.minPrice / 100 }}</text>
            </view>
            <view v-else>
                <text class="amount">积分兑换</text>
                <!-- <p class="amount">
                    <text style="font-size: 10px;">{{ recommendProductInfo.point }}</text>
                    <text style="font-size: 10px;">积分</text>
                </p>
                <p v-if="recommendProductInfo.price">
                    <text>￥</text>
                    <text class="amount">{{ recommendProductInfo.price/100 }}</text>
                </p> -->
            </view>
            <view class='actvity'>抢</view>
        </view>
    </view>
</template>
<script setup lang="ts">
import { watch, computed, ref } from 'vue';
import { isArray, isNullOrUnDef } from '@/utils/isUtils';
import { useStorePopup } from "@/subPackages/S/Demo/hooks/useStorePopup";
import { convertIntegralType } from "@/utils/S/storeUtils";
import { useExamDetail } from '@/hooks/S/useExamDeatil';
import cartBg from "@/static/images/cart/cartBg.png";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { contrastMinPriceSku, filterSkuMinIntegral } from "@/utils/S/storeUtils";
import { useExamStat } from "@/subPackages/S/components/JMedia/hooks/useExamState";
const props = withDefaults(defineProps<{
    recommendProductInfo: any
}>(), {
    recommendProductInfo: () => ({})
})
const { courseDetailReactive } = useExamDetail();
const { storePopupRef } = useStorePopup()
const { nowVideoTimeRef } = useExamStat()
const isShowTip = ref<boolean>(false);
const showRecommendProduct = computed(() => {
    // if (courseDetailReactive.playType == 0) {
    //     return props.recommendProductInfo.id
    // } else {
    //     return props.recommendProductInfo.id;
    // }
    return props.recommendProductInfo.id
});
//最小规格数据
const minSkuInfo = computed(() => {
    let info: any = {}
    let list = []
    const isIntergal = convertIntegralType(props.recommendProductInfo.productType) == GoodsExistIntegralEnum.Exist
    if (isIntergal) {
        list = props.recommendProductInfo?.appletPointSpecDTOS || []
    } else {
        list = props.recommendProductInfo?.appletProductSpecDTOList || []
    }
    if (isIntergal) {
        info = filterSkuMinIntegral(list)
    } else {
        info = contrastMinPriceSku(list)
    }
    return {
        ...info,
        price: info?.price || 0,
        minPrice: info?.minPrice || 0,
        upper: info.upper || 0,
        availStocks: info.availStocks || 0
    }
})
function clickRecommendProductHandler() {
    storePopupRef.value.jumpPage("GoodsDetail", {
        id: props.recommendProductInfo.productId,
        isIntegral: convertIntegralType(props.recommendProductInfo.productType),
    })
}
//录播课监听上架时间
// if (courseDetailReactive.playType == 0) {
//     watch(
//         () => nowVideoTimeRef.value,
//         val => {
//             if (!props.recommendProductInfo.id || isNullOrUnDef(props.recommendProductInfo.productShelfTime)) {
//                 return
//             }
//             const nowTime = nowVideoTimeRef.value + 1
//             const productShelfTime = Number(props.recommendProductInfo.productShelfTime) || 0
//             const productShelfDownTime = Number(props.recommendProductInfo.productShelfDownTime) || 0
//             let downTime = productShelfDownTime
//             if (props.recommendProductInfo.shelfDownType == 1) {
//                 downTime = productShelfTime + (productShelfDownTime * 60)
//             }
//             const diffTime = downTime - nowTime
//             //自动上架提示
//             if (nowTime >= productShelfTime) {
//                 isShowTip.value = true
//             }
//             if (nowTime < productShelfTime) {
//                 isShowTip.value = false
//             }
//             if (props.recommendProductInfo.isAutoShelf == 0) {
//                 //视频播放结束自动关闭
//                 console.log('视频播放结束自动关闭', nowTime, courseDetailReactive.duration)
//                 if (nowTime == courseDetailReactive.duration) {
//                     isShowTip.value = false
//                 }
//                 return
//             }
//             if (nowTime >= downTime) {
//                 isShowTip.value = false
//             }
//         },
//         {
//             immediate: true,
//         },
//     );
// }
</script>
<style lang="less" scoped>
.recommendProductWrapper {
    @wrapper-width : 100px;
    cursor: pointer;
    border-radius: 8px;
    background: #FFFFFF;
    padding: 4px;
    width: @wrapper-width;
    box-shadow: 0px 0px 4px rgba(0, 0, 0, 0.1);

    image {
        border-radius: 8px;
        width: @wrapper-width;
        height: 107px;
        object-fit: contain;
    }

    .product-title {
        color: #333333;
        line-height: 12px;
        font-size: 13px;
        white-space: nowrap;
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        margin: 4px 0px;
        width: @wrapper-width;
    }

    .amount-wrapper {
        background-size: 100% 100%;
        color: #fff;
        height: 24px;
        width: @wrapper-width;
        border-radius: 4px;
        line-height: 24px;
        font-size: 10px;
        padding: 0px 8px;
        box-sizing: border-box;
        display: flex;
        justify-content: space-between;

        .amount {
            font-size: 13px;
            flex: 1
        }

        .actvity {
            font-size: 14px;
        }
    }
}
</style>