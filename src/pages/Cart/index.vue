<template>
	<view class="cart-box">
		<scroll-view :scroll-y="true" class="cart-list" @scrolltolower="handleLoad">
			<van-swipe-cell :right-width="65" v-for="item in cartList" :key="item.id">
				<view class="cart-item">
					<view class="check-icon">
						<CheckBox :value="item.isCheck" :disabled='item.disabled'
							@update:value='handleCheck($event,item.id)' checked-color='#FF4D00'>
						</CheckBox>
					</view>
					<view class="cart-warp" @click="jumpToGoods(item.productId)">
						<view class="goods-img">
							<image :src="item.path" mode="aspectFill" :class="{shelve:item.isPublish!==1}"></image>
						</view>
						<view class="goods-info">
							<GoodsTitle :title='item.productName' tagName='处方药'
								:customStyle='{color:item.isPublish != 1?"#999999":"#000" }'
								:showTag='item.isPres == 1' />
							<view class="info-sku" @click.stop="handleModal(item)">
								<view class="sku-list">
									<view class="sku-item">{{item.specName}}</view>
								</view>
								<view class="drop-icon" v-if="item.specNumber>0">
									<van-icon name="arrow-down" />
								</view>
							</view>
							<view class="info-price" v-if="item.isPublish == 1">
								<PriceContent :price='item.price?item.price / 100 :0' :isAutoComputed='false'>
								</PriceContent>
								<NumberBox :value="item.count" @onStep='handleStepChange($event,item)'
									:maxSize='item.upper'></NumberBox>
							</view>
							<view class="publish" v-else>已下架</view>
						</view>
					</view>
				</view>
				<template #right>
					<van-button type="danger" custom-style='height:100%;'
						@click='handleDelModal({productId:item.productId,specId:item.specId})'>删除</van-button>
				</template>
			</van-swipe-cell>
			<van-empty v-if="!cartList.length" description="购物车为空，快去挑选吧" :image='cartEmpty' />
			<LoadLoading :show='loading' :status='loadStatus' />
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
				<van-button custom-style="padding:0 60rpx" round color="linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)"
					@click="handleClick">
					{{btnMap[btnStatus]}}
				</van-button>
			</view>
		</view>
	</view>
	<GoodsSkuModal :safeBottom='false' :sku='modal.sku' :cartNum='modal.count' @getData='changeCartInfo'
		:productId='modal.productId' v-model:show="showModal" />
	<TipModal v-model:show="showTip" />
</template>
<script lang="ts" setup>
	import { onShow, onPullDownRefresh } from "@dcloudio/uni-app"
	import { ref, computed, watch } from 'vue'
	import PriceContent from "@/pages/Category/components/PriceContent.vue"
	import NumberBox from "@/pages/Category/components/NumberBox.vue"
	import GoodsTitle from "@/pages/Category/goodsDetail/components/GoodsTitle.vue"
	import GoodsSkuModal from "@/pages/Category/goodsDetail/components/GoodsSkuModal/index.vue"
	import CheckBox from "./components/CheckBox.vue"
	import LoadLoading from "@/components/LoadLoading/index.vue"
	import TipModal from "./components/TipModal.vue";
	import cartEmpty from '@/static/images/cart/empty.png'
	import { useCartData } from "./hooks"

	const { loading, getList, handleLoad, cartList, reloadData,
		loadStatus, computedSumPrice, handleDel, handleUpdateNum, changeCartGoods,sumPrice,checkList,btnStatus,handleChangeStatus,btnMap } = useCartData()
	
	//当前购物车数据
	const initParams = {
		productId: null,
		sku: null,
		count: 0,
		cartId: null,
		isPres: null,
	}
	const modal = ref({ ...initParams })
	const showModal = ref<boolean>(false)

	const showTip = ref<boolean>(false)
	const isAll = ref<boolean>(false)
	const chooseSum = computed<number>(() => {
		return cartList.value.filter(item => item.isCheck).length
	})
	
	const handleCheckStatus = ():boolean=>{
		//存在处方药
		const isPres = checkList.value.some(item=>item.isPres === 1)
		//存在非处方药
		const noPres = checkList.value.some(item=>item.isPres !== 1)
		if(isPres&&noPres && btnStatus.value === 'save'){
		   showTip.value = true
           return false
		}
		return true
	}
	//修改购物车信息
	const changeCartInfo = () => {
		const info = {
			productId: modal.value.productId,
			specId: modal.value.sku,
			count: modal.value.count,
			cartId: modal.value.cartId,
			isPres: modal.value.isPres,
		}
		changeCartGoods(info)
	}
	const handleClickAll = (val : boolean) => {
		cartList.value.forEach(item => {
			if (!item.disabled) {
				item.isCheck = val
			}
		})
		isAll.value = val
		handleChangeStatus()
		computedSumPrice()
	}
	const handleCheck = (val : boolean, id : string) => {
		cartList.value.forEach(item => {
			if (item.id === id) {
				item.isCheck = val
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
					handleDel(info,()=>{
						if(!checkList.value.length){
							isAll.value = false
						}else{
							const isAll = cartList.value.every(item => item.isCheck)
							isAll.value = isAll
						}
					})
					console.log('用户点击确定');
				} else if (res.cancel) {
					console.log('用户点击取消');
				}
			}
		});
	}
	//修改购物车商品
	const handleModal = (info : any) => {
		if (info.isPublish != 1) {
			return
		}
		const { productId, specId, count, id, isPres } = info
		modal.value.productId = productId
		modal.value.sku = specId
		modal.value.count = count
		modal.value.cartId = id
		modal.value.isPres = isPres
		showModal.value = true
	}
	const handleClick = () => {
	  if(!handleCheckStatus()){
		return
	  }
	  showTip.value = true
      switch (btnStatus.value) {
		case 'save':
			console.log('结算')
			break;
		case 'drug':
		   console.log('非处方')
		break;
		default:
			break;
	  }
	}
	//修改购物车数量
	const handleStepChange = (count : number, item) => {
		console.log(count, item)
		handleUpdateNum({ specId:item.specId, count,id:item.productId })
	}
	const jumpToGoods = (id : string) => {
		uni.navigateTo({
			url: `/pages/Category/goodsDetail/index?id=${id}`
		})
	}
	//下拉刷新
	onPullDownRefresh(() => {
		reloadData()
	})
	onShow(() => {
		console.log('onshow')
		isAll.value = false
		reloadData()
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

		.cart-list {
			height: 100%;
			box-sizing: border-box;
			border-radius: 30rpx;
			background-color: #fff;
			
			.cart-item {
				padding: 0 20rpx;
				display: flex;
				align-items: center;

				.check-icon {}

				.cart-warp {
					display: flex;
					align-items: center;
					flex: 1;

					.goods-img {
						image {
							margin-right: 20rpx;
							width: 150rpx;
							height: 150rpx;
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