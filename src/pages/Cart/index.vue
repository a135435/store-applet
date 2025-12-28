<template>
	<view class="cart-box">
		<scroll-view :scroll-y="true" class="cart-container" :refresher-enabled="true"
			@refresherrestore="handleRefreshStore" :refresher-triggered="isOpenRefresh" :refresher-threshold="100"
			@refresherrefresh="handleRefresh" @scrolltolower="handleLoad">
			<view class="cart-list" v-if="supplierCartList.length > 0 && supplierCartList.some(s => s.cartItems && s.cartItems.length > 0)">
				<view class="supplier-group" v-for="supplier in supplierCartList" :key="supplier.supplierStore?.supplierId || 'platform'">
					<!-- 供应商分组头部 -->
					<view class="supplier-header">
						<view class="supplier-check-icon" @click="handleSupplierCheck(supplier)">
							<CheckBox :value="isSupplierCheckedAll(supplier)" 
								checked-color='var(--primary-color)'>
							</CheckBox>
						</view>
						<view class="supplier-name">{{ supplier.name || '平台方' }}</view>
					</view>
					<!-- 供应商下的商品列表 -->
					<van-swipe-cell :right-width="65" v-for="item in supplier.cartItems" :key="item.id">
						<view class="cart-item" :class="{ shelve: item.availStocks == 0 || item.isPublish !== 1 }">
							<view class="check-icon" @click="handleCheck(item)">
								<CheckBox :value="item.isCheck" :disabled='item.disabled'
									checked-color='var(--primary-color)'>
								</CheckBox>
							</view>
							<view class="cart-warp" @click="jumpToUrl('GoodsDetail', { id: item.productId,skuId:item.specId })">
								<view class="goods-img">
									<MaskBanner :is-use-type-mask="true" :custom-style="{borderRadius:'8rpx'}"
										:type="item.isPublish !== 1 ? 'shelves' : item.availStocks == 0 ? 'stock' : item.isSpecDeleted == 1 ? 'specDeleted' : item.isPres == 1 ? 'pres' : null"
										v-if="item.disabled || item.isPres == 1">
									</MaskBanner>
									<image :src="item.path" mode="aspectFill"></image>
								</view>
								<view class="goods-info">
									<GoodsTitle :title="item.productName" :state="item" :is-auto-computed-title="false" :custom-style="{fontSize:'26rpx'}" />
									<view class="sku-name" v-if="item.type == GoodsType.COMMON_GOODS" >{{ item.specName }}</view>
									<view class="info-price">
										<PriceContent :sku-info="item" price-key="minPrice" :price-font-size="36">
										</PriceContent>
										<NumberBox :value="item.count" theme="primary" :disabled-add="item.disabled" :disabled-decrease="item.disabled" :max-stock="item.availStocks" @onStep='handleStepChange($event, item)'
											:maxSize='item.upper'></NumberBox>
									</view>
								</view>
							</view>
						</view>
						<template #right>
							<van-button type="danger" custom-style='height:100%;'
								@click='handleDel({ productId: item.productId, specId: item.specId })'>删除</van-button>
						</template>
					</van-swipe-cell>
				</view>
			</view>
			<view class="empty-box" v-else>
				<van-empty description="购物车为空，快去挑选吧~" :image='cartEmpty' />
				<van-button v-if="!token" custom-style="padding:0 60rpx" round type="primary"
					@click="jumpToUrl('Login')">
					登录查看加购商品
				</van-button>
			</view>
			<LoadLoading :show='!!(loading && token)' :status='loadStatus' />
		</scroll-view>
		<view class="footer-box" v-if="token">
			<!-- <CheckBox :value="isAll" @update:value='handleClickAll' checked-color='var(--primary-color)'>全选</CheckBox> -->
			<div class="footer-content">
				<view class="footer-left">
					<image :src="cartLogo" mode="aspectFit"></image>
					<!-- <view class="footer-text">已选{{ chooseSum }}件</view> -->
					<view class="footer-text">合计</view>
					<view class="footer-price">
						<PriceContent :price="sumPrice" :is-cut="false" />
					</view>
				</view>
				<view class="footer-right"  @click="handleClick">
					{{ btnMap[btnStatus] }}
				</view>
			</div>
		</view>
		<Tabbar />
	</view>
</template>

<script lang="ts" setup>
import { onShow, onLoad } from "@dcloudio/uni-app"
import { ref } from 'vue'
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import NumberBox from "@/pages/Category/components/NumberBox.vue"
import GoodsTitle from "@/components/GoodsTitle.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import CheckBox from "./components/CheckBox.vue"
import LoadLoading from "@/components/LoadLoading/index.vue"
import cartEmpty from '@/static/images/cart/empty.png'
import cartLogo from "@/static/images/cart/logo.png";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { useCartData } from "./hooks"
import { useCommon } from "@/hooks";
import { GoodsType } from "@/enum/goodsTypeEnum"
import { routesMap } from "@/routes/maps"
import { RouteName } from "@/routes/enums/routeNameEnum"
import Tabbar from "@/components/Tabbar/index.vue"
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar"
const { setSelectedTabKey,setTabbarDisplay } = useTabbar()

