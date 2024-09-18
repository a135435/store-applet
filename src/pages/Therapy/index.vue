<template>
     <Navigation :showLeft="isHiddenTabbar" @arrowLeftHander="handleBack(backPath)">
        <template #center>健康疗法</template>
    </Navigation>
    <view class="cure-box" :style="customStyle">
        <view class="header-box">
            <view class="search-warp" @click="jumpToUrl('Search')">
                <van-search readonly shape="round" placeholder="搜索" />
            </view>
            <view class="tabs">
                <van-tabs :ellipsis="false" :active="tempCateInfo.patentId" @click="handleParentClick($event.detail?.name)" color="var(--primary-color)">
                    <van-tab :title="item.name" :name="item.id" v-for="item in cateList" :key="item.id"></van-tab>
                </van-tabs>
            </view>
            <view class="cate-warp" v-if="curChildrenCate.length>1">
                <view class="cate-item" @click="handleChildClick(item.id)" v-for="item in curChildrenCate" :key="item.id">
                    <TagBtn :active="tempCateInfo.childId === item.id" :custom-style="{borderColor:tempCateInfo.childId === item.id?'transparent !important':'#eeeeee'}">
                        {{ item.name }}
                    </TagBtn>
                </view>
            </view>
        </view>
        <scroll-view class="card-container" :scroll-y="true" @scrolltolower="loadGoodsData">
            <view class="card-list">
                <view class="card-item" v-for="item in goodsList" :key="item.id">
                    <CureCard :placeOrder="modal.placeOrder" :custom-style="{width:'320rpx',margin:'15rpx'}" :cardInfo="item" />
                </view>
            </view>
            <!-- <LoadLoading :show='goodsLoading' /> -->
            <van-empty description="暂无疗法" :image="goodsEmpty" v-if="!goodsLoading && !goodsList.length" />
        </scroll-view>
    </view>
    <Tabbar />
</template>

<script setup lang="ts">
import { ref,watch,computed,type StyleValue } from "vue";
import { onShow, onLoad, onHide } from "@dcloudio/uni-app";
import CureCard from "@/pages/Home/components/CureBanner/components/Card.vue";
import TagBtn from "@/components/TagBtn/index.vue";
import goodsEmpty from "@/static/images/category/empty.png";
import LoadLoading from "@/components/LoadLoading/index.vue";
import { useCateData, useGoodData } from "@/pages/Category/hooks";
import Navigation from "@/components/Navigation/index.vue";
import useCommon,{ type JumpType } from "@/hooks/useCommon";
import Tabbar from "@/components/Tabbar/index.vue"
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import { routesMap } from "@/routes/maps";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
const { setSelectedTabKey,setTabbarDisplay,isHiddenTabbar,navigationListRef } = useTabbar()
const {navigationConfigList} = useSystemStoreWithoutSetup();
const initParams = {
    cateId: "",
    type:2,
    placeOrder:null,
}
const { jumpToUrl,handleBack } = useCommon()
const modal = ref({ ...initParams })
const backPath = ref<JumpType>(null)
const { goodsList, loadGoodsData, reloadGoodsData, goodsLoading } = useGoodData({
    isUseToken:true,
    modal,
    isShowLoading:true
})
const { cateList,curChildrenCate, getCateList,handleChildClick,handleParentClick,tempCateInfo,initCateInfo } = useCateData({
    isAll:true,
    modal,
    callback:reloadGoodsData,
})
const customStyle = computed<StyleValue>(()=>{
    return {
        height:`calc(100vh - 84px - ${!isHiddenTabbar.value?'(100rpx + env(safe-area-inset-bottom))':'env(safe-area-inset-bottom)'})`
    }
})
onLoad((options) => {
    const { parentId,id,placeOrder,backUrl } = options
    tempCateInfo.patentId = parentId
    tempCateInfo.childId = id
    modal.value.placeOrder = placeOrder
    backPath.value = backUrl
    initCateInfo()
})
onShow(()=>{
    if(isHiddenTabbar.value){
       return 
    }
    setSelectedTabKey(routesMap[RouteName.Therapy].path)
    const isTabbar = navigationConfigList.some((item:any)=>item.pagePath == routesMap[RouteName.Therapy].path )
    setTabbarDisplay(isTabbar);
})
onHide(()=>{
    setTabbarDisplay(true);
})
</script>

<style scoped lang="scss">
@import '@/components/Tabbar/style.scss';
:deep(.van-tabs__line){
    height: 8rpx;
    border-radius: 0;
    border-top-left-radius: 20rpx;
    border-top-right-radius: 20rpx;
}
.cure-box {
    padding-top: 84px;
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    height: calc(100vh - $tabber-height);
    .header-box {
        width: 100%;
        background-color: #fff;
        padding: 16rpx 24rpx 0;
        box-sizing: border-box;

        .tabs{
            width: 100%;
            margin-bottom: 16rpx;
        }
        .search-warp {
            width: 100%;
        }

        .cate-warp {
            padding: 0 16rpx 16rpx 16rpx;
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