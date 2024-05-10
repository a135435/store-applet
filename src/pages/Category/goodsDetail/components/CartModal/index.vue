<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="popup-container">
			<view class="popup-header">购物车</view>
			<view class="clear-btn">清空购物车</view>
            <div class="popup-content">
				<scroll-view :scroll-y="true" class="cart-container" @scrolltolower="handleLoad">
					<view class="cart-list" v-if="cartList.length">
						<view class="cart-item" v-for="item in cartList" :key="item.id">
							<view class="check-icon" @click="handleCheck(item)">
								<CheckBox :value="item.isCheck" :disabled='item.disabled' checked-color='var(--primary-color)'>
								</CheckBox>
							</view>
							<view class="cart-warp" @click="jumpToUrl('GoodsDetail', { id: item.productId })">
								<view class="goods-img">
									<MaskBanner :is-use-type-mask="true" type="stock" v-if="item.stock == 0"></MaskBanner>
									<MaskBanner :is-use-type-mask="true" type="shelves" v-else-if="item.isPublish !== 1">
									</MaskBanner>
									<MaskBanner :is-use-type-mask="true" type="pres" v-else-if="item.isPres == 1"></MaskBanner>
									<image :src="item.path" mode="aspectFill" :class="{ shelve: item.isPublish !== 1 }"></image>
								</view>
								<view class="goods-info">
									<GoodsTitle :state="item"
										:customStyle='{ color: item.isPublish != 1 ? "#999999" : "#000" }' />
									<view class="info-price">
										<view class="price-warp">
											<PriceContent :price='item.price'>
											</PriceContent>
											<view class="del">删除</view>
										</view>
										<NumberBox :value="item.count" @onStep='handleStepChange($event, item)'
											:maxSize='item.upper'></NumberBox>
									</view>
								</view>
							</view>
						</view>
					</view>
					<view class="empty-box" v-else>
						<van-empty description="购物车为空，快去挑选吧" :image='cartEmpty' />
					</view>
					<LoadLoading :show='loading' :status='loadStatus' />
				</scroll-view>
				<view class="footer-box">
					<view class="footer-right">
						<view class="footer-text">合计</view>
						<view class="footer-price">
							<text class="price-icon">￥</text>
							<text class="price-warp">
								{{ sumPrice }}
							</text>
						</view>
						<van-button custom-style="padding:0 60rpx" round color="var(--primary-color-gradient)"
							@click="handleClick">
							{{ btnMap[btnStatus] }}
						</van-button>
					</view>
				</view>
			</div>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, reactive, toRef, computed, watch } from "vue"
import GoodsTitle from "../GoodsTitle.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import CheckBox from "@/pages/Cart/components/CheckBox.vue"
import NumberBox from "@/pages/Category/components/NumberBox.vue"
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import cartEmpty from '@/static/images/cart/empty.png'
import useCartData from "@/pages/Cart/hooks/useCartData";
import { useCommon } from "@/hooks";
interface Props {
	show: boolean;
	safeBottom: boolean;
	customStyle: string | Object | null;
}
const { jumpToUrl } = useCommon()
const { loading, handleLoad, cartList, reloadData,handleStepChange,
	loadStatus, computedSumPrice, sumPrice, btnStatus, handleChangeStatus, btnMap, handleClick, handleDelModal, } = useCartData()
const props = withDefaults(defineProps<Props>(), {
	show: false,
	safeBottom: true,
	customStyle: () => ({}),
})
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'refresh'): void;
}>()
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const onClose = () => {
	_show.value = false
	emits('refresh')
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
	handleChangeStatus()
	computedSumPrice()
}
watch(() => props.show, (val) => {
	//   reloadData()  
})
</script>

<style scoped lang="scss">
.popup-container {
	font-size: 28rpx;
	padding: 30rpx 20rpx 10rpx;
	box-sizing: border-box;
	position: relative;
	height: 100%;
	font-size: 24rpx;

	.popup-header {
		font-size: 32rpx;
		display: flex;
		width: 100%;
		justify-content: center;
		align-items: center;
		margin-bottom: 20rpx;
	}

	.close-btn {
		position: absolute;
		right: 20rpx;
		top: 20rpx;
		color: #999;
	}

	.popup-content {
		.cart-container {
			height: 40vh;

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
							margin-right: 20rpx;
							image {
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

								.price-warp {
									display: flex;
									align-items: center;
									.del {
										margin-left: 10rpx;
										color: #999;
										font-size: 24rpx;
									}
								}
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
}
</style>