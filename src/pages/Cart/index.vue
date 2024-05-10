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
						<view class="cart-warp" @click="jumpToUrl('GoodsDetail', { id: item.productId })">
							<view class="goods-img">
                                <MaskBanner :is-use-type-mask="true" type="stock" v-if="item.stock == 0"></MaskBanner>
								<MaskBanner :is-use-type-mask="true" type="shelves" v-else-if="item.isPublish !== 1"></MaskBanner>
								<MaskBanner :is-use-type-mask="true" type="pres" v-else-if="item.isPres == 1"></MaskBanner>
								<image :src="item.path" mode="aspectFill"
									:class="{ shelve: item.isPublish !== 1 }"></image>
							</view>
							<view class="goods-info">
								<GoodsTitle :state="item"
									:customStyle='{ color: item.isPublish != 1  ? "#999999" : "#000" }' />
								<view class="info-price">
									<PriceContent :price='item.price' >
									</PriceContent>
									<NumberBox :value="item.count" @onStep='handleStepChange($event, item)'
										:maxSize='item.upper'></NumberBox>
								</view>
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
					@click="jumpToUrl('Login')">
					登录查看加购商品
				</van-button>
			</view>
			<LoadLoading :show='!!(loading && token)' :status='loadStatus' />
		</scroll-view>
		<view class="footer-box" v-if="token">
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
		</view>
	</view>
</template>
<script lang="ts" setup>
import { onShow } from "@dcloudio/uni-app"
import { ref } from 'vue'
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import NumberBox from "@/pages/Category/components/NumberBox.vue"
import GoodsTitle from "@/pages/Category/goodsDetail/components/GoodsTitle.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import CheckBox from "./components/CheckBox.vue"
import LoadLoading from "@/components/LoadLoading/index.vue"
import cartEmpty from '@/static/images/cart/empty.png'
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { useCartData } from "./hooks"
import { useCommon } from "@/hooks";

const { token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const { loading, getList, handleLoad, cartList, reloadData, isOpenRefresh, handleRefresh, handleRefreshStore,
	loadStatus, computedSumPrice, handleDel, sumPrice, chooseSum,
	 btnStatus, handleChangeStatus,btnMap,handleDelModal,handleStepChange,handleClick} = useCartData(handleReset)
const isAll = ref<boolean>(false)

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
	if (info.isPublish != 1) {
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
						position: relative;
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