<template>
	<view class="goods-box">
		<!-- <view class="header-bar"
			:style="{ 'padding-top': `${rectInfo.mTSize}px`, 'height': `${rectInfo.rectbtnHeight}px` }">
			<NavBar title='商品详情' @backEv="handleBack('Home')"></NavBar>
		</view> -->
		<!-- <SuspendGloblue :times="15" v-if="existIntegral == GoodsExistIntegralEnum.NotExist"></SuspendGloblue> -->
		<view class="goods-content">
			<swiper class="content-swiper" indicator-color='#fff' :current="curSwiperStatus.currentIndex"
				@change="handleSwiperChange" :indicator-dots="true" indicator-active-color='var(--primary-color)'
				:autoplay="false" :interval="3000">
				<swiper-item v-for="(item, index) in productImgDTOList" :key="item.id">
					<view class="swiper-item">
						<image :src="item.path" @click="handlePreview(index, item.type)" mode="aspectFit"
							v-if="item.type == MediaTypeEnum.Image"></image>
						<GoodsVideo ref='goodsVideoRef' :autoplay="true" :src="item.path" v-if="item.type == MediaTypeEnum.Video"
							@click-mask="handlePreview(index, item.type)" :poster="firstImg"></GoodsVideo>
					</view>
				</swiper-item>
			</swiper>
			<view class="content-container">
				<view class="activity-warp" :style="{ 'background-image': `url(${activityBg})` }"
					v-if="isExistActivePrice">
					<view class="header-warp">
						<view class="warp-price">
							<view class="price-content">
								<view class="content-info">
									<view class="info-label">
										<text>活动价</text>
										<!-- <text>￥</text> -->
									</view>
									<!-- <view class="info-price">
										<text>{{ ((curGoodsInfo.activityPrice || 0) / 100).toFixed(2) }}</text>
									</view> -->
									<PriceContent :price="curGoodsInfo.activityPrice || 0"
										custom-style="color: #fff;font-weight:500;" :price-pre-font-size="32"
										:price-font-size="52" />
								</view>
								<view class="content-rectangle" :style="{ 'background-image': `url(${rectangleBg})` }">
									<!-- <image mode="heightFix" src="../../../static/images/category/rectangle.png"></image> -->
									<view class="rectangle-price">
										<text>可省</text>
										<text>￥</text>
										<text>{{ discountPrice }}</text>
									</view>
								</view>
							</view>
							<view class="price-content">
								<view class="content-info">
									<view class="info-label">
										<text>日常价</text>
										<!-- <text>￥</text> -->
									</view>
									<PriceContent :price="curGoodsInfo.price || 0" :marketPrice="curType == GoodsType.COMMON_GOODS ? curGoodsInfo.marketPrice : 0"
										custom-style="color: #fff;font-weight:500;" :price-pre-font-size="20"
										:price-font-size="32" />
									<!-- <view class="info-price" style="font-size: 32rpx;">
										<text>{{ ((curGoodsInfo.price || 0) / 100).toFixed(2) }}</text>
									</view> -->
								</view>
							</view>
						</view>
						<!-- <image class="activity-img" mode="aspectFix" src="../../../static/images/category/activity.png">
						</image> -->
						<view class="warp-sold" v-if="_systemStore.isProductSalesDisplay">{{ initSaled }}</view>
					</view>
					<view class="content-banner footer-warp">
						<!-- <view class="banner-header" v-if="curType == GoodsType.THERAPY">
							<view class="price-tag" style="background-color:#4BE092">{{
								isNumber(curGoodsInfo.dailyCost) ? (curGoodsInfo.dailyCost / 100).toFixed(2)
									:
									0 }}元/日</view>
							<view class="price-tag" style="background-color:#ff6864">用药周期{{
								curGoodsInfo.cycle || 0
							}}天
							</view>
						</view> -->
						<view class="banner-desc" style="margin-bottom: 16rpx;">
							<GoodsTitle :customStyle="{ 'fontSize': '28rpx' }" :state="tempGoodsInfo" />
						</view>
						<view class="tag-list" v-if="curType == GoodsType.THERAPY">
							<TagBtn :active="true" :custom-style="customStyleTag" v-for="item in tagList"
								:key="item.id">
								{{ item.name || item.specName }}
							</TagBtn>
						</view>
						<view class="tag-list" v-if="existIntegral == GoodsExistIntegralEnum.NotExist">
							<template v-for="(item, index) in expressTagList" :key="item.id">
								<view @click="showExpressTip = true" v-if="item.isShow">
									<TagBtn :active="true" :custom-style="customTagStyle">
										{{ item.name }}
									</TagBtn>
								</view>
							</template>
							<TagBtn :active="true" type="danger" v-if="!isNullOrUnDef(curGoodsInfo.points)"
								:custom-style="customTagStyle">
								可获得{{ curGoodsInfo.points }}积分
							</TagBtn>
						</view>
						<view class="banner-durp" style="margin-bottom: 0;"
							v-if="curType == GoodsType.OTC_DRUG && tempGoodsInfo.isPres == 1">
							<view class="price-tag" style="background-color:#4BE092">处方药</view>
							<text>处方药须凭处方在药师指导下购买和使用</text>
						</view>
					</view>
				</view>
				<view class="content-banner" v-else>
					<view class="banner-header">
						<view class="banner-price">
							<IntegralContent :sku-info="curGoodsInfo"
								v-if="existIntegral == GoodsExistIntegralEnum.Exist">
							</IntegralContent>
							<PriceContent :sku-info="curGoodsInfo" :marketPrice="curType == GoodsType.COMMON_GOODS ? curGoodsInfo.marketPrice : 0"  v-else-if="!isExistActivePrice"
								:price-pre-font-size="32" :price-font-size="52" />
						</view>
						<view class="sold" v-if="!isExistActivePrice && _systemStore.isProductSalesDisplay">
							{{ initSaled }}
						</view>
					</view>
					<view class="tag-list" v-if="curType == GoodsType.THERAPY">
						<TagBtn :active="true" :custom-style="customTagStyle" v-for="item in tagList" :key="item.id">
							{{ item.name || item.specName }}
						</TagBtn>
					</view>
					<view class="banner-desc">
						<GoodsTitle :customStyle="{ 'fontSize': '28rpx' }" :state="tempGoodsInfo" />
					</view>
					<view class="banner-durp" v-if="curType == GoodsType.OTC_DRUG && tempGoodsInfo.isPres == 1">
						<view class="price-tag" style="background-color:#4BE092">处方药</view>
						<text>处方药须凭处方在药师指导下购买和使用</text>
					</view>
					<view class="banner-durp" v-if="curType == GoodsType.THERAPY">
						<view class="price-tag" style="background-color:#4BE092">{{
							isNumber(curGoodsInfo.dailyCost) ? (curGoodsInfo.dailyCost / 100).toFixed(2)
								:
								0 }}元/日</view>
						<view class="price-tag" style="background-color:#ff6864">用药周期{{
							curGoodsInfo.cycle || 0
						}}天
						</view>
					</view>
					<view class="tag-list" v-if="existIntegral == GoodsExistIntegralEnum.NotExist">
						<template v-for="(item, index) in expressTagList" :key="item.id">
							<view @click="showExpressTip = true" v-if="item.isShow">
								<TagBtn :active="true" :custom-style="customTagStyle">
									{{ item.name }}
								</TagBtn>
							</view>
						</template>
						<TagBtn :active="true" type="danger" v-if="!isNullOrUnDef(curGoodsInfo.points)"
							:custom-style="customTagStyle">
							可获得{{ curGoodsInfo.points }}积分
						</TagBtn>
					</view>
				</view>
				<view class="content-warp">
					<BannerContainer custom-style="margin-bottom:20rpx;" :is-show-title="false"
						v-if="existIntegral == GoodsExistIntegralEnum.Exist || curType == GoodsType.COMMON_GOODS">
						<view class="banner-sku" @click="handleShowModal('sku')">
							<!-- <view class="sku-list">
								<view class="sku-item" v-for="item in skuList" :key="item.id" @click='changeSku(item)'>
									<TagBtn :active='item.id == curSku' :custom-style="customStyleTag">
										{{ item.name || item.specName }}
									</TagBtn>
								</view>
							</view> -->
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
					<!-- 店铺信息展示 -->
					<BannerContainer custom-style="margin-bottom:20rpx;" :is-show-title="false"  v-if="hasStoreInfo">
						<view class="store-info-container" @click="handleGoToStore">
							<view class="store-info-left">
								<image class="store-avatar" :src="storeInfo.storeAvatar" mode="aspectFill" v-if="storeInfo.storeAvatar"></image>
								<view class="store-info-content">
									<view class="store-name">{{ storeInfo.storeName }}</view>
									<view class="store-product-count">{{ storeInfo.storeProductCount }}件商品</view>
								</view>
							</view>
							<view class="store-info-right">
								<view class="store-btn">
									进店看看
								</view>
							</view>
						</view>
					</BannerContainer>
					<template v-if="curType == GoodsType.THERAPY">
						<BannerContainer custom-style="margin-bottom:20rpx;" :is-show-title="false">
							<!-- <ProductList :remark="productRemark" :list="tempGoodsInfo.therapyDrugItemDTOSList || []">
							</ProductList> -->
							<TherapyDrug :state="tempGoodsInfo.therapyDrugDetailDTO || {}"
								:product-list="tempGoodsInfo.therapyDrugItemDTOSList || []" :remark="productRemark">
							</TherapyDrug>
						</BannerContainer>
					</template>
					<template v-else>
						<!-- <BannerContainer v-if="curType == GoodsType.OTC_DRUG && tempGoodsInfo.isPres == 0"
							custom-style="margin-bottom:20rpx;" :is-show-line="false" title="药品说明书">
							<MedicinalExplian :state="productInsertsDTO"></MedicinalExplian>
						</BannerContainer> -->
					</template>
					<BannerContainer title="详情"
						:is-show-header-border="curType == GoodsType.OTC_DRUG && tempGoodsInfo.isPres == 0">
						<template #icon>
							<image :src="detailLogo" mode="aspectFit" style="width: 48rpx; height: 48rpx"></image>
						</template>
						<!-- 药品说明书 -->
						<view class="midicinal-container"
							v-if="curType == GoodsType.OTC_DRUG && tempGoodsInfo.isPres == 0">
							<MedicinalExplian :state="productInsertsDTO"></MedicinalExplian>
						</view>
						<view class="info-rich" v-if="tempGoodsInfo.desc">
							<mp-html :content="tempGoodsInfo.desc" class="ql-editor" />
						</view>
					</BannerContainer>
				</view>
			</view>
		</view>
		<view class="footer-box" style="display: block;" v-if="existIntegral == GoodsExistIntegralEnum.Exist">
			<!-- 可兑换时间 -->
			<view class="start-time" v-if="isShowExchangeTime" >  {{ tempGoodsInfo.activityTimeDTO.startTime }} - {{ tempGoodsInfo.activityTimeDTO.endTime }} 可兑</view>
			<van-button type="warning" round @click="handleShowModal('integral', 'shop')" custom-style='width:100%;'
				:disabled="false">立即兑换</van-button>
		</view>
		<template v-else>
			<view class="footer-box" v-if="storeQuality == StoreQualityEnum.public || isBindGroup">
				<view class="footer-left">
					<view class="share">
						<image :src="consult" mode="aspectFill"></image>
						<view class="share-text">咨询</view>
						<button open-type="contact" @contact="contactUs"></button>
					</view>
					<view class="share">
						<image :src="share" mode="aspectFill"></image>
						<view class="share-text">分享</view>
						<button open-type="share"></button>
					</view>
					<!-- 产品要求暂时隐藏，后面迭代优化购物车逻辑 -->
					<!-- <view class="cart" @click="handleShowModal('cart')"
						v-if="(curType == GoodsType.OTC_DRUG || curType == GoodsType.COMMON_GOODS) && tempGoodsInfo.isVirtual != 1">
						<view class="cart-tag" v-if="tempCartNum">{{ tempCartNum }}</view>
						<image class="cart-image" src="../../../static/images/common/cart.png" mode="aspectFill">
						</image>
						<view class="cart-text">购物车</view>
					</view> -->
				</view>
				<view class="footer-right">
					<view class="btn-store" v-if="curType == GoodsType.OTC_DRUG || curType == GoodsType.COMMON_GOODS">
						<view class="store-btn" v-if="tempGoodsInfo.isVirtual != 1">
							<van-button type="primary" custom-style='color:#fff;background:#FFCD02;width:100%;' round
								@click="handleShowModal('jionCart', 'cart')" :disabled="false">加入购物车</van-button>
						</view>
						<view class="store-btn">
							<van-button type="danger" custom-style='width:100%;' round
								@click="handleShowModal('jionCart', 'shop')" :disabled="false">{{
									btnMap[`${tempGoodsInfo.isPres == 1 ? 'drug' : 'save'}`]
								}}</van-button>
						</view>
					</view>
					<view class="btn-cure" v-if="curType == GoodsType.THERAPY">
						<van-button type="warning" round @click="handleSave('shop')" custom-style='width:100%;'
							:disabled="false">提交需求</van-button>
					</view>
				</view>
			</view>
			<view class="footer-box" style="display: block;" v-else>
				<van-button type="primary" open-type="share" round custom-style='width:100%;'>分享给好友</van-button>
			</view>
		</template>
	</view>
	<!-- 物流 -->
	<ExpressTipModal v-model:show="showExpressTip" />
	<!-- 商品规格 -->
	<GoodsSkuModal v-model:show="showSku" v-model:sku-id="curSku" :place-order="placeOrder" @refresh='handleRefresh'
		:is-show-init-cart-count="true" :modalType='modalType' :type="_btnType" :state='tempGoodsInfo' />
	<!-- 购物车 -->
	<CartModal v-model:show="showCartModal" :placeOrder='placeOrder' @refresh='handleRefresh'></CartModal>
	<!-- 积分商品规格 -->
	<IntegralModal v-model:show="showIntegralModal" v-model:sku-id="curSku" :state='tempGoodsInfo'></IntegralModal>
	<!-- 图片视频预览 -->
	<MediaPreview v-model:show="showPreview" :previewList="previewList" v-model:type="curSwiperStatus.type"
		:videoPlayStatus="videoPlayStatus" v-model:currentIndex="curSwiperStatus.currentIndex"
		@closePreview="closePreview" />
