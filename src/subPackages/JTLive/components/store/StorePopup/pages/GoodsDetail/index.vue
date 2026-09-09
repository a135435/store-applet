<!--
 * @module components/store/StorePopup/pages/GoodsDetail
 * @description 直播间商品详情页组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间内嵌的商品详情页，用于在直播过程中展示和购买商品：
 * - 商品信息展示（图片/视频轮播、价格、规格、描述）
 * - SKU选择（单规格直接下单、多规格弹窗选择）
 * - 积分商品兑换
 * - 活动价格展示
 * - 处方药信息展示
 * - 图片/视频预览
 *
 * @features
 * - 媒体轮播：商品图片和视频的 swiper 轮播
 * - 媒体预览：点击图片/视频放大预览
 * - 活动价格：展示活动价、日常价、可省金额
 * - 规格选择：单规格直接下单，多规格弹窗选择
 * - 积分商品：积分兑换商品的特殊处理
 * - 处方药：OTC药品的说明书展示
 * - 商品标签：物流标签、积分标签
 * - 富文本描述：mp-html 渲染商品详情
 * - 底部按钮：立即购买/立即兑换
 * - 加载状态：商品数据加载时的 loading 展示
 *
 * @props
 * - pageParams: 商品参数（对象或商品ID）
 * - curPage: 当前页面索引
 *
 * @emits
 * - pushRouteStock: 页面栈推进
 * - changeParams: 页面参数变更
 * - update:curPage: 页面索引更新
 *
 * @hooks-dependencies
 * - useGoodsInfo: 商品信息管理
 * - useCart: 购物车逻辑
 * - useCureInfo: 商品标签处理
 * - useSkuBuy: SKU购买逻辑
 * - usePreview: 媒体预览逻辑
 -->
