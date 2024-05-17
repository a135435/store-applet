<template>
    <view class="cure-box">
        <view class="header-box">
            <view class="search-warp" @click="jumpToUrl('Search')">
                <van-search readonly shape="round" placeholder="搜索" />
            </view>
            <view class="cate-warp">
                <view class="cate-item" @click="handleClick(item)" v-for="item in cateList" :key="item.id">
                    <TagBtn :active="modal.activeKey === item.id">
                        {{ item.name }}
                    </TagBtn>
                </view>
            </view>
        </view>
        <scroll-view class="card-container isIPhoneXRegexBottom" :scroll-y="true" @scrolltolower="loadGoodsData">
            <view class="card-list">
                <view class="card-item" @click="jumpToUrl('Therapy', { id: item.id })" v-for="item in goodsList"
                    :key="item.id">
                    <CureCard :cardInfo="item" />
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
    activeKey: ""
}
const modal = ref({ ...initParams })
const { jumpToUrl } = useCommon()
const { cateList, getCateList } = useCateData({
    type:2,
    isAll:true
})
const { goodsList, loadGoodsData, reloadGoodsData, goodsLoading } = useGoodData({
    type:2,
    isUseToken:true,
    modal
})

const handleClick = (item: any) => {
    modal.value.activeKey = item.id
    reloadGoodsData()
}
onLoad(() => {
    getCateList()
    reloadGoodsData()
})
</script>

<style scoped lang="scss">
.cure-box {
    .header-box {
        background-color: #fff;
        padding: 20rpx;

        .search-warp {
            width: 100%;
        }

        .cate-warp {
            margin-top: 20rpx;
            width: 100%;
            display: flex;
            overflow: auto;
            white-space: nowrap;

            .cate-item {
                margin-right: 20rpx;
            }
        }
    }

    .card-container {
        height: calc(100vh - 270rpx);
        width: 100%;

        .card-list {
            padding: 20rpx;
            box-sizing: border-box;
            width: 100%;
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;

            .card-item {
                width: calc(100% / 2.1);
                margin-bottom: 20rpx;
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