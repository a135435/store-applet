<template>
	<view class="goods-box">
		<view class="header-bar" :style="customStyle">
			<NavBar title='商品详情' @backEv='handleBack'></NavBar>
		</view>
		<view class="goods-content">
			<swiper class="content-swiper" circular indicator-color='#fff' :indicator-dots="true"
				indicator-active-color='var(--primary-color)' :autoplay="false" :interval="3000">
				<swiper-item v-for="(item, index) in (tempGoodsInfo.appletProductImgDTOList || [])" :key="item.id">
					<view class="swiper-item" @click="handlePreViewImage(index)">
						<image :src="item.path" mode="aspectFill"></image>
					</view>
				</swiper-item>
			</swiper>
			<view class="content-container">
				<BannerContainer custom-style="margin-bottom:20rpx;" :is-show-title="false">
					<view class="content-banner">
						<view class="banner-header">
							<view class="banner-price">
								<PriceContent :state='tempGoodsInfo' :price='goodsPrice' />
								<template  v-if="curType === 'cure'">
									<van-button type="primary" custom-style='margin-right:20rpx;' color='#4be092' size='mini'>2.5元/日</van-button>
									<van-button type="danger" color="#ff6864" size='mini'>用药周期48天</van-button>
								</template>
							</view>
							<view class="sold">
								已售{{ initSaled }}件
							</view>
						</view>
						<view class="banner-desc">
							<GoodsTitle :customStyle="{ 'fontSize': '28rpx' }"
								title='[步长制药]板蓝根120g/20粒[步长制药]板蓝根120g/20粒[步长制药]板蓝根120g/20粒' />
						</view>
						<view class="banner-durp"  v-if="curType === 'store'">
							<van-button type="primary" custom-style='margin-right:20rpx;' color='#4be092' size='mini'>处方药</van-button>
							<text>处方药须凭处方在药师指导下购买和使用</text>
						</view>
						<view class="tag-list" v-if="curType === 'cure'">
							<TagBtn :active="true" custom-style="margin:0 20rpx 20rpx 0;" v-for="item in tagList"
								:key="item.id">
								{{ item.name }}
							</TagBtn>
						</view>
					</view>
				</BannerContainer>
				<template v-if="curType === 'cure'">
					<BannerContainer custom-style="margin-bottom:20rpx;" title="产品列表">
						<ProductList></ProductList>
					</BannerContainer>
					<BannerContainer custom-style="margin-bottom:20rpx;" title="功能">
						<view class="banner-t">
							清热利湿，活血化瘀，补气养血。 增加肝内血液循环，改善肝脏营养，使肝病恢复。清热利湿，活血化瘀，补气养血，增加肝内血液循环，改善肝脏营养，使肝病恢复。
						</view>
					</BannerContainer>
					<BannerContainer custom-style="margin-bottom:20rpx;" title="主治">
						<view class="banner-t">
							感冒伤风
						</view>
					</BannerContainer>
					<BannerContainer custom-style="margin-bottom:20rpx;" title="服用/使用方式">
						<view class="banner-t">
							1日1剂
						</view>
					</BannerContainer>
					<BannerContainer custom-style="margin-bottom:20rpx;" title="适宜人群">
						<view class="banner-t">
							成人
						</view>
					</BannerContainer>
					<BannerContainer custom-style="margin-bottom:20rpx;" title="禁忌人群">
						<view class="banner-t">
							孕妇
						</view>
					</BannerContainer>
					<BannerContainer custom-style="margin-bottom:20rpx;" title="方解/配搭优势">
						<view class="banner-t">
							补气
						</view>
					</BannerContainer>
					<BannerContainer title="套餐描述">
						<view class="info-rich">
							<mp-html :content="tempGoodsInfo.desc" class="ql-editor" v-if="tempGoodsInfo.desc" />
							<van-empty v-else description="暂无商品描述" />
						</view>
					</BannerContainer>
				</template>
				<template v-else>
					<BannerContainer custom-style="margin-bottom:20rpx;" :is-show-line="false" title="药品说明书">
						<MedicinalExplian></MedicinalExplian>
					</BannerContainer>
					<BannerContainer title="详情" :is-show-line="false">
						<view class="info-rich">
							<mp-html :content="tempGoodsInfo.desc" class="ql-editor" v-if="tempGoodsInfo.desc" />
							<van-empty v-else description="暂无商品描述" />
						</view>
					</BannerContainer>
				</template>
			</view>
		</view>
		<view class="footer-box isIPhoneXRegexBottom">
			<template v-if="token">
				<view class="footer-left" @click="jumpToUrl('cart')">
					<view class="share">
						<image src="../../../static/images/common/share.png" mode="aspectFill"></image>
						<view class="share-text">分享</view>
						<button open-type="share" :data-imageUrl="tempGoodsInfo.path || '-'"
							:data-desc="tempGoodsInfo.desc || '-'" :data-title="tempGoodsInfo.frontName"></button>
					</view>
					<view class="share">
						<image src="../../../static/images/common/consult.png" mode="aspectFill"></image>
						<view class="share-text">咨询</view>
						<button open-type="contact"></button>
					</view>
					<view class="cart">
						<view class="cart-tag">{{ tempCartNum }}</view>
						<image class="cart-image" src="../../../static/images/common/cart.png" mode="aspectFill">
						</image>
						<view class="cart-text">购物车</view>
					</view>
				</view>
				<view class="footer-right">
					<view class="btn-store" v-if="curType === 'store'">
						<van-button type="default" custom-style='margin-right: 20rpx;color:var(--primary-color);background:#ecf5ff;' round
							@click="handleModal('cart')"   :disabled="false">加入购物车</van-button>
						<van-button type="primary" round @click="handleModal('shop')"
							:disabled="tempGoodsInfo.isPublish != 1">立即购买</van-button>
					</view>
					<view class="btn-cure" v-else>
						<van-button type="primary" round @click="handleCureCommit" custom-style='width:100%;'
							:disabled="false">提交需求</van-button>
					</view>
				</view>
			</template>
			<view v-else style="display: flex;flex:1;justify-content: flex-end;">
				<van-button type="primary" round block @click="jumpToUrl('login')">
					请先登录
				</van-button>
			</view>
		</view>
	</view>
	<GoodsSkuModal v-model:show="showSku" :state='tempGoodsInfo' v-model:sku="curSku" @getData='handleSave'
		v-model:cartNum='cartNum' />
