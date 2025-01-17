<template>
	<view class="category-box" :style="customBoxStyle">
		<view class="header-search-box" :style="customStyle">
			<view class="search-box" :style="{ height: `${rectInfo.rectbtnHeight}px` }">
				<view class="back" v-if="isHiddenTabbar" @click="jumpSwitchUrl(backPath)">
					<van-icon name="arrow-left" />
				</view>
				<view class="search-input"
					@click="jumpToUrl('Search', { isIntegral: existIntegral, placeOrder: modal.placeOrder })">
					<image class="customer-icon" :src="searchIcon" mode="aspectFill"></image>
					<view class="input-warp">商品名称</view>
				</view>
			</view>
		</view>
		<view class="header-tabs-box" v-if="distributionStore.isDistributionScene" >
			<van-tabs
				color="#4DA4FF"
				title-active-color="#4DA4FF"
				title-inactive-color="#666666"
				line-height="4rpx"
				:active="tabsActive"
				sticky
				@change="tabsChange"
				animated
				use-before-change
				@beforeChange="onBeforeChange"
				swipeable
			>
				<van-tab
					:name="GoodsType.COMMON_GOODS"
					title="商品"
				>
				</van-tab>
				<van-tab
					:name="GoodsType.OTC_DRUG"
					title="药品"
				>
				</van-tab>
			</van-tabs>
		</view>
		<view class="content-box" :style="customBoxContentStyle">
			<view class="sidebar">
				<SideBar :value="tempCateInfo.patentId" @update:value="handleParentClick" :list="cateList">
				</SideBar>
			</view>
			<view class="content-detail">
				<scroll-view class="card-list" scroll-y @scrolltolower="loadGoodsData">
					<Collapse :title="tempCateInfo.parentName" :cate-id="tempCateInfo.childId"
						@update:cate-id="handleChildClick" :list="curChildrenCate"></Collapse>
					<view class="card-item" v-for="item in goodsList" @click="jumpDetail(item)" :key="item.id">
						<Card :cardInfo='item' :exist-integral="existIntegral" @chooseSku='chooseSku'
							@updateCart="updateCart" @delCart="delCart">
						</Card>
					</view>
					<!-- <LoadLoading :show='goodsLoading' /> -->
					<van-empty description="暂无商品" :image="goodsEmpty" v-if="!goodsLoading && !goodsList.length" />
				</scroll-view>
			</view>
		</view>
		<GoodsSkuModal v-model:show="show" :place-order="modal.placeOrder" :is-auto-computed-price="false"
			:is-show-init-cart-count="true" @add-cart="addCart" :state="skuState" :type="modalBtnType"
			:safeBottom='true' />
		<IntegralModal v-model:show="showIntegralModal" :place-order="modal.placeOrder" :state="skuState"
			:safeBottom='true' />
	</view>
	<Tabbar />
</template>

<script lang="ts" setup>
import { onShow, onLoad, onHide } from "@dcloudio/uni-app";
import { ref, watch, computed, type StyleValue } from "vue"
import { useGoodData, useCartOpt, useCateData } from "./hooks"
import useCommon, { type JumpType , JumpSwitchType } from "@/hooks/useCommon";
import SideBar from "./components/SideBar.vue";
import Card from "./components/Card/index.vue";
import LoadLoading from "@/components/LoadLoading/index.vue"
import GoodsSkuModal from "./goodsDetail/components/GoodsSkuModal/index.vue"
import IntegralModal from "./goodsDetail/components/IntegralModal/index.vue"
import Collapse from "./components/Collapse.vue";
import goodsEmpty from "@/static/images/category/empty.png";
import searchIcon from "@/static/images/home/search.png";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
import Tabbar from "@/components/Tabbar/index.vue"
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import { routesMap } from "@/routes/maps";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { GoodsExistIntegralEnum, GoodsType } from "@/enum/goodsTypeEnum";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"