const { token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const { loading, handleLoad, supplierCartList, reloadData, isOpenRefresh, handleRefresh, handleRefreshStore,
	loadStatus, computedSumPrice, handleDel, sumPrice, chooseSum,
	btnStatus, handleChangeStatus, btnMap, handleDelModal, handleStepChange, handleClick,
	handleSupplierCheckAll, isSupplierCheckedAll } = useCartData({ resetFn: handleReset })
const isAll = ref<boolean>(false)

const handleClickAll = (val: boolean) => {
	supplierCartList.value.forEach(supplier => {
		if (supplier.cartItems) {
			supplier.cartItems.forEach((item: any) => {
				if (!item.disabled) {
					item.isCheck = val
				}
			})
		}
	})
	isAll.value = val
	handleChangeStatus()
	computedSumPrice()
}

const handleCheck = (info: any) => {
	if (info.disabled) {
		return
	}
	// 更新商品选中状态
	supplierCartList.value.forEach(supplier => {
		if (supplier.cartItems) {
			supplier.cartItems.forEach((item: any) => {
				if (item.id === info.id) {
					item.isCheck = !item.isCheck
				}
			})
		}
	})
	// 更新全选状态（检查所有商品是否都被选中）
	const allItems: any[] = []
	supplierCartList.value.forEach(supplier => {
		if (supplier.cartItems) {
			allItems.push(...supplier.cartItems)
		}
	})
	isAll.value = allItems.length > 0 && allItems.every(item => item.isCheck || item.disabled)
	handleChangeStatus()
	computedSumPrice()
}

const handleSupplierCheck = (supplier: any) => {
	const isChecked = isSupplierCheckedAll(supplier)
	handleSupplierCheckAll(supplier, !isChecked)
}

function handleReset() {
	isAll.value = false
}
// watch(()=>token.value,()=>{
//     reloadData()
// })
onShow(() => {
	if (token.value) {
		reloadData()
	}
	setSelectedTabKey(routesMap[RouteName.Cart].path)
	setTabbarDisplay(true)
})


</script>

<style lang="scss" scoped>
@import '@/components/Tabbar/style.scss';
:deep(.van-empty__image){
	width: 520rpx;
	height: 520rpx;
}
.shelve {
	filter: opacity(50%);
}

.cart-box {
	box-sizing: border-box;
	width: 100vw;
    height: calc(100vh - $tabber-height);
	background-color: #F8F8F8;
	display: flex;
	flex-direction: column;
	
	.cart-container {
		padding: 20rpx;
		box-sizing: border-box;
		flex: 1;
		overflow: auto;

		.cart-list {
			box-sizing: border-box;

			.supplier-group {
				margin-bottom: 20rpx;
				border-radius: 24rpx;
				background-color: #fff;

				.supplier-header {
					display: flex;
					align-items: center;
					padding: 24rpx 20rpx;
					.supplier-check-icon {
						display: flex;
						align-items: center;
					}

					.supplier-name {
						height: 48rpx;
						font-family: Source Han Sans CN, Source Han Sans CN;
						font-weight: bold;
						font-size: 32rpx;
						color: #000000;
						font-style: normal;
						text-transform: none;
						line-height: 48rpx;
					}
				}
			}

			.cart-item {
				display: flex;
				align-items: center;
				margin-bottom: 20rpx;

				.check-icon {
					width: 84rpx;
					box-sizing: border-box;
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
						height: 150rpx;
						width: 150rpx;
						margin-right: 20rpx;

						image {
							height: 100%;
							width: 100%;
							border-radius: 8rpx;
						}
					}

					.goods-info {
						box-sizing: border-box;
						font-size: 28rpx;
						flex: 1;
						min-height: 170rpx;
						border-bottom: 3rpx solid #F8F8F8;
						padding-bottom: 20rpx;
						display: flex;
						flex-direction: column;
						justify-content: space-between;
						flex-wrap: wrap;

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
						}

						.sku-name{
							color: #999999;
							font-size: 24rpx
						}

						.info-price {
							display: flex;
							align-items: center;
							justify-content: space-between;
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
		width: 100vw;
		padding: 0 48rpx 48rpx;
		box-sizing: border-box;
		
		.footer-content{
			display: flex;
			align-items: center;
			background-color: #fff;
			border-radius: 66rpx;
			overflow: hidden;
			.footer-left{
				flex: 1;
				display: flex;
				align-items: center;
				padding: 24rpx 15rpx 24rpx 48rpx;
			}
			image{
				margin-right: 24rpx;
				width: 64rpx;
				height: 64rpx;
			}
			.footer-right {
				display: flex;
				font-size: 32rpx;
				display: flex;
				align-items: center;
				justify-content: center;
				background-color: var(--error-color);
				color: #fff;
				width: 192rpx;
				height: 112rpx;
				font-weight: 500;
	
				.footer-text {
					color: #666666;
					padding-top: 8rpx;
					font-size: 32rpx;
	
					// &:nth-child(1) {
					// 	margin-right: 15rpx;
					// }
				}
	
				.footer-price {
					display: flex;
					color:  var(--error-color);
					// margin-right: 15rpx;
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

:deep(.van-empty) {
	padding-bottom: 0;
}
</style>