<template>
    <JLoadingWrapper :show="isLoading || skuBuyLoading" :retry-tip="retryTip">
        <view class="goods-box">
            <view class="goods-content">
                <swiper class="content-swiper" indicator-color='#fff' :loop="true" :current="curSwiperStatus.currentIndex"
                    @change="handleSwiperChange" :indicator-dots="true" indicator-active-color='#4DA4FF' :autoplay="false"
                    :interval="3000">
                    <swiper-item v-for="(item, index) in productImgDTOList" :key="item.id">
                        <view class="swiper-item">
                            <image :src="item.path" @click="handlePreview(index, item.type)" mode="aspectFit"
                                v-if="item.type == MediaTypeEnum.Image"></image>
                            <GoodsVideo ref='goodsVideoRef' :autoplay="true" :src="item.path"
                                v-if="item.type == MediaTypeEnum.Video" @click-mask="handlePreview(index, item.type)"
                                :poster="firstImg"></GoodsVideo>
                        </view>
                    </swiper-item>
                </swiper>
                <view class="content-container">
                    <view class="activity-warp" v-if="isExistActivePrice">
                        <view class="warp-price">
                            <view class="price-content">
                                <view class="content-info">
                                    <view class="info-label">
                                        <text>活动价</text>
                                        <text>￥</text>
                                    </view>
                                    <view class="info-price" style="font-size: 32rpx;">
                                        <text>{{ ((curGoodsInfo.activityPrice || 0) / 100).toFixed(2) }}</text>
                                    </view>
                                </view>
                                <view class="content-rectangle">
                                    <view class="rectangle-price">
                                        <text>可省</text>
                                        <text>￥</text>
                                        <text>{{ discountPrice }}</text>
                                    </view>
                                </view>
                            </view>
                            <view class="price-content" style="margin-top:8rpx;">
                                <view class="content-info">
                                    <view class="info-label" style="padding-top: 5px;">
                                        <text>日常价</text>
                                        <text>￥</text>
                                    </view>
                                    <view class="info-price">
                                        <text>{{ ((curGoodsInfo.price || 0) / 100).toFixed(2) }}</text>
                                    </view>
                                </view>
                            </view>
                        </view>
                        <view class="warp-sold" v-if="systemStore.isProductSalesDisplay">{{ initSaled }}</view>
                    </view>
                    <view class="container-warp" :style="containerStyle">
                        <BannerContainer custom-style="margin-bottom:20rpx;" :is-show-title="false">
                            <view class="content-banner">
                                <view class="banner-header">
                                    <view class="banner-price">
                                        <IntegralContent :sku-info="curGoodsInfo"
                                            v-if="existIntegral == GoodsExistIntegralEnum.Exist">
                                        </IntegralContent>
                                        <PriceContent v-else :sku-info="curGoodsInfo" />
                                    </view>
                                    <view class="sold" v-if="!isExistActivePrice && systemStore.isProductSalesDisplay">
                                        {{ initSaled }}
                                    </view>
                                </view>
                                <view class="banner-desc">
                                    <GoodsTitle :state="tempGoodsInfo" customStyle="font-size: 28rpx;">
                                    </GoodsTitle>
                                </view>
                                <view class="tag-list">
                                    <template v-for="(item, index) in expressTagList" :key="item.id">
                                        <view @click="showExpressTip = true" v-if="item.isShow">
                                            <TagBtn :active="true" type="primary"
                                                customStyle="margin:0 20rpx 20rpx 0;border-radius:16rpx;background-color: transparent !important;">
                                                {{ item.name }}
                                            </TagBtn>
                                        </view>
                                    </template>
                                    <TagBtn :active="true" type="danger" v-if="!isNullOrUnDef(curGoodsInfo.points)"
                                        custom-style="margin:0 20rpx 20rpx 0;border-radius:16rpx;background-color: transparent !important;">
                                        可获得{{ curGoodsInfo.points }}积分
                                    </TagBtn>
                                </view>
                            </view>
                        </BannerContainer>
                        <BannerContainer custom-style="margin-bottom:20rpx;" :is-show-title="false"
                            v-if="existIntegral == GoodsExistIntegralEnum.Exist || curType == GoodsType.COMMON_GOODS">
                            <view class="banner-sku" @click="handleShowModal('sku')">
                                <view class="sku-left">
                                    <view class="label">规格</view>
                                    <view class="content">
                                        已选：{{ curGoodsInfo.name || curGoodsInfo.specName }}
                                    </view>
                                </view>
                                <view class="sku-right">
                                    <van-icon name="arrow" />
                                </view>
                            </view>
                        </BannerContainer>
                        <BannerContainer v-if="curType == GoodsType.OTC_DRUG && tempGoodsInfo.isPres == 0"
                            custom-style="margin-bottom:20rpx;" :is-show-title="false">
                            <MedicinalExplian :state="productInsertsDTO"></MedicinalExplian>
                        </BannerContainer>
                        <BannerContainer title="详情" :is-show-line="false" v-if="tempGoodsInfo.desc">
                            <view class="info-rich">
                                <mp-html :content="descReady ? tempGoodsInfo.desc : ''" class="ql-editor" />
                            </view>
                        </BannerContainer>
                    </view>
                </view>
            </view>
            <view class="footer-box">
                <van-button class="btn" round @click="handleShowModal('shop')" type="danger"
                    custom-style="width:100%;" color="var(--error-color-gradient)" :disabled="isGoodsActionDisabled">{{ btnText
                    }}</van-button>
            </view>
        </view>
    </JLoadingWrapper>
    <!-- 物流 -->
    <ExpressTipModal v-model:show="showExpressTip" />
    <!-- 商品规格 -->
    <GoodsSkuModal v-if="skuModalRender" v-model:show="showSku" v-model:sku-id="curSku" :isWatchGoods="false" :is-show-init-cart-count="true"
        :state="tempGoodsInfo" @refresh="handleRefresh" />
    <!-- 积分商品规格 -->
    <IntegralModal v-if="integralModalRender" v-model:show="showIntegralModal" v-model:sku-id="curSku" :state='tempGoodsInfo'
        @refresh="handleRefresh">
    </IntegralModal>
    <!-- 图片视频预览 -->
    <MediaPreview v-model:show="showPreview" :previewList="previewList" v-model:type="curSwiperStatus.type"
        :videoPlayStatus="videoPlayStatus" v-model:currentIndex="curSwiperStatus.currentIndex"
        @closePreview="closePreview" />
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick, type StyleValue } from "vue"
import { isNullOrUnDef, isObject, isString } from "@/utils/isUtils";
import { useLazyMount } from "@/subPackages/JTLive/hooks/useLazyMount";
import GoodsSkuModal from "../../components/GoodsSkuModal/index.vue"
import IntegralModal from "../../components/IntegralModal/index.vue"
import GoodsTitle from "@/components/GoodsTitle.vue"
import GoodsVideo from "../../components/GoodsVideo.vue";
import MediaPreview from "@/components/MediaPreview/index.vue";
import JLoadingWrapper from "@/components/JLoadingWrapper/index.vue"
import PriceContent from "../../components/PriceContent.vue"
import IntegralContent from "@/pages/Category/components/IntegralContent.vue"
import BannerContainer from "@/components/BannerContainer/index.vue";
import ExpressTipModal from "../../components/ExpressTipModal.vue";
import MedicinalExplian from "../../components/MedicinalExplian.vue";
import { useSkuBuy } from "../../hooks/useSkuBuy";
import TagBtn from "@/components/TagBtn/index.vue";
import "@/static/css/quill.bubble.css"
import "@/static/css/quill.core.css"
import "@/static/css/quill.snow.css"
import { StorePageEnum, GoodsType, GoodsExistIntegralEnum, MediaTypeEnum } from "@/enum/goodsTypeEnum";
import { useGoodsInfo, useCart,useCureInfo,usePreview } from "./hooks"
import type { PageNums } from "../../types";
import { useLiveRoomPageContext } from "@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext";

