<template>
    <view class="points-exchange isIPhoneXRegexBottom">
        <view class="search-input"
            @click="jumpToUrl('Search', { isIntegral: existIntegral, placeOrder: modal.placeOrder })">
            <image class="customer-icon" :src="searchIcon" mode="aspectFill"></image>
            <view class="input-warp">商品名称</view>
        </view>
        <scroll-view class="card-list" scroll-y @scrolltolower="loadGoodsData">
            <view class="card-item" v-for="item in goodsList" @click="jumpDetail(item)" :key="item.id">
                <Card :cardInfo='item' :exist-integral="existIntegral" @chooseSku='chooseSku'>
                </Card>
            </view>
            <LoadLoading :show='goodsLoading' />
            <van-empty description="暂无商品" :image="goodsEmpty" v-if="!goodsLoading && !goodsList.length" />
        </scroll-view>
        <IntegralModal v-model:show="showIntegralModal" :place-order="modal.placeOrder" :state="skuState"
            :safeBottom='true' />
    </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { useCommon } from "@/hooks";
import LoadLoading from "@/components/LoadLoading/index.vue"
import Card from "@/pages/Category/components/Card/index.vue";
import goodsEmpty from "@/static/images/category/empty.png";
import searchIcon from "@/static/images/home/search.png";
import { useGoodData } from "@/pages/Category/hooks";
import useExchangeData from "./hooks/useExchangeData";
import IntegralModal from "@/pages/Category/goodsDetail/components/IntegralModal/index.vue"
const initParams: any = {
    placeOrder: null,
    minPoints: 0,
    maxPoints: 0,
    channelId: null,
    type: 4,
}
const modal = ref<{
    placeOrder: any,
    minPoints: number,
    maxPoints: number,
    channelId: string,
    type: GoodsNamesType,
}>({ ...initParams })
const existIntegral = ref<GoodsExistIntegralType>(1)
const { jumpToUrl } = useCommon()
const { goodsList, loadGoodsData, goodsLoading, reloadGoodsData } = useGoodData({
    isUseToken: false,
    modal,
    existIntegral,
})
const { getPoints,points } = useExchangeData(modal)
const showIntegralModal = ref<boolean>(false)
const skuState = ref<any>({})
const chooseSku = (id: string) => {
    //获取当前商品
    const info = goodsList.value.find(item => (item.id || item.productId) === id) || {}
    skuState.value = JSON.parse(JSON.stringify(info))
    showIntegralModal.value = true
}
const jumpDetail = (info: any) => {
    const props = {
        id: info.id || info.productId,
        placeOrder: modal.value.placeOrder,
        isIntegral: existIntegral.value
    }
    jumpToUrl('GoodsDetail', props)
}
onLoad(({ channelId, placeOrder }) => {
    modal.value.channelId = channelId
    modal.value.placeOrder = placeOrder
})
onShow(() => {
    getPoints(()=>{
        modal.value.minPoints = points.value
        reloadGoodsData()
    })
})
</script>

<style scoped lang="scss">
:deep(.card-box .van-image__img) {
	border-radius: 20rpx;
}
.points-exchange {
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    padding: 0 20rpx 0;

    .search-input {
        border-radius: 45rpx;
        display: flex;
        align-items: center;
        padding: 20rpx;
        background-color: #F8F8F8;

        image {
            width: 30rpx;
            height: 30rpx;
            margin-right: 10rpx;
        }

        .input-warp {
            color: #999;
            font-size: 28rpx;
            flex: 1;
        }
    }

    .card-list {
        flex: 1;
        padding-top: 20rpx;
        overflow-y: auto;
        box-sizing: border-box;
    }
}
</style>