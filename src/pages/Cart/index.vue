<template>
	<view class="cart-box">
		<scroll-view :scroll-y="true" class="cart-list" @scrolltolower="handleLoad">
			<van-swipe-cell :right-width="65" v-for="item in cartList" :key="item.id">
				<view class="cart-item">
					<view class="check-icon">
						<CheckBox :value="item.isCheck" @update:value='handleCheck($event,item.id)'
							checked-color='#FF4D00'>
						</CheckBox>
					</view>
					<view class="cart-warp" @click="jumpToGoods(item.id)">
						<image :src="item.img" mode="aspectFill"></image>
						<view class="goods-info">
							<GoodsTitle :title='item.goodName' tagName='处方药' />
							<view class="info-sku" @click.stop="handleModal({})">
								<view class="sku-list">
									<view v-if="item.skuList && item.skuList.length" class="sku-item"
										:key="item.skuList[0].id">{{item.skuList[0].name}}</view>
								</view>
								<view class="drop-icon" v-if="item.skuList && item.skuList.length>1">
									<van-icon name="arrow-down" />
								</view>
							</view>
							<view class="info-price">
								<view class="shop-price">
									<text class="price-icon">￥</text>
									<text class="price-warp">
										{{item.price}}
									</text>
									<text class="price-stock" :style="{color:stockMap[item.stockStatus].color}">
										{{stockMap[item.stockStatus].name}}
									</text>
								</view>
								<NumberBox v-model:value="item.cartNum"></NumberBox>
							</view>
						</view>
					</view>
				</view>
				<template #right>
					<van-button type="danger" custom-style='height:100%;' @click='handleDel(item.id)'>删除</van-button>
				</template>
			</van-swipe-cell>
			<view style="margin-top: 10rpx;" class="flex-center">
				<van-loading size="18px">加载中...</van-loading>
			</view>
		</scroll-view>
		<view class="footer-box">
			<CheckBox :value="isAll" @update:value='handleClickAll' checked-color='#FF4D00'>全选</CheckBox>
			<view class="footer-right">
				<view class="footer-text">已选{{ chooseSum }}件</view>
				<view class="footer-text">合计</view>
				<view class="footer-price">
					<text class="price-icon">￥</text>
					<text class="price-warp">
						{{sumPrice}}
					</text>
				</view>
				<van-button round color="linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)"
					@click="handleClick('drug')">
					去开处方
				</van-button>
			</view>
		</view>
	</view>
	<GoodsSkuModal :safeBottom='false' :customStyle="{height:'60vh'}" v-model:show="showModal" />
</template>
<script lang="ts" setup>
	import { ref, computed, watch } from 'vue'
	import NumberBox from "@/pages/Category/components/NumberBox.vue"
	import GoodsTitle from "@/pages/Category/goodsDetail/components/GoodsTitle.vue"
	import GoodsSkuModal from "@/pages/Category/goodsDetail/components/GoodsSkuModal/index.vue"
	import CheckBox from "./components/CheckBox.vue"
	import { useCartData } from "./hooks"
	interface StockMap {
		name : "库存充足" | "库存紧缺",
		color : '#00B42A' | '#FF4747'
	}
	const { loading, getList, handleLoad, cartList } = useCartData()
	const stockMap : Record<number, StockMap> = {
		1: {
			name: "库存充足",
			color: '#00B42A'
		},
		0: {
			name: "库存紧缺",
			color: "#FF4747"
		}
	}
	const btnMap : Record<'save' | 'drug', '去开处方' | '结算'> = {
		'drug': '去开处方',
		'save': '结算'
	}
	const showModal = ref<boolean>(false)
	const isAll = ref<boolean>(false)
	const chooseSum = computed<number>(() => {
		return cartList.value.filter(item => item.isCheck).length
	})
	const sumPrice = computed<number>(() => {
		return cartList.value.reduce((pre, item) => {
			if (item.isCheck) {
				pre += item.cartNum * Number(item.price)
			}
			return pre
		}, 0)
	})
	const handleClickAll = (val : boolean) => {
		cartList.value.forEach(item => {
			item.isCheck = val
		})
		isAll.value = val
	}
	const handleCheck = (val : boolean, id : string) => {
		console.log(val, id);
		cartList.value.forEach(item => {
			if (item.id === id) {
				item.isCheck = val
			}
		})
		isAll.value = cartList.value.every(item => item.isCheck)
	}
	const handleDel = (id : string) => {
		console.log('删除');
	}
	const handleModal = (info : any) => {
		showModal.value = true
	}
	const handleClick = (type : 'save' | 'drug') => {

	}
	const jumpToGoods = (id:string)=>{
		uni.navigateTo({
			url:`/pages/Category/goodsDetail/index?id=${id}`
		})
	}
</script>
<style lang="scss" scoped>
	@import '@/static/css/common.scss';

	.cart-box {
		padding: 20rpx 20rpx 70rpx*2;
		box-sizing: border-box;
		width: 100vw;
		height: 100vh;
		background-color: #F8F8F8;

		.cart-list {
			height: 100%;
			box-sizing: border-box;
			padding: 0 20rpx;
			border-radius: 30rpx;
			background-color: #fff;

			.cart-item {
				display: flex;
				align-items: center;

				.check-icon {}

				.cart-warp {
					display: flex;
					align-items: center;
					flex: 1;
					image {
						margin-right: 20rpx;
						width: 150rpx;
						height: 150rpx;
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

							.shop-price {
								display: flex;
								align-items: center;
								color: #FF4D00;
								margin-right: 20rpx;

								.price-icon,
								.price-stock,
								.price-warp {
									display: inline-block;
								}

								.price-icon {
									padding-top: 8rpx;
									margin-right: 6rpx;
								}

								.price-stock {
									padding: 8rpx 0 0 8rpx;
									color: #00B42A;
									font-size: 20rpx;
								}

								.price-warp {
									word-break: break-all;
									font-size: 40rpx;
									font-weight: bold;
								}
							}
						}
					}
				}

			}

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
		}
	}
</style>