const distributionStore = useDistributionStoreWithoutSetup();
type BtnType = "cart" | "shop";
const { token } = storeToRefs(userInfoStore())
const { navigationConfigList } = useSystemStoreWithoutSetup();
const { setSelectedTabKey, setTabbarDisplay, isHiddenTabbar, navigationListRef } = useTabbar()
const initParams: any = {
	type: null,
	cateId: null,
	placeOrder: null,
}
const modal = ref<{
	type: GoodsNamesType,
	cateId: string,
	placeOrder: any,
}>({ ...initParams })
const existIntegral = ref<GoodsExistIntegralType>(0)
const { jumpToUrl, customStyle, handleBack, rectInfo ,jumpSwitchUrl } = useCommon()
const { goodsList, loadGoodsData, goodsLoading, reloadGoodsData } = useGoodData({
	isUseToken: true,
	modal,
	existIntegral,
	isShowLoading: true,
})
const { cateList, getCateList, curChildrenCate, handleChildClick, handleParentClick, tempCateInfo, initCateInfo } = useCateData({
	isAll: true,
	modal,
	callback: reloadGoodsData,
	isShowLoading: true
})
const { addCart, updateCart, delCart } = useCartOpt(goodsList)
const backPath = ref<JumpSwitchType>(null)
//积分
const showIntegralModal = ref<boolean>(false)
const show = ref<boolean>(false)
const skuState = ref<any>({})
const modalBtnType = ref<BtnType>('shop')
const isInit = ref<boolean>(true)
const customBoxStyle = computed<StyleValue>(() => {
	return {
		height: `calc(100vh - ${!isHiddenTabbar.value ? '(100rpx + env(safe-area-inset-bottom))' : 'env(safe-area-inset-bottom)'})`
	}
})
const customBoxContentStyle = computed<StyleValue>(() => {
	const headerH = rectInfo.value.rectbtnHeight+rectInfo.value.mBSize+rectInfo.value.mTSize
	return {
		height: `calc(100vh - ${headerH}px - ${!isHiddenTabbar.value ? '(100rpx + env(safe-area-inset-bottom))' : 'env(safe-area-inset-bottom)'} - ${distributionStore.isDistributionScene ? '80rpx' : '0rpx'})`
	}
})
//购买
const chooseSku = (id: string) => {
	//获取当前商品
	const info = goodsList.value.find(item => (item.id || item.productId) === id) || {}
	skuState.value = JSON.parse(JSON.stringify(info))
	if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
		showIntegralModal.value = true
		return
	}
	modalBtnType.value = 'shop'
	show.value = true
}
const jumpDetail = (info: any) => {
	const props = {
		id: info.id || info.productId,
		placeOrder: modal.value.placeOrder,
		isIntegral: existIntegral.value
	}
	jumpToUrl('GoodsDetail', props)
}
watch(() => token.value, () => {
	reloadGoodsData()
})
onLoad(({ id, parentId, placeOrder, type, isIntegral, backUrl }) => {
	tempCateInfo.patentId = parentId
	tempCateInfo.childId = id
	modal.value.placeOrder = placeOrder
	existIntegral.value = isIntegral || 0
	backPath.value = backUrl
	if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
		modal.value.type = 4
	}else if (distributionStore.isDistributionScene) {
		modal.value.type = 3
	} else {
		modal.value.type = type
	}
	initCateInfo()
})
onShow(() => {
	if (isInit.value) {
		isInit.value = false
		return
	}
	reloadGoodsData()
})
onShow(() => {
	if(isHiddenTabbar.value){
		return
	}
	setSelectedTabKey(routesMap[RouteName.Cate].path)
	console.log(navigationConfigList,'navigationConfigList');
	
	const isTabbar = navigationConfigList.some((item: any) => item.pagePath == routesMap[RouteName.Cate].path)
	console.log("🚀 ~ onShow ~ isTabbar:", isTabbar)
	
	setTabbarDisplay(isTabbar);
})
onHide(() => {
	setTabbarDisplay(true);
});

const tabsActive = ref<GoodsType>(GoodsType.COMMON_GOODS);
const tabsChange = (e)=>{
	console.log("🚀 ~ tabsChange ~ tabsChange:")
	modal.value.type = e.detail.name
	initCateInfo()
}
const onBeforeChange = (event)=>{
	console.log("🚀 ~ onBeforeChange ~ onBeforeChange:");
	const { callback, title, name } = event.detail;
	callback(true);
}
</script>

<style scoped lang="scss">
@import '@/static/css/common.scss';
@import '@/components/Tabbar/style.scss';

.category-box {
	box-sizing: border-box;

	.header-search-box {
		width: 100vw;
		box-sizing: border-box;

		.search-box {
			width: 100%;
			display: flex;
			align-items: center;

			.search-input {
				flex: 1;
				margin-left: 10rpx;
				height: 100%;
				border-radius: 45rpx;
				box-sizing: border-box;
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
		}
	}

	.recipeHint-box {
		padding: 20rpx 20rpx 10rpx;
		box-sizing: border-box;

		.recipeHint {
			border-radius: 20rpx;
			background: linear-gradient(90deg, #FF8902 0%, #FD4F01 100%);
			display: flex;
			justify-content: space-between;
			align-items: center;
			padding: 20rpx;

			.hintTitle {
				font-size: 28rpx;
				font-weight: bold;
				color: #FEE9B4;
			}

			.hintBtn {
				padding: 10rpx 20rpx;
				background-color: #fff;
				color: #FF5C00;
				border-radius: 30rpx;
				font-size: 24rpx;
			}
		}
	}

	.content-box {
		display: flex;

		.sidebar {
			height: 100%;
		}

		.content-detail {
			width: calc(100vw - 224rpx);
			flex: 1;
			background-color: #fff;
			box-sizing: border-box;
			padding: 24rpx 24rpx 0rpx 24rpx;
			display: flex;
			flex-direction: column;

			.detail-title {
				margin-bottom: 20rpx;
				color: #666666;
				text-overflow: ellipsis;
				overflow: hidden;
				white-space: nowrap;
			}

			.card-list {
				overflow: auto;
				flex: 1;
			}
		}
	}
}

:deep .van-search {
	padding: 0 !important;
}

:deep(.card-box .van-image__img) {
	border-radius: 8rpx;
}
</style>