</template>

<script setup lang="ts">
import { onLoad, onShareAppMessage } from "@dcloudio/uni-app";
import { ref, computed, reactive } from "vue"
import { useGoodsInfo, useCartInfo, useCommon, useCureInfo } from "./hooks"
import NavBar from "./components/NavBar.vue"
import GoodsSkuModal from "./components/GoodsSkuModal/index.vue"
import GoodsTitle from "./components/GoodsTitle.vue"
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import BannerContainer from "@/pages/Home/components/BannerContainer.vue";
import MedicinalExplian from "./components/MedicinalExplian.vue";
import TagBtn from "@/components/TagBtn/index.vue";
import ProductList from "./components/ProductList.vue";
import { userInfoStore } from "@/stores/modules/user";
import "@/static/css/quill.bubble.css"
import "@/static/css/quill.core.css"
import "@/static/css/quill.snow.css"
import { storeToRefs } from "pinia";
type BtnType = 'cart' | 'shop'
const { jumpToUrl, customStyle, handleBack } = useCommon()
const { token, info: userInfo } = storeToRefs(userInfoStore())
const { tempGoodsInfo, goodsPrice, initSaled, changeSku, curSku, showSku, detailId, getDetail } = useGoodsInfo()
const { cartNum, addCart, getCartCount, tempCartNum, handleCartPreOrderAdd } = useCartInfo(tempGoodsInfo, curSku)
const { handleCureCommit, tagList } = useCureInfo()

