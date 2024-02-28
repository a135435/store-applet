<template>
	<view class="goods-box">
		<view class="header-bar" :style="customStyle">
			<NavBar title='商品详情' @backEv='handleBack' leftIconColor='#fff'></NavBar>
		</view>
		<view class="goods-content">
			<swiper class="content-swiper" circular indicator-color='#fff' :indicator-dots="true" indicator-active-color='#FF4D00'
				:autoplay="false" :interval="3000">
				<swiper-item v-for="(item,index) in swiperList" :key="index">
					<view class="swiper-item">
						<image :src="item.img" mode="aspectFill"></image>
					</view>
				</swiper-item>
			</swiper>
			<view class="content-banner">
				<view class="banner-header">
					<view class="shop-price">
						<text class="price-icon">￥</text>
						<text class="price-warp">
							128
						</text>
						<text class="price-stock">
							库存充足
						</text>
					</view>
					<view class="sold">
						已售1200件
					</view>
				</view>
				<view class="banner-desc">
					<GoodsTitle :customStyle="{'fontSize':'28rpx'}" tagName='处方药' title='商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代' />
					<view class="line"></view>
					<div class="share">
						<image src="../../../static/images/common/share.png" mode="aspectFill"></image>
						<view class="share-text">分享</view>
						<button open-type="share"></button>
					</div>
				</view>
				<view class="banner-sku">
					<view class="sku-title">规格选择</view>
					<view class="line"></view>
					<view class="sku-list">
						<view class="sku-item" v-for="item in skuList" :key="item.id" @click='changeSku(item.id)'>
							<SkuTag :title='item.name' :active='item.id === curSku'>
							</SkuTag>
						</view>
					</view>
					<view class="sku-right" @click="handleModal('cart')">
						<van-icon name="arrow" />
					</view>
				</view>
			</view>

			<view class="content-info">
				<view class="info-header">
					<view class="header-left_icon">
						<view class="line1"></view>
						<view class="line2"></view>
					</view>
					<view class="header-title">商品信息</view>
					<view class="header-right_icon">
						<view class="line1"></view>
						<view class="line2"></view>
					</view>
				</view>
				<view class="info-rich">
					<view class="rich-tip">显示商品描述，显示后台的商品描述（文字，图片，视频）</view>
					<div class="rich-content">
						<image
							src="https://gimg2.baidu.com/image_search/src=http%3A%2F%2Fsafe-img.xhscdn.com%2Fbw1%2F2d0a4b89-6d72-42cd-8188-6a2024aff162%3FimageView2%2F2%2Fw%2F1080%2Fformat%2Fjpg&refer=http%3A%2F%2Fsafe-img.xhscdn.com&app=2002&size=f9999,10000&q=a80&n=0&g=0n&fmt=auto?sec=1711508629&t=37877c93a688b8c8d2e6b4e02f17b7d6"
							mode="aspectFill"></image>
					</div>
				</view>
			</view>
		</view>
		<view class="footer-box isIPhoneXRegexBottom">
			<view class="footer-left">
				<view class="cart-tag">1</view>
				<image class="cart-image" src="../../../static/images/common/cart.png" mode="aspectFill"></image>
				<div class="cart-text">购物车</div>
			</view>
			<view class="footer-right">
				<van-button type="default" custom-style='margin-right: 20rpx;color:#FF4D00;' round
					@click="handleModal('cart')" color='#FFEDE5'>加入购物车</van-button>
				<van-button type="default" round @click="handleModal('shop')"
					color='linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)'>立即购买</van-button>
			</view>
		</view>
	</view>
	<GoodsSkuModal v-model:show="showSku" v-model:sku="curSku" @refresh='refresh' />
</template>