import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { retryCountdownState } from "@/subPackages/JTLive/utils/retryCountdown";

const systemStore = useSystemStoreWithoutSetup();
const pageContext = useLiveRoomPageContext()

const props = withDefaults(defineProps<{
    pageParams: any,
    curPage: number,
}>(), {
    pageParams: null,
    curPage: 1
})
const emits = defineEmits<{
    'pushRouteStock': [PageNums],
    'changeParams': [PageNums, any],
    'update:curPage': [any],
}>()


// 429 限流重试中（visible=true）时，把文案与剩余秒数传给 JLoadingWrapper 展示
const retryTip = computed<{ title: string; remainSeconds: number } | null>(() => {
	if (!retryCountdownState.visible) return null;
	return {
		title: retryCountdownState.title,
		remainSeconds: retryCountdownState.remainSeconds,
	}
})

const { tempGoodsInfo, isLoading,initSaled, showSku, skuInfo, detailId, soldOutStatus, showIntegralModal, existIntegral,
    productInsertsDTO, productImgDTOList, isInitSku, curType, customStyleTag, getDetail, firstImg } = useGoodsInfo()
const { handleSave, curSku, curGoodsInfo, discountPrice, isExistActivePrice, skuList, setMinSkuData, setSkuInfo } = useCart({ goodsInfo: tempGoodsInfo, existIntegral, isWatchGoods: false })
const { tagList, expressTagList, showExpressTip } = useCureInfo(tempGoodsInfo, curGoodsInfo)
const { handleIntegralSaveOnly, handleSaveOnly,isLoading:skuBuyLoading } = useSkuBuy(skuInfo)
const { showPreview, handleSwiperChange, handlePreview, playVideo, goodsVideoRef, previewList, curSwiperStatus, videoPlayStatus, closePreview } = usePreview(productImgDTOList)
// SKU/积分弹窗懒挂载：首次 show 后常驻，避免详情页首帧创建重组件
const skuModalRender = useLazyMount(showSku)
const integralModalRender = useLazyMount(showIntegralModal)
// mp-html 富文本延后一帧渲染：让首屏轮播/价格/标题先渲染，避免大段富文本集中引发 setData 卡顿
const descReady = ref(false)
watch(
    () => tempGoodsInfo.value.desc,
    (desc) => {
        if (desc) {
            descReady.value = false
            nextTick(() => {
                descReady.value = true
            })
        } else {
            descReady.value = false
        }
    },
)
// 统一控制详情页购买入口的禁用态：仅根据商品上下架状态判断。
const isGoodsActionDisabled = computed(() => {
    return Number(tempGoodsInfo.value?.isPublish ?? 1) === 0 || Number(soldOutStatus.value) === 0
})
const containerStyle = computed<StyleValue>(() => {
    let result: StyleValue = {};
    if (isExistActivePrice.value) {
        result = {
            marginTop: '-16rpx',
            position: 'relative',
        }
    }
    return result;
});
const btnText = computed(() => {
    if (Number(soldOutStatus.value) === 0) {
        return '售罄'
    }
    return existIntegral.value == GoodsExistIntegralEnum.Exist ? '立即兑换' : '立即购买'
})
const handleRefresh = (info: any) => {
    emits('changeParams', StorePageEnum.CONFIRMORDER, info)
    emits('pushRouteStock', StorePageEnum.GOODSDETAIL)
    emits('update:curPage', StorePageEnum.CONFIRMORDER)
}

/**
 * 校验详情页当前商品是否允许继续操作。
 * @returns true 表示允许打开 SKU/继续购买；false 表示当前应拦截。
 */