</template>

<script setup lang="ts">
import { onLoad, onShareAppMessage, onUnload } from "@dcloudio/uni-app";
import { ref, computed, reactive, watch,nextTick, type StyleValue } from "vue"
import { isNullOrUnDef ,isDef , isEmpty  } from "@/utils/isUtils";
import type { GoodsDetailModalType } from "./types";
// import SuspendGloblue from "./components/SuspendGloblue.vue";
import MediaPreview from "@/components/MediaPreview/index.vue";
import activityBg from "@/static/images/category/activity.png";
import consult from "@/static/images/common/consult.png";
import share from "@/static/images/common/share.png";
import rectangleBg from "@/static/images/category/rectangle.png";
import GoodsSkuModal from "@/subPackages/GoodsDetail/components/GoodsSkuModal/index.vue"
import CartModal from "./components/CartModal/index.vue"
import GoodsTitle from "@/components/GoodsTitle.vue"
import IntegralModal from "@/subPackages/GoodsDetail/components/IntegralModal/index.vue";
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import IntegralContent from "@/pages/Category/components/IntegralContent.vue"
import BannerContainer from "@/components/BannerContainer/index.vue";
import ExpressTipModal from "./components/ExpressTipModal.vue";
import TherapyDrug from "./components/TherapyDrug.vue";
import MedicinalExplian from "./components/MedicinalExplian.vue";
import GoodsVideo from "./components/GoodsVideo.vue";
import detailLogo from "@/static/images/home/detailLogo.png";
import TagBtn from "@/components/TagBtn/index.vue";
import { userInfoStore } from "@/stores/modules/user";
import { systemStore , useSystemStoreWithoutSetup } from "@/stores/modules/system";
import type { BtnType } from "@/subPackages/GoodsDetail/components/GoodsSkuModal/hooks/useCart";
import useCart from "@/subPackages/GoodsDetail/components/GoodsSkuModal/hooks/useCart";
import { GoodsType, GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { MediaTypeEnum } from "@/enum/mediaTypeEnum";
import { StoreQualityEnum } from "@/enum/storeNamesEnum";
import { isNumber } from "@/utils/isUtils";
import { useGoodsInfo, useCartInfo, useCureInfo, usePreview } from "./hooks"
import { useCommon } from "@/hooks";
import "@/static/css/quill.bubble.css"
import "@/static/css/quill.core.css"
import "@/static/css/quill.snow.css"
import { storeToRefs } from "pinia";
import {querySharingInfo} from "@/services/api/product";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { S } from "vue-router/dist/router-CWoNjPRp.mjs";

interface Options { id: string, type: string, isIntegral: GoodsExistIntegralType, skuId: string, placeOrder: string ,sharingInfo: string}
const { jumpToUrl, rectInfo, handleBack, contactUs } = useCommon()
const { token, isBindGroup } = storeToRefs(userInfoStore());
const { getIsShowPrice } = storeToRefs(systemStore());
const { storeQuality } = systemStore();
const _systemStore = useSystemStoreWithoutSetup();
const { tempGoodsInfo, initSaled, showSku, detailId, productInsertsDTO, existIntegral, productImgDTOList, isInitSku, placeOrder, customStyleTag, getDetail,
	modalType, productRemark, _btnType, curType, showIntegralModal,firstImg,setSharingInfo, storeInfo, hasStoreInfo } = useGoodsInfo()
const { getCartCount, tempCartNum, showCartModal, btnMap } = useCartInfo()
const { handleSave, curSku, curGoodsInfo, skuList, discountPrice, isExistActivePrice, setMinSkuData } = useCart({ goodsInfo: tempGoodsInfo, isWatchGoods: false, placeOrder, existIntegral })
const { tagList, expressTagList, showExpressTip, customTagStyle } = useCureInfo(tempGoodsInfo, curGoodsInfo)
const { showPreview, handleSwiperChange,handlePreview,playVideo,goodsVideoRef, previewList, curSwiperStatus, videoPlayStatus,closePreview } = usePreview(productImgDTOList)
const sharingInfo = ref('')

const handleShowModal = (type: GoodsDetailModalType, _modalType?: BtnType) => {
	if (!token.value) {
		jumpToUrl('Login')
		return
	}
	// 检查会员购买权限
    if (!getIsShowPrice.value) {
      uni.showToast({
        title: "仅支持会员购买!",
        icon: "none",
      });
      return;
    }
	switch (type) {
		//购物车
		case 'cart':
			showCartModal.value = true
			break;
		//加入购物车
		case 'jionCart':
			modalType.value = _modalType
			showSku.value = true
			_btnType.value = 'cart'
			break;
		//选规格
		case 'sku':
			if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
				showIntegralModal.value = true
				return
			}
			showSku.value = true
			_btnType.value = 'shop'
			break;
		//积分兑换
		case 'integral':
			if (isShowExchangeTime.value) {
				uni.showToast({
					title: `请在兑换时间段内兑换`,
        			icon: "none",
				})
				return
			}
			showIntegralModal.value = true
			break;
		default:
			break;
	}
}
const handleRefresh = () => {
	if (token.value) {
		getCartCount()
	}
}
// 跳转到店铺页面
const handleGoToStore = () => {
	if (!storeInfo.value || !storeInfo.value.supplierId) {
		return
	}
	// 跳转到店铺详情页面
	const supplierId = storeInfo.value.supplierId;
	if (supplierId) {
		navigateTo({
			url: RouteName.StoreDetail,
			props: {
				supplierId: supplierId,
			}
		})
	} else {
		uni.showToast({
			title: "店铺信息不完整",
			icon: "none"
		})
	}
}
//分享
onShareAppMessage((res) => {
  let pages = getCurrentPages();
  let currentPage = pages[pages.length - 1];
	const title = tempGoodsInfo.value.type == GoodsType.OTC_DRUG ? `[${tempGoodsInfo.value.frontName}]${tempGoodsInfo.value.name}${curGoodsInfo.value.name}` : tempGoodsInfo.value.frontName
  return {
		title,
		desc: '',
		imageUrl: tempGoodsInfo.value.path,
    path: `/${currentPage.route}?sharingInfo=${sharingInfo.value}&id=${detailId.value}&isIntegral=${existIntegral.value}`,
	}
})
watch(() => token.value, () => {
	getCartCount()
})