<script setup lang="ts">
	import { onLoad, onShareAppMessage } from "@dcloudio/uni-app";
	import { ref, computed } from "vue"
	import { useRectInfo } from "../hooks/index"
	import { useSku } from "./hooks/index"
	import NavBar from "./components/NavBar.vue"
	import SkuTag from "./components/SkuTag.vue"
	import GoodsSkuModal from "./components/GoodsSkuModal/index.vue"
	import GoodsTitle from "./components/GoodsTitle.vue"
	const { getRectSizeInfo, rectInfo } = useRectInfo()
	const { skuList, curSku, getSkus, changeSku } = useSku()
	const showSku = ref<boolean>(false)
	const swiperList = ref<any[]>(
		[
			{
				img: 'https://gimg2.baidu.com/image_search/src=http%3A%2F%2Fsafe-img.xhscdn.com%2Fbw1%2F2d0a4b89-6d72-42cd-8188-6a2024aff162%3FimageView2%2F2%2Fw%2F1080%2Fformat%2Fjpg&refer=http%3A%2F%2Fsafe-img.xhscdn.com&app=2002&size=f9999,10000&q=a80&n=0&g=0n&fmt=auto?sec=1711508629&t=37877c93a688b8c8d2e6b4e02f17b7d6'
			},
			{
				img: 'https://gimg2.baidu.com/image_search/src=http%3A%2F%2Fsafe-img.xhscdn.com%2Fbw1%2F2d0a4b89-6d72-42cd-8188-6a2024aff162%3FimageView2%2F2%2Fw%2F1080%2Fformat%2Fjpg&refer=http%3A%2F%2Fsafe-img.xhscdn.com&app=2002&size=f9999,10000&q=a80&n=0&g=0n&fmt=auto?sec=1711508629&t=37877c93a688b8c8d2e6b4e02f17b7d6'
			},
			{
				img: 'https://gimg2.baidu.com/image_search/src=http%3A%2F%2Fsafe-img.xhscdn.com%2Fbw1%2F2d0a4b89-6d72-42cd-8188-6a2024aff162%3FimageView2%2F2%2Fw%2F1080%2Fformat%2Fjpg&refer=http%3A%2F%2Fsafe-img.xhscdn.com&app=2002&size=f9999,10000&q=a80&n=0&g=0n&fmt=auto?sec=1711508629&t=37877c93a688b8c8d2e6b4e02f17b7d6'
			},
			{
				img: 'https://gimg2.baidu.com/image_search/src=http%3A%2F%2Fsafe-img.xhscdn.com%2Fbw1%2F2d0a4b89-6d72-42cd-8188-6a2024aff162%3FimageView2%2F2%2Fw%2F1080%2Fformat%2Fjpg&refer=http%3A%2F%2Fsafe-img.xhscdn.com&app=2002&size=f9999,10000&q=a80&n=0&g=0n&fmt=auto?sec=1711508629&t=37877c93a688b8c8d2e6b4e02f17b7d6'
			},
			{
				img: 'https://gimg2.baidu.com/image_search/src=http%3A%2F%2Fsafe-img.xhscdn.com%2Fbw1%2F2d0a4b89-6d72-42cd-8188-6a2024aff162%3FimageView2%2F2%2Fw%2F1080%2Fformat%2Fjpg&refer=http%3A%2F%2Fsafe-img.xhscdn.com&app=2002&size=f9999,10000&q=a80&n=0&g=0n&fmt=auto?sec=1711508629&t=37877c93a688b8c8d2e6b4e02f17b7d6'
			},
		]
	)
	const customStyle = computed(() => {
		return {
			paddingTop: `${rectInfo.value.mTSize}px`,
			height: `${rectInfo.value.rectbtnHeight}px`,
		}
	})
	const handleBack = () => {
		uni.navigateBack()
	}
	const refresh = () => {
		console.log('refresh');
	}
	const handleModal = (type : 'cart' | 'shop') => {
		console.log(type);
		showSku.value = true
	}
	//分享
	onShareAppMessage((res) => {
		return {
			title: '分享商品',
			desc: '描述所描述',
			imageUrl: 'https://gimg2.baidu.com/image_search/src=http%3A%2F%2Fsafe-img.xhscdn.com%2Fbw1%2F2d0a4b89-6d72-42cd-8188-6a2024aff162%3FimageView2%2F2%2Fw%2F1080%2Fformat%2Fjpg&refer=http%3A%2F%2Fsafe-img.xhscdn.com&app=2002&size=f9999,10000&q=a80&n=0&g=0n&fmt=auto?sec=1711508629&t=37877c93a688b8c8d2e6b4e02f17b7d6'
		}
	})
	onLoad(() => {
		getRectSizeInfo()
	})
</script>

<style scoped lang="scss">
	@import '@/static/css/common.scss';

	:deep .wx-swiper-dots .wx-swiper-dot {
		width: 40rpx;
		height: 10rpx;
		border-radius: 4rpx;
	}

	.goods-box {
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
				height: 50vh;

				.swiper-item {
					width: 100%;
					height: 100%;

					image {
						width: 100%;
						height: 100%;
					}
				}
			}

			.content-banner {
				padding: 20rpx;
				width: 100%;
				box-sizing: border-box;

				.banner-header {
					margin-bottom: 20rpx;
					display: flex;
					align-items: center;
					justify-content: space-between;
					font-size: 24rpx;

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

					.sold {
						max-width: 400rpx;
						color: #666666;
					}
				}

				.banner-desc {
					display: flex;
					align-items: center;

					.line {
						margin-left: 20rpx;
						width: 10rpx;
						height: 45rpx;
						background-color: #EEEEEE;
					}

					.share {
						display: flex;
						flex-direction: column;
						align-items: center;
						margin-left: 20rpx;
						position: relative;

						.share-text {
							margin-top: 5rpx;
							font-size: 24rpx;
						}

						image {
							width: 60rpx;
							height: 60rpx;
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
				}

				.banner-sku {
					margin-top: 20rpx;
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
			}

			.content-info {
				padding: 20rpx;

				.info-header {
					font-size: 32rpx;
					font-weight: bold;
					display: flex;
					justify-content: center;

					.header-right_icon,
					.header-left_icon {
						border-radius: 5rpx;
						display: flex;
						align-items: center;
					}

					.line1,
					.line2 {
						border-radius: 5rpx;
						background-color: #FF4D00;
						width: 6rpx;
					}

					.header-left_icon {
						.line1 {
							height: 30rpx;
							margin-right: 8rpx;
						}

						.line2 {
							height: 15rpx;
						}
					}

					.header-title {
						margin: 0 20rpx;
					}

					.header-right_icon {
						.line1 {
							height: 15rpx;
						}

						.line2 {
							margin-left: 8rpx;
							height: 30rpx;
						}
					}
				}

				.info-rich {
					margin-top: 20rpx;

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

		.footer-box {
			position: fixed;
			left: 0;
			bottom: 0;
			display: flex;
			align-items: center;
			justify-content: space-between;
			width: 100vw;
			padding: 20rpx 20rpx 30rpx;
			box-sizing: border-box;
			background-color: #fff;
			border-top: 2rpx solid #FFEDE5;

			.footer-left {
				position: relative;
				display: flex;
				flex-direction: column;
				align-items: center;

				.cart-image {
					width: 60rpx;
					height: 60rpx;
				}

				.cart-tag {
					border-radius: 50%;
					min-width: 30rpx;
					min-height: 30rpx;
					display: flex;
					align-items: center;
					justify-content: center;
					position: absolute;
					right: -10rpx;
					top: -10rpx;
					background-color: #FF4747;
					color: #fff;
					font-size: 24rpx;
				}

				.cart-text {
					color: #666666;
					font-size: 24rpx;
				}
			}

			.footer-right {
				display: flex;
			}
		}
	}
</style>