<template>
	<view class="cart-box">
		<scroll-view :scroll-y="true"  class="cart-container" :refresher-enabled="true"
			@refresherrestore="handleRefreshStore" :refresher-triggered="isOpenRefresh" :refresher-threshold="100"
			@refresherrefresh="handleRefresh" @scrolltolower="handleLoad">
			<view class="cart-list" v-if="cartList.length">
				<van-swipe-cell :right-width="65" v-for="item in cartList" :key="item.id">
					<view class="cart-item">
						<view class="check-icon" @click="handleCheck(item)">
							<CheckBox :value="item.isCheck" :disabled='item.disabled' checked-color='var(--primary-color)'>
							</CheckBox>
						</view>
						<view class="cart-warp" @click="jumpToUrl('goodsDetail', { id: item.productId })">
							<view class="goods-img">
								<image :src="item.path" mode="aspectFill"
									:class="{ shelve: item.isPublish !== 1 || item.isSpecDeleted == 1 }"></image>
							</view>
							<view class="goods-info">
								<GoodsTitle :title='item.productName' tagName='处方药'
									:customStyle='{ color: item.isPublish != 1 || item.isSpecDeleted == 1 ? "#999999" : "#000" }'
									:showTag='item.isPres == 1' />
								<view class="info-sku" @click.stop="handleModal(item)">
									<view class="sku-list">
										<view class="sku-item">{{ item.specName }}</view>
									</view>
									<view class="drop-icon" v-if="item.specNumber > 1">
										<van-icon name="arrow-down" />
									</view>
								</view>
								<view class="info-price" v-if="item.isPublish == 1 && item.isSpecDeleted != 1">
									<PriceContent :price='item.price ? item.price / 100 : 0' :isAutoComputed='false'>
									</PriceContent>
									<NumberBox :value="item.count" @onStep='handleStepChange($event, item)'
										:maxSize='item.upper'></NumberBox>
								</view>
								<view class="publish" v-else>{{ item.isPublish !== 1 ? '商品已下架' : item.isSpecDeleted ==
				1 ? '规格已下架' : '已下架' }}</view>
							</view>
						</view>
					</view>
					<template #right>
						<van-button type="danger" custom-style='height:100%;'
							@click='handleDelModal({ productId: item.productId, specId: item.specId })'>删除</van-button>
					</template>
				</van-swipe-cell>
			</view>
			<view class="empty-box" v-else>
				<van-empty description="购物车为空，快去挑选吧" :image='cartEmpty' />
				<van-button v-if="!token" custom-style="padding:0 60rpx" round color="var(--primary-color-gradient)"
					@click="jumpToUrl('login')">
					登录查看加购商品
				</van-button>
			</view>
			<LoadLoading :show='!!(loading && token)' :status='loadStatus' />
		</scroll-view>
		<view class="footer-box" v-if="token">
			<template>
				<CheckBox :value="isAll" @update:value='handleClickAll' checked-color='var(--primary-color)'>全选</CheckBox>
				<view class="footer-right">
					<view class="footer-text">已选{{ chooseSum }}件</view>
					<view class="footer-text">合计</view>
					<view class="footer-price">
						<text class="price-icon">￥</text>
						<text class="price-warp">
							{{ sumPrice }}
						</text>
					</view>
					<van-button custom-style="padding:0 60rpx" round
						color="var(--primary-color-gradient)" @click="handleClick">
						{{ btnMap[btnStatus] }}
					</van-button>
				</view>
			</template>
			<!-- <template v-else>
				<view class="login-tip">
					登录打开精彩世界
				</view>
				<van-button custom-style="padding:0 60rpx" round
					color="var(--primary-color-gradient)" @click="jumpToUrl('login')">
					立即登录
				</van-button>
			</template> -->
		</view>
	</view>
	<GoodsSkuModal :safeBottom='false' :sku='modal.specId' :cartNum='modal.count' @getData='changeCartInfo'
		:productId='modal.productId' v-model:show="showModal" />
	<TipModal v-model:show="showTip" />
