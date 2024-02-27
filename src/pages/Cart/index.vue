<template>
	<view class="cart-box">
		<view class="cart-list">
			<van-swipe-cell :right-width="65" v-for="item in cartList" :key="item.id">
				<view class="cart-item">
					<view class="check-icon">
						<CheckBox v-model:value="item.isCheck" checked-color='#FF4D00'>
						</CheckBox>
					</view>
					<image :src="item.img" mode="aspectFill"></image>
					<view class="goods-info">
						<GoodsTitle :title='item.goodName' tagName='处方药' />
						<view class="info-sku">
							<view class="sku-list">
								<view class="sku-item" v-for="sku in item.skuList" :key="sku.id">{{sku.name}}</view>
							</view>
							<view class="drop-icon">
								<van-icon name="arrow-up" />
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
				<template #right>
					<van-button type="danger" custom-style='height:100%;' @click='handleDel(item.id)'>删除</van-button>
				</template>
			</van-swipe-cell>
		</view>
		<view class="footer-box">
			<CheckBox v-model:value="isAll" checked-color='#FF4D00'>全选</CheckBox>
			<view class="footer-right">
				<view class="footer-text">已选{{ chooseSum }}件</view>
				<view class="footer-text">合计</view>
				<view class="footer-price">
					<text class="price-icon">￥</text>
					<text class="price-warp">
						{{sumPrice}}
					</text>
				</view>
				<button @click="handleClick('drug')" class="footer-btn">去开处方</button>
			</view>
		</view>
	</view>
</template>
<script lang="ts" setup>
	import { ref, computed } from 'vue'
	import NumberBox from "@/pages/Category/components/NumberBox.vue"
	import GoodsTitle from "@/pages/Category/goodsDetail/components/GoodsTitle.vue"
	import CheckBox from "./components/CheckBox.vue"
	interface StockMap {
		name : "库存充足" | "库存紧缺",
		color : '#00B42A' | '#FF4747'
	}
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
	const isAll = ref<boolean>(false)
	const chooseSum = computed<number>(() => {
		return 0
	})
	const sumPrice = computed<number>(() => {
		return 111
	})
	const cartList = ref([
		{
			id: '1',
			price: '10',
			skuList: [
				{
					name: "1疗程2盒",
					id: "1"
				},
				{
					name: "2疗程2盒",
					id: "2"
				},
			],
			img: "https://img0.baidu.com/it/u=370870568,48472911&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1709139600&t=4e9a0e9a5e4f4885909d3074098c4a17",
			isCheck: false,
			cartNum: 1,
			stockStatus: 0,
			goodName: "商品名称啊实打实打算大苏打啊实打实大苏打实打实的啊实打实",
		},
		{
			id: '2',
			price: '10',
			stockStatus: 1,
			skuList: [
				{
					name: "1疗程2盒",
					id: "1"
				},
				{
					name: "2疗程2盒",
					id: "2"
				},
			],
			img: "https://img0.baidu.com/it/u=370870568,48472911&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1709139600&t=4e9a0e9a5e4f4885909d3074098c4a17",
			isCheck: false,
			cartNum: 1,
			goodName: "商品名称啊实打实打算大苏打啊实打实大苏打实打实的啊实打实",
		},
	])
	const handleCheck = (val) => {
		console.log(val, '')
	}
	const handleDel = (id : string) => {
		console.log('删除');
	}
	const handleClick = (type : 'save' | 'drug') => {

	}
</script>
<style lang="scss" scoped>
	.cart-box {
		padding: 20rpx;
		box-sizing: border-box;
		width: 100vw;
		height: 100vh;
		background-color: #F8F8F8;

		.cart-list {
			padding: 0 20rpx;
			border-radius: 30rpx;
			background-color: #fff;

			.cart-item {
				display: flex;
				align-items: center;

				.check-icon {}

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

				.footer-btn {
					border-radius: 50rpx;
					color: #fff;
					font-size: 30rpx;
					background: linear-gradient(to right, #FF8A00 35%, #FF4D00 100%);
				}
			}
		}
	}
</style>