const ensureGoodsActionAvailable = () => {
    if (Number(tempGoodsInfo.value?.isPublish ?? 1) === 0) {
        uni.showToast({
            title: '商品已下架！',
            icon: 'none',
        })
        return false
    }
    return true
}
//单规格立即下单
const handleClick = () => {
    if (!ensureGoodsActionAvailable()) {
        return
    }
    if (!skuList.value.length) {
        return
    }
    if (skuList.value.length > 1) {
        if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
            showIntegralModal.value = true
            return
        }
        showSku.value = true
        return
    }
    //单一规格
    const _sku = skuList.value[0]
    const saveFn = existIntegral.value == GoodsExistIntegralEnum.Exist ? handleIntegralSaveOnly : handleSaveOnly
    skuInfo.value = {
        productId: tempGoodsInfo.value.id || tempGoodsInfo.value.productId,
        specId: _sku.id,
        count: 1,
        type: tempGoodsInfo.value.type,
        version: _sku.version,
        isVirtual: tempGoodsInfo.value.isVirtual,
        price: _sku.price,
        availStocks: _sku.availStocks,
        upper: _sku.upper,
        // 透传直播间上下架状态，供 useSkuBuy 做统一兜底校验。
        isPublish: tempGoodsInfo.value.isPublish,
        isDeleted: _sku.isDeleted,
        isIntegral: existIntegral,
        exchangePoints: _sku.exchangePoints || 0,
    }
    saveFn((info: any) => {
        handleRefresh(info)
    })
}
const handleShowModal = (type: 'sku' | 'shop') => {
    switch (type) {
        case 'sku':
            if (!ensureGoodsActionAvailable()) {
                return
            }
            if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
                showIntegralModal.value = true
                return
            }
            showSku.value = true
            break;
        case "shop":
            handleClick()
            break;
        default:
            break;
    }
}
//规则选择
const changeSku = (item: any) => {
    curSku.value = item.id;
};

/**
 * 查找详情商品在房间中的状态来源（可见列表优先，其次讲解商品）。
 * 列表/讲解商品是直播间统一维护的状态源；找不到返回 null（不推断，避免误拦截）。
 */
function findMatchedRoomGoods(currentId: string) {
    if (!currentId) {
        return null
    }
    const listMatched = (pageContext.goodsList.value || []).find((item: any) =>
        String(item?.productId || item?.id || '') === currentId,
    )
    if (listMatched) {
        return listMatched
    }
    const recommendGoodsItem = pageContext.recommendGoods.value
    return String(recommendGoodsItem?.productId || recommendGoodsItem?.id || '') === currentId
        ? recommendGoodsItem
        : null
}

/**
 * 用房间统一状态源（列表/讲解商品）回写详情商品的上下架与售罄状态。
 * 详情页不再独立查询接口；列表不存在当前商品时不推断。
 */
function syncRoomGoodsState() {
    const currentId = String(detailId.value || '')
    if (!currentId || !tempGoodsInfo.value) {
        return
    }

    const matchedRoomGoods = findMatchedRoomGoods(currentId)
    if (!matchedRoomGoods) {
        return
    }

    const nextIsPublish = matchedRoomGoods.isPublish ?? tempGoodsInfo.value.isPublish
    tempGoodsInfo.value = {
        ...tempGoodsInfo.value,
        isPublish: nextIsPublish,
    }
    // 同步售罄态（0=售罄，1=未售罄；字段缺失兜底为未售罄，不阻塞购买）
    soldOutStatus.value = Number(matchedRoomGoods.isSoldOut) === 0 ? 0 : 1

    if (Number(nextIsPublish ?? 1) === 0) {
        showSku.value = false
        showIntegralModal.value = false
    }
}

//监听id变化
watch(() => props.pageParams, (val) => {
    detailId.value = isObject(val) ? val?.id : val
    if (isObject(val)) {
        existIntegral.value = val?.isIntegral || GoodsExistIntegralEnum.NotExist
    }
    getDetail(() => {
        if (!isInitSku.value) {
            return
        }
        // setSkuInfo(val?.specId)
        curSku.value = ''
        setMinSkuData()
        syncRoomGoodsState()
    })
}, {
    immediate: true
})

// 仅当详情商品在房间列表/讲解商品中的 isPublish、isSoldOut 状态（或存在性）变化时才回写，
// 避免其他商品变化导致 goodsList 引用变更时触发无效的 syncRoomGoodsState。
// 配合 useLiveStore.applyGoodsVisibility 的引用稳定化，可大幅降低详情页 setData 频率。
const detailStateSignature = computed(() => {
    const currentId = String(detailId.value || '')
    if (!currentId) {
        return ''
    }
    const matched = findMatchedRoomGoods(currentId)
    if (!matched) {
        return 'absent'
    }
    return `p:${matched.isPublish ?? 1}|s:${matched.isSoldOut ?? 1}`
})
watch(detailStateSignature, () => {
    syncRoomGoodsState()
})