</template>
<script lang="ts" setup>
import { onShow } from "@dcloudio/uni-app"
import { ref } from 'vue'
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import NumberBox from "@/pages/Category/components/NumberBox.vue"
import GoodsTitle from "@/pages/Category/goodsDetail/components/GoodsTitle.vue"
import GoodsSkuModal from "@/pages/Category/goodsDetail/components/GoodsSkuModal/index.vue"
import CheckBox from "./components/CheckBox.vue"
import LoadLoading from "@/components/LoadLoading/index.vue"
import TipModal from "./components/TipModal.vue";
import cartEmpty from '@/static/images/cart/empty.png'
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { useCartData } from "./hooks"
//当前购物车数据
const initParams = {
	productId: null,
	specId: null,
	count: 0,
	cartId: null,
	specName: '',
	upper: 0,
	price: 0,
	isPres: null,
}
const modal = ref({ ...initParams })

const { token } = storeToRefs(userInfoStore())
const { loading, getList, handleLoad, cartList, reloadData, notPresOrder, isOpenRefresh, handleRefresh, handleRefreshStore,
	loadStatus, computedSumPrice, handleDel, handleUpdateNum, changeCartGoods, sumPrice, chooseSum,
	checkList, btnStatus, handleChangeStatus, presOrderToEdit, btnMap } = useCartData(modal, handleReset)

const showModal = ref<boolean>(false)
const showTip = ref<boolean>(false)
const isAll = ref<boolean>(false)


const handleCheckStatus = (): boolean => {
	//存在处方药
	const isPres = checkList.value.some(item => item.isPres === 1)
	//存在非处方药
	const noPres = checkList.value.some(item => item.isPres !== 1)
	if (isPres && noPres && btnStatus.value === 'save') {
		showTip.value = true
		return false
	}
	return true
}
//修改购物车信息
const changeCartInfo = (countInfo: any) => {
	//修改购物车数据
	modal.value.specId = countInfo.specId
	modal.value.count = countInfo.count
	modal.value.specName = countInfo.name
	modal.value.upper = countInfo.upper
	modal.value.price = countInfo.price
	changeCartGoods()
}
const handleClickAll = (val: boolean) => {
	cartList.value.forEach(item => {
		if (!item.disabled) {
			item.isCheck = val
		}
	})
	isAll.value = val
	handleChangeStatus()
	computedSumPrice()
}
const handleCheck = (info: any) => {
	if (info.isPublish != 1 || info.isSpecDeleted == 1) {
		return
	}
	cartList.value.forEach(item => {
		if (item.id === info.id) {
			item.isCheck = !item.isCheck
		}
	})
	isAll.value = cartList.value.every(item => item.isCheck)
	handleChangeStatus()
	computedSumPrice()
}
const handleDelModal = (info) => {
	uni.showModal({
		title: '提示',
		content: '请确定删除该商品？',
		success: function (res) {
			if (res.confirm) {
				handleDel(info, () => {
					if (!checkList.value.length) {
						isAll.value = false
					} else {
						const flag = cartList.value.every(item => item.isCheck)
						isAll.value = flag
					}
				})
				console.log('用户点击确定');
			} else if (res.cancel) {
				console.log('用户点击取消');
			}
		}
	});
}
const jumpToUrl = (type: 'goodsDetail' | 'confirmOrder' | 'prescription' | 'login', info?: object) => {
	const urlMap = {
		goodsDetail: RouteName.GoodsDetail,
		prescription: RouteName.Prescription,
		confirmOrder: RouteName.OrderConfirm,
		login: RouteName.Login,
	}
	navigateTo({
		url: urlMap[type],
		props: {
			...info
		}
	})
}
//修改购物车商品
const handleModal = (info: any) => {
	if (info.specNumber <= 1) {
		jumpToUrl('goodsDetail', { id: info.productId })
		return
	}
	if (info.isPublish != 1 || info.isSpecDeleted == 1) {
		return
	}
	modal.value.cartId = info.id
	modal.value.count = info.count
	modal.value.price = info.price
	modal.value.productId = info.productId
	modal.value.specName = info.specName
	modal.value.isPres = info.isPres
	modal.value.specId = info.specId
	modal.value.upper = info.upper
	showModal.value = true
}
const handleClick = () => {
	if (!checkList.value.length) {
		uni.showToast({
			title: '你还没有选择宝贝哦！',
			mask: true,
			icon: 'none'
		})
		return
	}
	if (!handleCheckStatus()) {
		return
	}
	switch (btnStatus.value) {
		case 'save':
			notPresOrder()
			break;
		case 'drug':
			presOrderToEdit()
			break;
		default:
			break;
	}
}
//修改购物车数量
const handleStepChange = (count: number, item) => {
	handleUpdateNum({ specId: item.specId, count, id: item.productId })
}
function handleReset() {
	isAll.value = false
}
onShow(() => {
	if (token.value) {
		reloadData()
	}
})
</script>
<style lang="scss" scoped>
@import '@/static/css/common.scss';

