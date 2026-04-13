<!--
 * @module components/store/StorePopup/pages/GoodsList
 * @description 商品列表组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间商品列表页面，提供商品搜索、分类筛选和购买入口。
 * 支持两种数据源：
 * - 房间推送商品：主播讲解商品列表
 * - 接口查询商品：课程关联商品列表
 *
 * @features
 * - 关键词搜索：按商品名称实时搜索
 * - 分类筛选：分类标签切换过滤
 * - 商品卡片：展示商品图片、名称、价格
 * - SKU 选择：单规格直接购买，多规格弹窗选择
 * - 积分商品：积分商品使用积分弹窗
 * - 商品详情跳转：点击商品跳转详情页
 * - 下架状态同步：商品下架时更新显示状态
 *
 * @props
 * - pageParams: 页面参数
 * - courseTplId: 课程模板ID
 * - courseId: 课程ID
 * - playType: 播放类型（0=录播，1=直播）
 * - videoPlayTime: 视频播放时间
 *
 * @emits
 * - changeParams: 页面参数变更
 * - update:loading: 加载状态变更
 * - update:curPage: 页面切换
 * - pushRouteStock: 页面历史栈操作
 -->
<template>
    <view class="goods-list">
        <view class="search-box">
            <view class="input-box">
                <van-icon name="search" size="32rpx" />
                <input type="text" v-model="modal.keyword" placeholder="请输入商品名称" @keyup.enter="handleSearch" />
            </view>
            <view class="search-btn" @click="handleSearch">搜索</view>
        </view>
        <view class="tag-list" v-if="cateList.length">
            <view class="tag-item" @click="handleCate(item.id)" v-for="item in cateList" :key="item.id">
                <TagBtn :active="modal.cateId === item.id" type="danger" customStyle="margin-right: 10px;">
                    {{ item.name }}
                </TagBtn>
            </view>
        </view>
        <!-- <scroll-view scroll-y :refresher-enabled="true" @refresherrestore="handleRefreshStore"
            :refresher-triggered="isPullLoadingRef" :refresher-threshold="100" @refresherrefresh="onRefresh"
            class="content-wrapper" @scrolltolower="loadGoodsData">
            <view class="card-info" v-for="item in tempGoodsList" @click="handleDetail(item)" :key="item.id">
                <Card @updateDown="handleUpdateDown" :playType="playType" :exist-integral="convertIntegralType(item.productType)" :videoPlayTime="videoPlayTime"
                    :card-info="item" @Evbuy="handleBuy" />
            </view>
            <LoadLoading :show="isLoading" :status="loadStatus" />
        </scroll-view> -->
        <scroll-view scroll-y class="content-wrapper" @scrolltolower="loadGoodsData">
            <view class="card-info" v-for="item in goodsList" @click="handleDetail(item)" :key="item.id">
                <Card @updateDown="handleUpdateDown" :playType="playType" :cateId="modal.cateId"
                    :keyword="modal.keyword" :exist-integral="convertIntegralType(item.productType)"
                    :videoPlayTime="videoPlayTime" :card-info="item" @Evbuy="handleBuy" />
            </view>
            <LoadLoading :show="isLoading" :status="loadStatus" />
        </scroll-view>
    </view>
    <GoodsSkuModal v-model:show="showSku" product-id-field="productId" :is-show-init-cart-count="true"
        :safeBottom='true' :state="skuState" @refresh="handleRefresh" />
    <IntegralModal v-model:show="showIntegralModal" :state="skuState" @refresh="handleRefresh" :safeBottom='true' />
</template>

