<template>
	<view class="category-box">
		<view class="header-search-box" :style="customStyle">
			<view class="search-box" :style="{ height: `${rectInfo.rectbtnHeight}px` }">
				<view class="back" @click="handleBack">
					<van-icon name="arrow-left" />
				</view>
				<view class="search-input" @click="jumpToUrl('Search', { isIntegral: existIntegral,placeOrder:modal.placeOrder })">
					<image class="customer-icon" :src="searchIcon" mode="aspectFill"></image>
					<view class="input-warp">商品名称</view>
				</view>
			</view>
		</view>
		<view class="content-box">
			<view class="sidebar" :style="sideBarStyle">
				<SideBar :value="modal.cateId" :type="modal.type" @onChange="handleSideClick" :name="modal.cateName">
				</SideBar>
			</view>
			<view class="content-detail">
				<view class="detail-title">{{ modal.cateName }}</view>
				<scroll-view class="card-list" :style="goodsBarStyle" scroll-y @scrolltolower="loadGoodsData">
					<view class="card-item" v-for="item in goodsList" @click="jumpDetail(item)" :key="item.id">
						<Card :cardInfo='item' :exist-integral="existIntegral" @chooseSku='chooseSku'
							@updateCart="updateCart" @delCart="delCart">
						</Card>
					</view>
					<LoadLoading :show='goodsLoading' />
					<van-empty description="暂无商品" :image="goodsEmpty" v-if="!goodsLoading && !goodsList.length" />
				</scroll-view>
			</view>
		</view>
		<GoodsSkuModal v-model:show="show" :place-order="modal.placeOrder" :is-auto-computed-price="false"
			:is-show-init-cart-count="true" @add-cart="addCart" :state="skuState" :type="modalBtnType"
			:safeBottom='false' />
		<IntegralModal v-model:show="showIntegralModal" :place-order="modal.placeOrder" :is-auto-computed-price="false"
			:state="skuState" :safeBottom='false' />
	</view>
</template>

<script lang="ts" setup>
import { onShow, onLoad } from "@dcloudio/uni-app";
import { ref, watch, computed, onMounted } from "vue"
import { useGoodData, useRecipeHint, useCartOpt } from "./hooks"
import { useCommon } from "@/hooks";
import SideBar, { type SideInfo } from "./components/SideBar.vue";
import Card from "./components/Card/index.vue";
import LoadLoading from "@/components/LoadLoading/index.vue"
import GoodsSkuModal from "./goodsDetail/components/GoodsSkuModal/index.vue"
import IntegralModal from "./goodsDetail/components/IntegralModal/index.vue"
import goodsEmpty from "@/static/images/category/empty.png";
import searchIcon from "@/static/images/home/search.png";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
import { GoodsExistIntegralEnum, GoodsType } from "@/enum/goodsTypeEnum";
type BtnType = "cart" | "shop";
const { token } = storeToRefs(userInfoStore())
const initParams: any = {
	type: null,
	cateId: '',
	cateName: '全部',
	placeOrder: null,
	isIntegral: 0,
}
const modal = ref<{
	type: GoodsNamesType,
	cateId: string,
	cateName: string,
	placeOrder: any,
}>({ ...initParams })
const existIntegral = ref<GoodsExistIntegralType>(0)
const { jumpToUrl, customStyle, handleBack, rectInfo } = useCommon()
const { goodsBarStyle, sideBarStyle } = useRecipeHint()
const { goodsList, loadGoodsData, goodsLoading, reloadGoodsData } = useGoodData({
	isUseToken: true,
	modal,
	existIntegral,
})
const { addCart, updateCart, delCart } = useCartOpt(goodsList)
//积分
const showIntegralModal = ref<boolean>(false)
const show = ref<boolean>(false)
const skuState = ref<any>({})
const modalBtnType = ref<BtnType>('shop')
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

const handleSideClick = (info: SideInfo) => {
	if (goodsLoading.value) {
		uni.showToast({
			title: '数据正在加载中，请勿重复点击',
			mask: true,
			icon: 'none'
		})
		return
	}
	modal.value.cateId = info.id
	modal.value.cateName = info.name
	reloadGoodsData()
}
watch(() => token.value, () => {
	reloadGoodsData()
})
onLoad(({ id, name, placeOrder, type, isIntegral }) => {
	if (id) {
		modal.value.cateId = id
		modal.value.cateName = name
	}
	modal.value.placeOrder = placeOrder
	existIntegral.value = isIntegral || 0
	if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
		modal.value.type = 4
		return
	}
	modal.value.type = type
})
onShow(() => {
	reloadGoodsData()
})
</script>

<style scoped lang="scss">
.category-box {
	height: 100vh;
	display: flex;
	flex-direction: column;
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
		flex: 1;
		display: flex;

		.sidebar {}

		.content-detail {
			width: calc(100vw - 150rpx);
			flex: 1;
			background-color: #fff;
			box-sizing: border-box;
			padding: 10rpx;

			.detail-title {
				margin-bottom: 20rpx;
				color: #666666;
				text-overflow: ellipsis;
				overflow: hidden;
				white-space: nowrap;
			}

			.card-list {
				width: 100%;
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