const isShowExchangeTime = ref(false);
const timer = ref(null)

/** 是否显示可兑换时间 */
const isShowExchangeTimeCom = () => {
	const startTime = tempGoodsInfo.value.activityTimeDTO?.startTime;
	timer.value = setInterval(() => {
		isShowExchangeTime.value = tempGoodsInfo.value.pointExchangeDateMode == 1 &&
			startTime &&
			new Date(startTime).getTime() > new Date().getTime();
	}, 1000);
}

onUnload(()=>{
	clearInterval(timer.value)
})



onLoad((options: Options) => {
	detailId.value = options.id
	placeOrder.value = options.placeOrder
	existIntegral.value = options.isIntegral || 0
	if (options.skuId) {
		isInitSku.value = false
		curSku.value = options.skuId
	}
	getDetail(async () => {
	isShowExchangeTimeCom()
    if (!isInitSku.value) {
      return
    }
    setSharingInfo(options.sharingInfo || '')
	if (isDef(options.sharingInfo) && !isEmpty(options.sharingInfo) ) {
		_systemStore.setSharingInfoKey(options.sharingInfo);
    }
    curSku.value = ''
    setMinSkuData()
    if (token.value) {
      try {
        sharingInfo.value = await querySharingInfo();
      } catch (e) {
        console.log(e)
      }
    }
  })
	if (token.value && existIntegral.value == GoodsExistIntegralEnum.NotExist) {
		getCartCount()
	}
})
</script>