const curStatus = ref<BtnType>('cart')
//疗法 药品
const curType = ref<'cure' | 'store'>('store')

const handleModal = (type: BtnType) => {
	if (!token.value) {
		return
	}
	curStatus.value = type
	showSku.value = true
}
const handleSave = (data: any) => {
	if (data.price <= 0) {
		uni.showToast({
			title: `商品价格为0，无法${curStatus.value === 'cart' ? '加入购物车' : '下单或开处方'}！`,
			mask: true,
			icon: "none"
		})
		return
	}
	switch (curStatus.value) {
		case 'cart':
			addCart()
			break;
		case 'shop':
			if (tempGoodsInfo.value.isPres === 1 && !userInfo.value.isAuth) {
				uni.showToast({
					title: '您的个人信息还没有认证！',
					mask: true,
					icon: 'none'
				})
				return
			}
			handleCartPreOrderAdd()
			break;
		default:
			break;
	}
}

//分享
onShareAppMessage((res) => {
	const { title, desc, imageUrl } = res.target.dataset
	return {
		title,
		desc: '',
		imageUrl: imageUrl !== '-' ? imageUrl : ''
	}
})

const handlePreViewImage = (current: number) => {
	const urls = tempGoodsInfo.value.appletProductImgDTOList ? tempGoodsInfo.value.appletProductImgDTOList.map(item => item.path) : []
	uni.previewImage({
		urls,
		indicator: 'number',
		current
	})
}
onLoad((options: { id: string }) => {
	detailId.value = options.id
	getDetail()
	if (token.value) {
		getCartCount()
	}
})
</script>

<style scoped lang="scss">
@import '@/static/css/common.scss';

:deep .wx-swiper-dots .wx-swiper-dot {
	width: 40rpx;
	height: 10rpx;
	border-radius: 4rpx;
}

.banner-t {
	font-size: 24rpx;
	color: #666;
}

.goods-box {
	background-color: #f8f8f8;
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

		.content-container {
			padding: 20rpx;

			.content-banner {
				width: 100%;
				box-sizing: border-box;

				.banner-header {
					margin-bottom: 20rpx;
					display: flex;
					align-items: center;
					justify-content: space-between;
					font-size: 24rpx;
					.banner-price {
					    display: flex;
						align-items: center;
					}

					.sold {
						max-width: 400rpx;
						color: #666666;
					}
				}

				.banner-desc {
					display: flex;
					align-items: center;
					margin-bottom: 20rpx
				}
				.banner-durp{
					display: flex;
					align-items: center;
					color: #666;
					font-size: 24rpx;
				}

				.banner-sku {
					margin: 20rpx 0;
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

				.tag-list {
					display: flex;
					flex-wrap: wrap;
				}
			}

			.info-rich {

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
			display: flex;
			align-items: center;

			.cart {
				.cart-image {
					width: 60rpx;
					height: 60rpx;
				}

				.cart-tag {
					box-sizing: border-box;
					border-radius: 50%;
					min-width: 30rpx;
					min-height: 30rpx;
					display: flex;
					align-items: center;
					justify-content: center;
					position: absolute;
					right: -6rpx;
					top: -6rpx;
					background-color: red;
					z-index: 1;
					color: #fff;
					font-size: 18rpx;
				}

				.cart-text {
					color: #666666;
					font-size: 24rpx;
				}
			}

			.share {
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

			.cart,
			.share {
				margin-right: 15rpx;
				display: flex;
				flex-direction: column;
				align-items: center;
				position: relative;
			}

		}

		.footer-right {
			display: flex;
			justify-content: flex-end;
			flex: 1;

			.btn-cure {
				width: 100%;
			}
		}
	}
}

:deep(.ql-editor image) {
	width: 100vw !important;
	display: block;
}
</style>