<script setup lang="ts">
import { ref, onMounted, inject, watch, nextTick, getCurrentInstance } from "vue";
import LoadLoading from "@/components/LoadLoading/index.vue";
import GoodsSkuModal from "../../components/GoodsSkuModal/index.vue";
import IntegralModal from "../../components/IntegralModal/index.vue";
import TagBtn from "@/components/TagBtn/index.vue";
import Card from "./components/Card.vue";
import { useGoodsData } from "./hooks";
import { useSkuBuy } from "../../hooks/useSkuBuy";
import { StorePageEnum } from "@/enum/goodsTypeEnum";
import { isArray } from "@/utils/isUtils";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { convertIntegralType } from "@/utils/S/storeUtils";
import { isNullOrUnDef } from "@/utils/isUtils";
import type { PageNums } from "../../types";
import { useLiveRoomPageContext } from "@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext";
const props = withDefaults(defineProps<{
    pageParams: any,
    curPage: number,
    courseTplId: string,
    playType: 0 | 1,
    videoPlayTime: number
}>(), {
    pageParams: null,
    courseTplId: null,
    playType: 0,
    curPage: 1,
    videoPlayTime: 0
})
const emits = defineEmits<{
    'changeParams': [PageNums, any],
    'update:loading': [boolean],
    'update:curPage': [any],
    'pushRouteStock': [PageNums]
}>()
const initParams = {
    keyword: '',
    cateId: '',
    courseTplId: null,
}
const pageContext = useLiveRoomPageContext()
/** 搜索条件 */
const modal = ref({ ...initParams })
/** 积分弹窗显示状态 */
const showIntegralModal = ref<boolean>(false)
/** SKU 信息 */
const skuInfo = ref<any>({})
const { handleSaveOnly, handleIntegralSaveOnly } = useSkuBuy(skuInfo)
const {
    isLoading,
    loadGoodsData,
    reloadGoodsData,
    onRefresh,
    goodsList,
    loadStatus,
    handleRefreshStore,
    isPullLoadingRef,
    tempGoodsList,
    filterGoodsList,
    cateList,
} = useGoodsData(modal, {
    roomGoodsList: pageContext.goodsList,
    roomGoodsLoading: pageContext.isStoreLoading,
})
/** SKU 弹窗显示状态 */
const showSku = ref<boolean>(false)
/** SKU 弹窗状态数据 */
const skuState = ref<any>({})
/** SKU 确认后跳转确认订单页 */
const handleRefresh = (info: any) => {
    emits('changeParams', StorePageEnum.CONFIRMORDER, info)
    emits('pushRouteStock', StorePageEnum.GOODSLIST)
    emits('update:curPage', StorePageEnum.CONFIRMORDER)
}
/** 关键词搜索过滤 */
const handleSearch = () => {
    filterGoodsList('keyword')
}
/** 跳转商品详情页 */
const handleDetail = (info: any) => {
    emits('changeParams', StorePageEnum.GOODSDETAIL, {
        id: info.productId,
        isIntegral: convertIntegralType(info.productType),
    })
    emits('pushRouteStock', StorePageEnum.GOODSLIST)
    emits('update:curPage', StorePageEnum.GOODSDETAIL)
}
/**
   * 立即购买
   * - 单规格：直接调用购买接口
   * - 多规格普通商品：弹出 SKU 选择弹窗
   * - 多规格积分商品：弹出积分选择弹窗
   */
const handleBuy = (id: string) => {
    //获取当前id的数据
    const curGoods = tempGoodsList.value.find((i: any) => (i.id || i.productId) === id) || {}
    let list = []
    const existIntegral = convertIntegralType(curGoods.productType)
    if (existIntegral == GoodsExistIntegralEnum.Exist) {
        list = curGoods?.appletPointSpecDTOS || []
    } else {
        list = curGoods?.appletProductSpecDTOList || []
    }
    skuState.value = curGoods
    if (!list.length) {
        return
    }
    if (list.length > 1) {
        if (existIntegral == GoodsExistIntegralEnum.Exist) {
            showIntegralModal.value = true
            return
        }
        showSku.value = true
        return
    }
    //单一规格
    const _sku = list[0]
    const saveFn = existIntegral == GoodsExistIntegralEnum.Exist ? handleIntegralSaveOnly : handleSaveOnly
    skuInfo.value = {
        productId: curGoods.productId,
        specId: _sku.id,
        count: 1,
        type: curGoods.type,
        version: _sku.version,
        isVirtual: curGoods.isVirtual,
        price: _sku.price,
        availStocks: _sku.availStocks,
        upper: _sku.upper,
        isDeleted: _sku.isDeleted,
        isIntegral: existIntegral,
        exchangePoints: _sku.exchangePoints || 0,
    }
    saveFn((info: any) => {
        handleRefresh(info)
    })
}
/** 更新商品下架状态（保持筛选条件下的显示逻辑） */
const handleUpdateDown = ({ id, isShow }) => {
    goodsList.value.forEach(item => {
        if (item.id == id && (modal.value.cateId === '' || modal.value.cateId == item.cateId)
            && !isNullOrUnDef(item.frontName) && item.frontName.includes(modal.value.keyword)) {
            // console.log(id, isShow, '修改显示隐藏')
            item.isShow = isShow
        }
    })
}
/** 点击分类标签切换 */
const handleCate = (id: string) => {
    modal.value.cateId = id
    filterGoodsList('category')
}
/** 重载商品数据（关闭弹窗、重置筛选、重新请求） */
const reloadFn = async () => {
    showIntegralModal.value = false
    showSku.value = false
    modal.value.cateId = ''
    modal.value.courseTplId = props.courseTplId
    return reloadGoodsData()
}
defineExpose({
    reloadFn
})
onMounted(() => {
    // reloadFn()
})
</script>

<style lang="scss" scoped>
.goods-list {
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 0 22rpx;

    .search-box {
        margin-bottom: 16rpx;
        display: flex;
        align-items: center;
        font-size: 28rpx;
        box-sizing: border-box;

        .input-box {
            flex: 1;
            background-color: #F8F8F8;
            border-radius: 54rpx;
            padding: 12rpx 24rpx;
            display: flex;
            align-items: center;
            margin-right: 20rpx;

            input {
                margin-left: 8rpx;
                flex: 1;
                background-color: transparent;
                outline: none;
                border: none;

                &::placeholder {
                    color: #999999;
                }
            }
        }

        .search-btn {
            height: 100%;
            display: flex;
            align-items: center;
        }
    }

    .tag-list {
        margin-bottom: 30rpx;
        width: 100%;
        display: flex;
        overflow: auto;
        white-space: nowrap;
        box-sizing: border-box;
        padding: 16rpx 0;
    }

    .content-wrapper {
        flex: 1;
        box-sizing: border-box;
        overflow-y: auto;
    }
}
</style>