<style scoped lang="scss">
:deep(.wx-swiper-dots .wx-swiper-dot) {
	width: 40rpx;
	height: 10rpx;
	border-radius: 4rpx;
}

:deep(.wx-swiper-dots) {
	padding-bottom: 42rpx;
}


:deep(.header-title-container) {
	margin: 4rpx 0 20rpx 0 !important;
}

.shelve {
	filter: opacity(50%);
}

.goods-box {
	background-color: #f8f8f8;
	width: 100vw;
	padding-bottom: calc(72rpx*2 + constant(safe-area-inset-bottom));
	padding-bottom: calc(72rpx*2 + env(safe-area-inset-bottom));

	.header-bar {
		z-index: 1;
		position: fixed;
		left: 0;
		top: 0;
		width: 100vw;
	}

	.goods-content {
		.content-swiper {
			height: 750rpx;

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
			margin-top: -24rpx;
			position: relative;

			.content-banner {
				width: 100%;
				padding: 24rpx 24rpx 0 24rpx;
				background: linear-gradient(180deg, #FFFFFF 41%, rgba(255, 255, 255, 0) 100%);
				box-sizing: border-box;
				border-top-left-radius: 24rpx;
				border-top-right-radius: 24rpx;

				.price-tag {
					color: #fff;
					padding: 4rpx 10rpx;
					border-radius: 4rpx;
					font-size: 16rpx;
					margin-right: 8rpx;
				}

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
					margin-bottom: 20rpx
				}

				.banner-durp {
					display: flex;
					align-items: center;
					color: #666;
					font-size: 24rpx;
					margin-bottom: 20rpx;
				}

				.banner-sku {
					margin: 20rpx 0;
					display: flex;
					align-items: center;

					.sku-title {
						font-size: 24rpx;
						color: #666666;
					}

					.line {
						margin: 0 20rpx;
						width: 5rpx;
						height: 30rpx;
						background-color: #EEEEEE;
					}

					.sku-list {
						flex: 1;
						// width: calc(100% - 20rpx - 45rpx);
						overflow: auto;
						display: flex;
						align-items: center;

						.sku-item {
							margin-right: 20rpx;
						}
					}

					.sku-right {
						padding-left: 20rpx;
					}
				}

				.tag-list {
					display: flex;
					flex-wrap: wrap;
					gap: 8rpx;
					margin-bottom: 12rpx;
				}
			}

			.activity-warp {
				width: 100%;
				position: relative;
				// min-height: 176rpx;
				box-sizing: border-box;
				padding: 16rpx;
				color: #fff;
				font-size: 24rpx;
				border-radius: 24rpx;
				background-size: 100% 100%;

				.header-warp {
					display: flex;
					align-items: center;
					justify-content: space-between;

					.warp-price {
						z-index: 1;

						.price-content {
							display: flex;

							.content-info {
								display: flex;
								align-items: baseline;
								margin-right: 8rpx;

								.info-label {
									// padding-top: 28rpx;
									font-size: 24rpx;
								}

								.info-price {
									font-size: 52rpx;
								}
							}

							.content-rectangle {
								box-sizing: border-box;
								position: relative;
								display: flex;
								align-items: center;
								background-size: 100% 100%;
								// background-image: url(@/static/images/category/rectangle.png);

								image {
									width: 100%;
									// height: 100%;
									height: 48rpx;
								}

								.rectangle-price {
									// z-index: 1;
									// position: absolute;
									// left: 0;
									// top: 0;
									padding: 10rpx;
									width: 100%;
									height: 100%;
									display: flex;
									align-items: center;
									justify-content: center;
									font-size: 24rpx;
									// padding: 6rpx 16rpx;
									color: #FF4D00;
								}
							}
						}
					}

					.activity-img {
						width: 100%;
						height: 100%;
						position: absolute;
						left: 0;
						top: 0;
					}

					.warp-sold {
						color: #fff;
						font-size: 28rpx;
						z-index: 1;
						word-break: break-all;
						white-space: nowrap;
					}
				}

				.footer-warp {
					background: linear-gradient(180deg, #FFE6CB 0%, #FFFFFF 32%);
					box-shadow: inset 0rpx 2rpx 0rpx 0rpx #FFFFFF;
					border-radius: 24rpx;
					color: #333333;
					padding: 24rpx;
					margin-top: 16rpx;
				}
			}

			.content-warp {
				padding: 20rpx;

				.midicinal-container {
					margin: 24rpx 0;
				}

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
						font-size: 28rpx;
						overflow: hidden;

						.label {
							color: #666666;
							margin-right: 28rpx;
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

				.store-info-container {
					display: flex;
					align-items: center;
					justify-content: space-between;

					.store-info-left {
						flex: 1;
						display: flex;
						align-items: center;
						overflow: hidden;

						.store-avatar {
							width: 126rpx;
							height: 126rpx;
							border-radius: 24rpx;
							margin-right: 16rpx;
							flex-shrink: 0;
							background-color: #f5f5f5;
						}

						.store-info-content {
							flex: 1;
							overflow: hidden;
							display: flex;
							flex-direction: column;
							justify-content: center;

							.store-name {
								width: 296rpx;
								height: 40rpx;
								font-family: PingFang SC, PingFang SC;
								font-weight: bold;
								font-size: 32rpx;
								color: #333333;
								line-height: 40rpx;
								text-align: left;
								font-style: normal;
								text-transform: none;
								overflow: hidden;
								text-overflow: ellipsis;
								white-space: nowrap;
							}

							.store-product-count {
								width: 296rpx;
								height: 40rpx;
								font-family: PingFang SC, PingFang SC;
								font-weight: 400;
								font-size: 28rpx;
								color: #666666;
								line-height: 40rpx;
								text-align: left;
								font-style: normal;
								text-transform: none;
								margin-top: 16rpx;
							}
						}
					}

					.store-info-right {
						flex-shrink: 0;
						margin-left: 20rpx;
					}

					.store-btn {
						width: 160rpx;
						height: 68rpx;
						box-sizing: border-box;
						font-family: PingFang SC, PingFang SC;
						font-weight: bold;
						font-size: 28rpx;
						color: #FFFFFF;
						text-align: left;
						font-style: normal;
						text-transform: none;
						border-radius: 58rpx;
						background: #4DA4FF;
						display: flex;
						align-items: center;
						justify-content: center;
						
					}
				}


				.info-rich {
					.rich-tip {
						font-size: 24rpx;
					}

					.rich-content {
						width: 100%;
						margin-top: 20rpx;

						image {
							width: 100%;
						}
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
		border-top: 2rpx solid #FFEDE5;
		.start-time{
			width: 100%;
			height: 72rpx;
			background: rgba(0,0,0,0.8);
			position: absolute;
			top: -72rpx;
			right: 0rpx;
			backdrop-filter: blur(5px);
			line-height: 72rpx;
			color: #FFFFFF;
			text-align: center;
		}

		.footer-left {
			display: flex;

			.cart {
				.cart-image {
					width: 48rpx;
					height: 48rpx;
				}

				.cart-tag {
					box-sizing: border-box;
					border-radius: 50%;
					min-width: 30rpx;
					min-height: 30rpx;
					display: flex;
					align-items: center;
					justify-content: center;
					position: absolute;
					right: -6rpx;
					top: -6rpx;
					background-color: red;
					z-index: 1;
					color: #fff;
					font-size: 18rpx;
				}

				.cart-text {
					color: #191919;
					font-size: 20rpx;
				}
			}

			.share {
				position: relative;

				.share-text {
					color: #191919;
					font-size: 20rpx;
				}

				image {
					width: 48rpx;
					height: 48rpx;
				}

				button {
					width: 100%;
					height: 100%;
					position: absolute;
					left: 0;
					bottom: 0;
					z-index: 1;
					opacity: 0;
				}
			}

			.cart,
			.share {
				margin-right: 16rpx;
				display: flex;
				flex-direction: column;
				align-items: center;
				position: relative;
			}

		}

		.footer-right {
			display: flex;
			justify-content: flex-end;
			flex: 1;

			.btn-cure {
				width: 100%;
			}

			.btn-store {
				width: 100%;
				display: flex;
				gap: 16rpx;

				.store-btn {
					flex: 1;
				}
			}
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