.shelve {
	filter: grayscale(100%);
	opacity: 0.5;
}

.cart-box {
	padding: 20rpx 20rpx 70rpx*2;
	box-sizing: border-box;
	width: 100vw;
	height: 100vh;
	background-color: #F8F8F8;

	.cart-container{
		height: 100%;
		.cart-list {
			height: 100%;
			box-sizing: border-box;
			border-radius: 30rpx;
			background-color: #fff;
	
			.cart-item {
				display: flex;
				align-items: center;
	
				.check-icon {
					min-height: 150rpx;
					padding-left: 20rpx;
					display: flex;
					align-items: center;
				}
	
				.cart-warp {
					display: flex;
					align-items: center;
					margin-right: 20rpx;
					flex: 1;
	
					.goods-img {
						image {
							margin-right: 20rpx;
							width: 150rpx;
							height: 150rpx;
							border-radius: 8rpx;
						}
					}
	
					.goods-info {
						padding-top: 20rpx;
						font-size: 28rpx;
						flex: 1;
						border-bottom: 3rpx solid #F8F8F8;
						padding-bottom: 20rpx;
	
						.info-sku {
							margin-top: 10rpx;
							display: flex;
	
							.sku-list {
								margin-right: 10rpx;
	
								.sku-item {
									color: #666666;
									font-size: 24rpx;
								}
							}
	
							.drop-icon {}
						}
	
						.info-price {
							display: flex;
							align-items: center;
							justify-content: space-between;
							margin-top: 20rpx;
						}
	
						.publish {
							color: #666666;
							font-size: 24rpx;
							margin-top: 20rpx;
						}
					}
				}
	
			}
	
		}
	}

	.empty-box {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.footer-box {
		background-color: #fff;
		padding: 20rpx;
		position: fixed;
		left: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100vw;
		box-sizing: border-box;

		.footer-right {
			display: flex;
			font-size: 24rpx;
			display: flex;
			align-items: center;

			.footer-text {
				color: #666666;
				padding-top: 8rpx;

				&:nth-child(1) {
					margin-right: 15rpx;
				}
			}

			.footer-price {
				display: flex;
				align-items: center;
				color: #FF4D00;
				margin-right: 15rpx;

				.price-icon {
					padding-top: 8rpx;
					margin-right: 6rpx;
				}

				.price-warp {
					font-size: 32rpx;
				}
			}

			button::after {
				border: none;
			}
		}

		.login-tip {
			font-weight: bold;
			font-size: 28rpx;
		}
	}
}
:deep(.van-empty){
	padding-bottom: 0;
}
</style>