watch(
    () => pageContext.isStoreLoading.value,
    (loading) => {
        if (!loading) {
            // 房间商品同步完成后再做一次回写，避免详情页初始阶段误判下架。
            syncRoomGoodsState()
        }
    }
)
</script>

<style scoped lang="scss">
:deep(.header-title-container) {
    margin: 8rpx 0 20rpx 0 !important;
}

.shelve {
    filter: opacity(50%);
}

.goods-box {
    background-color: #f8f8f8;
    width: 100%;
    padding-bottom: calc(20rpx*2 + constant(safe-area-inset-bottom));
    padding-bottom: calc(20rpx*2 + env(safe-area-inset-bottom));

    .goods-content {
        .content-swiper {
            height: 680rpx;
            // padding:0 24rpx;

            .swiper-item {
                width: 100%;
                height: 100%;

                image {
                    width: 100%;
                    height: 100%;
                }
            }
        }

        .content-container {
            padding: 24rpx;

            .activity-warp {
                width: 100%;
                min-height: 816rpx;
                display: flex;
                align-items: center;
                justify-content: space-between;
                box-sizing: border-box;
                padding: 16rpx;
                color: #fff;
                font-size: 24rpx;
                background-size: 100% 100%;
                background-repeat: no-repeat;
                background-image: url('@/static/images/category/activity.png');

                .warp-price {
                    z-index: 1;

                    .price-content {
                        display: flex;

                        .content-info {
                            display: flex;
                            margin-right: 8rpx;

                            .info-label {
                                padding-top: 22rpx;
                                font-size: 24rpx;
                            }

                            .info-price {
                                font-size: 36rpx;
                            }
                        }

                        .content-rectangle {
                            box-sizing: border-box;
                            display: flex;
                            align-items: center;
                            font-size: 24rpx;
                            padding: 6rpx 20rpx;
                            background-size: 100% 100%;
                            background-repeat: no-repeat;
                            background-image: url('@/static/images/category/rectangle.png');

                            .rectangle-price {
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                font-size: 24rpx;
                                color: #FF4D00;
                            }
                        }
                    }
                }

                .warp-sold {
                    color: #fff;
                    font-size: 28rpx;
                    word-break: break-all;
                    white-space: nowrap;
                }
            }

            .container-warp {
                .banner-sku {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;

                    .sku-list {
                        flex: 1;
                        overflow: auto;
                        display: flex;
                        align-items: center;

                        .sku-item {
                            margin-right: 20rpx;
                        }
                    }

                    .sku-left {
                        flex: 1;
                        display: flex;
                        align-items: center;
                        font-size: 24rpx;
                        overflow: hidden;

                        .label {
                            color: #666666;
                            margin-right: 24rpx;
                        }

                        .content {
                            flex: 1;
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                        }
                    }

                    .sku-right {
                        padding-left: 20rpx;
                    }
                }
            }


            .content-banner {
                width: 100%;
                box-sizing: border-box;

                .banner-header {
                    margin-bottom: 20rpx;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    font-size: 24rpx;

                    .banner-price {
                        display: flex;
                        align-items: center;

                    }

                    .sold {
                        max-width: 400rpx;
                        color: #666666;
                    }
                }

                .banner-desc {
                    display: flex;
                    align-items: center;
                    margin-bottom: 20rpx;
                }

                .banner-durp {
                    display: flex;
                    align-items: center;
                    color: #666;
                    font-size: 24rpx;
                    margin-bottom: 20rpx;
                }

                .tag-list {
                    display: flex;
                    flex-wrap: wrap;
                }
            }

            .info-rich {

                .rich-tip {
                    font-size: 24rpx;
                }

                .rich-content {
                    width: 100%;
                    margin-top: 20rpx;

                    .share-img {
                        width: 100%;
                    }
                }
            }
        }
    }

    .footer-box {
        position: fixed;
        left: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100vw;
        padding: 16rpx 24rpx;
        padding-bottom: calc(16rpx + constant(safe-area-inset-bottom));
        padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
        box-sizing: border-box;
        background-color: #fff;
        border-top: 4rpx solid #FFEDE5;

        .btn {
            width: 100%;
            color: #fff;
        }
    }
}

:deep(.ql-editor) {
    padding: 0 !important;
}

:deep(.ql-editor image) {
    width: 100vw !important;
    display: block;
}
</style>
