<template>
    <JLoadingWrapper :show="isLoading || goodLoading">
        <view class="goods-box">
            <view class="goods-content">
                <van-swipe class="content-swiper" ref="swiperRef" @change="handleSwiperChange" :loop="false"
                    indicator-color="#4DA4FF">
                    <van-swipe-item v-for="(item, index) in productImgDTOList" :key="item.id">
                        <view class="swiper-item">
                            <van-image v-if="item.type == MediaTypeEnum.Image" fit="contain"
                                @click="handlePreview(index, item.type)" width="100%" height="100%" :src="item.path" />
                            <GoodsVideo ref='goodsVideoRef' :autoplay="true" :src="item.path"
                                v-if="item.type == MediaTypeEnum.Video" @click-mask="handlePreview(index, item.type)"
                                :poster="firstImg"></GoodsVideo>
                        </view>
                    </van-swipe-item>
                </van-swipe>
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
                        <view class="warp-sold">{{ initSaled }}</view>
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
                                    <view class="sold" v-if="!isExistActivePrice">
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
                                                style="margin:0 20rpx 20rpx 0;border-radius:16rpx;background-color: transparent !important;">
                                                {{ item.name }}
                                            </TagBtn>
                                        </view>
                                    </template>
                                    <TagBtn :active="true" type="warning" v-if="!isNullOrUnDef(curGoodsInfo.points)"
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
                            custom-style="margin-bottom:20rpx;" :is-show-line="false" title="说明书">
                            <MedicinalExplian :state="productInsertsDTO"></MedicinalExplian>
                        </BannerContainer>
                        <BannerContainer title="详情" :is-show-line="false" v-if="tempGoodsInfo.desc">
                            <view class="info-rich">
                                <mp-html :content="tempGoodsInfo.desc" class="ql-editor" />
                            </view>
                        </BannerContainer>
                    </view>
                </view>
            </view>
            <view class="footer-box">
                <van-button class="btn" round @click="handleShowModal('shop')" :disabled="false">{{btnText}}</van-button>
            </view>
        </view>
        <!-- 物流 -->
        <ExpressTipModal v-model:show="showExpressTip" />
        <!-- 商品规格 -->
        <GoodsSkuModal v-model:show="showSku" v-model:sku-id="curSku" :isWatchGoods="false"
            :is-show-init-cart-count="true" :state="tempGoodsInfo" @refresh="handleRefresh" />
        <!-- 积分商品规格 -->
        <IntegralModal v-model:show="showIntegralModal" v-model:sku-id="curSku" :state='tempGoodsInfo'
            @refresh="handleRefresh">
        </IntegralModal>
        <!-- 图片视频预览 -->
        <MediaPreview v-model:show="showPreview" :previewList="previewList" v-model:type="curSwiperStatus.type"
            :videoPlayStatus="videoPlayStatus" v-model:currentIndex="curSwiperStatus.currentIndex"
            @closePreview="closePreview" />
    </JLoadingWrapper>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, type StyleValue } from "vue"
import { isNullOrUnDef, isObject, isString } from "@/utils/isUtils";
import JLoadingWrapper from "@/components/JLoadingWrapper/index.vue";
import GoodsSkuModal from "../../components/GoodsSkuModal/index.vue"
import IntegralModal from "../../components/IntegralModal/index.vue"
import GoodsTitle from "../../components/GoodsTitle.vue"
import GoodsVideo from "./components/GoodsVideo.vue";
import MediaPreview from "./components/MediaPreview/index.vue";
import PriceContent from "../../components/PriceContent.vue"
import IntegralContent from "@/pages/Category/components/IntegralContent.vue"
import BannerContainer from "@/subPackages/GoodsDetail/components/BannerContainer/index.vue";
import ExpressTipModal from "@/subPackages/GoodsDetail/components/ExpressTipModal.vue";
import MedicinalExplian from "@/subPackages/GoodsDetail/components/MedicinalExplian.vue";
import { useSkuBuy } from "../../hooks/useSkuBuy";
import TagBtn from "../../components/TagBtn/index.vue";
import "@/static/css/quill.bubble.css"
import "@/static/css/quill.core.css"
import "@/static/css/quill.snow.css"
import { StorePageEnum, GoodsType, GoodsExistIntegralEnum,MediaTypeEnum } from "@/enum/goodsTypeEnum";
import { useGoodsInfo, useCureInfo, useCart, usePreview } from "./hooks"
import type { PageNums } from "../../types";
const props = withDefaults(defineProps<{
    pageParams: any,
    curPage: number,
    loading: boolean,
}>(), {
    pageParams: null,
    loading: false,
    curPage: 1
})
const emits = defineEmits<{
    'update:loading': [boolean],
    'pushRouteStock': [PageNums],
    'changeParams': [PageNums, any],
    'update:curPage': [any],
}>()
const { tempGoodsInfo, goodLoading, initSaled, showSku, skuInfo, detailId, showIntegralModal, existIntegral,
    productInsertsDTO, productImgDTOList, isInitSku, curType, customStyleTag, getDetail, firstImg } = useGoodsInfo()
const { isLoading, handleSave, curSku, curGoodsInfo, discountPrice, isExistActivePrice, skuList, setMinSkuData, setSkuInfo } = useCart({ goodsInfo: tempGoodsInfo, existIntegral, isWatchGoods: false })
const { tagList, expressTagList, showExpressTip } = useCureInfo(tempGoodsInfo, curGoodsInfo)
const { handleIntegralSaveOnly, handleSaveOnly } = useSkuBuy(skuInfo)
const { showPreview, handleSwiperChange, handlePreview, playVideo, goodsVideoRef, swiperRef, previewList, curSwiperStatus, videoPlayStatus, closePreview } = usePreview(productImgDTOList)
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
    return existIntegral.value == GoodsExistIntegralEnum.Exist ? '立即兑换' : '立即购买'
})
const handleRefresh = (info: any) => {
    emits('changeParams', StorePageEnum.CONFIRMORDER, info)
    emits('pushRouteStock', StorePageEnum.GOODSDETAIL)
    emits('update:curPage', StorePageEnum.CONFIRMORDER)
}
//单规格立即下单
const handleClick = () => {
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
    })
}, {
    immediate: true
})
</script>

<style scoped lang="less">
@import "@/styles/default.less";

:deep .header-title-container {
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
            height: 340px;

            .swiper-item {
                width: 100%;
                height: 100%;

                img {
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
                background-image: url('@/assets/storeImage/product/activity.png');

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
                            padding: 3px 20rpx;
                            background-size: 100% 100%;
                            background-repeat: no-repeat;
                            background-image: url('@/assets/storeImage/product/rectangle.png');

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
                        max-width: 200px;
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

                // .banner-sku {
                //     margin: 20rpx 0;
                //     display: flex;
                //     align-items: center;

                //     .sku-title {
                //         font-size: 24rpx;
                //         color: #666666;
                //     }

                //     .line {
                //         margin: 0 20rpx;
                //         width: 2.5px;
                //         height: 15px;
                //         background-color: #EEEEEE;
                //     }

                //     .sku-list {
                //         flex: 1;
                //         // width: calc(100% - 20px - 45px);
                //         overflow: auto;
                //         display: flex;
                //         align-items: center;

                //         .sku-item {
                //             margin-right: 20rpx;
                //         }
                //     }

                //     .sku-right {
                //         padding-left: 20rpx;
                //     }
                // }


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

                    img {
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
        border-top: 2px solid #FFEDE5;

        .btn {
            width: 100%;
            background: @warning-color-gradient;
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
