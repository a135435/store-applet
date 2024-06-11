<template>
    <view class="cure-box">
        <view class="header-box">
            <view class="search-warp" @click="jumpToUrl('Search')">
                <van-search readonly shape="round" placeholder="搜索" />
            </view>
            <view class="cate-warp">
                <view class="cate-item" @click="handleClick(item)" v-for="item in cateList" :key="item.id">
                    <TagBtn :active="modal.cateId === item.id">
                        {{ item.name }}
                    </TagBtn>
                </view>
            </view>
        </view>
        <scroll-view class="card-container isIPhoneXRegexBottom" :scroll-y="true" @scrolltolower="loadGoodsData">
            <view class="card-list">
                <view class="card-item" v-for="item in goodsList" :key="item.id">
                    <CureCard :placeOrder="modal.placeOrder" :custom-style="{width:'320rpx',margin:'15rpx'}" :cardInfo="item" />
                </view>
            </view>
            <LoadLoading :show='goodsLoading' />
            <van-empty description="暂无疗法" :image="goodsEmpty" v-if="!goodsLoading && !goodsList.length" />
        </scroll-view>
    </view>
</template>

<script setup lang="ts">
import { ref,watch } from "vue";
import { onShow, onLoad } from "@dcloudio/uni-app";
import CureCard from "@/pages/Home/components/CureBanner/components/Card.vue";
import TagBtn from "@/components/TagBtn/index.vue";
import goodsEmpty from "@/static/images/category/empty.png";
import LoadLoading from "@/components/LoadLoading/index.vue";
import { useCateData, useGoodData } from "@/pages/Category/hooks";
import { useCommon } from "@/hooks";
const initParams = {
    cateId: "",
    type:2,
    placeOrder:null,
}
const modal = ref({ ...initParams })
const { jumpToUrl } = useCommon()
const { cateList, getCateList } = useCateData({
    isAll:true,
    modal
})
const { goodsList, loadGoodsData, reloadGoodsData, goodsLoading } = useGoodData({
    isUseToken:true,
    modal
})

const handleClick = (item: any) => {
    if(goodsLoading.value){
        uni.showToast({
            title:'数据正在加载中，请勿重复点击',
            mask:true,
            icon:'none'
        })
        return
    }
    modal.value.cateId = item.id
    reloadGoodsData()
}
onLoad((options) => {
    modal.value.placeOrder = options.placeOrder
    getCateList()
    reloadGoodsData()
})
</script>

<style scoped lang="scss">
.cure-box {
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    .header-box {
        width: 100%;
        background-color: #fff;
        padding: 16rpx 24rpx 0;
        box-sizing: border-box;

        .search-warp {
            width: 100%;
        }

        .cate-warp {
            padding: 16rpx;
            width: 100%;
            display: flex;
            overflow: auto;
            white-space: nowrap;
            box-sizing: border-box;

            .cate-item {
                margin-right: 20rpx;
            }
        }
    }

    .card-container {
        background-color: #f8f8f8;
        flex: 1;
        overflow-y: scroll;

        .card-list {
            padding: 20rpx;
            box-sizing: border-box;
            width: 100%;
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            .card-item{
                margin-bottom: 20rpx;
                background-color: #fff;
                border-radius: 20rpx;
            }
        }
    }
}

:deep(.van-image__img) {
    border-radius: 20rpx;
}

:deep(.van-search) {
    padding: 0 !important;
}
</style>