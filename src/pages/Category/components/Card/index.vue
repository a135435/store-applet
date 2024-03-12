<template>
	<view class="card-box">
		<image mode="aspectFill" class="image" src="https://img.yzcdn.cn/vant/cat.jpeg"></image>
		<view class="card-content">
			<GoodsTitle tagName='处方药' :showTag='cardInfo.isdrug' :title='cardInfo.title' />
			<view class="content-sub-title">{{cardInfo.subTitle}}</view>
			<view class="content-opt">
				<view class="opt-shop">
					<view class="shop-price">
						<text class="price-icon">￥</text>
						<text class="price-warp">
							{{cardInfo.price}}
						</text>
						<text class="price-stock" :style="{color:stockMap[cardInfo.stockStatus].color}">
							{{stockMap[cardInfo.stockStatus].name}}
						</text>
					</view>
				</view>
				<view class="shop-btn" v-if="cardInfo.type === 1">选规格</view>
				<NumberBox v-model:value="cardNum" v-if="cardInfo.type === 2"></NumberBox>
				<image mode="aspectFill" class="add-cart" :src="cartBg" @click.stop="jumpToCart" v-if="cardInfo.type === 3"></image>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
	import { ref } from "vue";
	import NumberBox from "../NumberBox.vue"
	import cartBg from "@/static/images/category/cartBg.png"
	import GoodsTitle from "../../goodsDetail/components/GoodsTitle.vue"
	interface Props {
		cardInfo : any;
	}
	interface StockMap {
		name:"库存充足" | "库存紧缺",
		color:'#00B42A' | '#FF4747'
	}
	const props = withDefaults(defineProps<Props>(), {
		cardInfo: () => ({})
	})
	const stockMap:Record<number,StockMap> = {
		1:{
			name:"库存充足",
			color:'#00B42A'
		},
		0:{
			name:"库存紧缺",
			color:"#FF4747"
		}
	} 
	const cardNum = ref<number>(0)
	const jumpToCart = () => {
		console.log('添加购物车')
		uni.switchTab({
			url:'/pages/Cart/index'
		})
	}
</script>

<style scoped lang="scss">
	.card-box {
		width: 100%;
		display: flex;

		.image {
			width: 150rpx;
			height: 150rpx;
			border-radius: 15rpx;
			margin-right: 20rpx;
		}

		.card-content {
			flex: 1;
			padding-bottom: 20rpx;
			box-sizing: border-box;
			border-bottom: 2rpx solid #F8F8F8;
			font-size: 28rpx;
			overflow: hidden;

			.content-sub-title {
				font-size: 24rpx;
				color: #666666;
				margin: 10rpx 0 25rpx 0;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}

			.content-opt {
				display: flex;
				justify-content: space-between;
				align-items: center;

				.opt-shop {
					display: flex;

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
							font-size: 24rpx;
							margin-right: 6rpx;
						}

						.price-stock {
							padding: 8rpx 0 0 8rpx;
							color: #00B42A;
							font-size: 20rpx;
						}

						.price-warp {
							word-break: break-all;
							font-size: 32rpx;
							font-weight: bold;
						}
					}
				}

				.shop-btn {
					margin-left: 10rpx;
					width: 150rpx;
					height: 57rpx;
					display: flex;
					justify-content: center;
					align-items: center;
					border-radius: 29rpx;
					font-size: 24rpx;
					color: #fff;
					background: linear-gradient(to right, #FF8A00 35%, #FF4D00 100%);
				}

				.add-cart {
					width: 55rpx;
					height: 55rpx;
				}
			}
		}
	}
</style>