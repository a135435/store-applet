<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="popup-container">
			<view class="popup-header">购物车</view>
			<view class="clear-btn" @click="handleClearCart">清空购物车</view>
			<view class="popup-content">
				<scroll-view :scroll-y="true" class="cart-container" @scrolltolower="handleLoad">
					<view class="cart-list" v-if="cartList.length">
						<view class="cart-item" v-for="item in cartList" :key="item.id"
							:class="{ shelve: item.availStocks == 0 || item.isPublish !== 1 }">
							<view class="check-icon" @click="handleCheck(item)">
								<CheckBox :value="item.isCheck" :disabled='item.disabled'
									checked-color='var(--primary-color)'>
								</CheckBox>
							</view>
							<view class="cart-warp">
								<view class="goods-img">
									<MaskBanner :is-use-type-mask="true"
										:type="item.isPublish !== 1 ? 'shelves' : item.availStocks == 0 ? 'stock' : item.isSpecDeleted == 1 ? 'specDeleted' : item.isPres == 1 ? 'pres' : null"
										v-if="item.disabled || item.isPres == 1">
									</MaskBanner>
									<image :src="item.path" mode="aspectFill"></image>
								</view>
								<view class="goods-info">
									<GoodsTitle :title="item.productName" :state="item"
										:is-auto-computed-title="false"
										:custom-style="{ fontSize: '26rpx' }" />
									<view class="sku-name" v-if="item.type == GoodsType.COMMON_GOODS">{{ item.specName
										}}</view>
									<view class="info-price">
										<view class="price-warp">
											<PriceContent :sku-info="item" price-key="minPrice" :price-font-size="36">
											</PriceContent>
											<view class="del"
												@click="handleDel({ productId: item.productId, specId: item.specId })">
												删除</view>
										</view>
										<NumberBox :value="item.count" :disabled-add="item.disabled" :disabled-decrease="item.disabled" :disabled-input="true" :max-stock="item.availStocks"
											@onStep='handleStepChange($event, item)' :maxSize='item.upper'></NumberBox>
									</view>
								</view>
							</view>
						</view>
					</view>
					<view class="empty-box" v-else>
						<van-empty description="" :image='cartEmpty' />
					</view>
					<LoadLoading :show='loading' :status='loadStatus' />
				</scroll-view>
				<view class="footer-box">
					<view class="footer-right">
						<view class="footer-text">合计</view>
						<view class="footer-price">
							<text class="price-icon">￥</text>
							<text class="price-warp">
								{{ sumPrice.toFixed(2) }}
							</text>
						</view>
					</view>
					<view class="footer-btn">
						<van-button custom-style="padding:0 60rpx;width:100%;" round
							color="var(--primary-color-gradient)" @click="handleClick">
							{{ btnMap[btnStatus] }}
						</van-button>
					</view>
				</view>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, computed, watch, type StyleValue } from "vue"
import GoodsTitle from "../GoodsTitle.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import CheckBox from "@/pages/Cart/components/CheckBox.vue"
import NumberBox from "@/pages/Category/components/NumberBox.vue"
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import cartEmpty from '@/static/images/cart/empty.png'
import LoadLoading from "@/components/LoadLoading/index.vue";
import useCartData from "@/pages/Cart/hooks/useCartData";
import { useCommon } from "@/hooks";
import { GoodsType } from "@/enum/goodsTypeEnum";
interface Props {
	show: boolean;
	safeBottom: boolean;
	customStyle: StyleValue;
	placeOrder: any;
}
const props = withDefaults(defineProps<Props>(), {
	show: false,
	safeBottom: true,
	customStyle: () => ({}),
	placeOrder: null
})
const _placeOrder = computed(() => props.placeOrder)
const { loading, handleLoad, cartList, reloadData, handleStepChange,
	loadStatus, computedSumPrice, sumPrice, btnStatus, handleChangeStatus,
	btnMap, handleClick, handleDelModal, handleClearCart, handleDel } = useCartData({ placeOrder: _placeOrder })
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
	if (info.disabled) {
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
	if (props.show) {
		reloadData()
	}
})
</script>

<style scoped lang="scss">
.shelve {
	filter: opacity(50%);
}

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

	.clear-btn {
		position: absolute;
		right: 20rpx;
		top: 30rpx;
		color: #999;
		font-size: 32rpx;
	}

	.popup-content {
		.cart-container {
			height: 50vh;

			.cart-list {
				// height: 100%;
				box-sizing: border-box;
				border-radius: 30rpx;
				background-color: #fff;

				.cart-item {
					display: flex;
					align-items: center;
					margin-bottom: 20rpx;

					.check-icon {
						height: 150rpx;
						padding-left: 20rpx;
						display: flex;
						align-items: center;
					}

					.cart-warp {
						display: flex;
						margin-right: 20rpx;
						flex: 1;

						.goods-img {
							position: relative;
							margin-right: 20rpx;
							height: 150rpx;

							image {
								width: 150rpx;
								height: 100%;
								border-radius: 8rpx;
							}
						}


						.goods-info {
							min-height: 170rpx;
							box-sizing: border-box;
							font-size: 28rpx;
							flex: 1;
							border-bottom: 3rpx solid #F8F8F8;
							padding-bottom: 20rpx;
							display: flex;
							flex-direction: column;
							justify-content: space-between;

							.sku-name {
								color: #999999;
								font-size: 24rpx
							}

							.info-price {
								display: flex;
								align-items: center;
								justify-content: space-between;
								flex-wrap: wrap;

								.price-warp {
									display: flex;
									align-items: center;

									.del {
										margin-left: 8rpx;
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
			width: 100%;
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
					color: var(--primary-color);
					margin-right: 15rpx;

					.price-icon {
						padding-top: 8rpx;
						margin-right: 6rpx;
					}

					.price-warp {
						font-size: 32rpx;
					}
				}
			}

			.footer-btn {
				flex: 1;
				margin-left: 20rpx;
			}
		}
	}
}
</style>