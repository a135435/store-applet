<template>
	<view class="card-box">
		<view class="image">
			<van-image width="100%" height="100%" :src="cardInfo.path" :lazy-load="true" />
		</view>
		<view class="card-content">
			<GoodsTitle tagName='处方药' :showTag='cardInfo.isPres == 1' :title='cardInfo.frontName' />
			<!-- <view class="content-sub-title">{{ cardInfo.desc || '-' }}</view> -->
			<view class="content-opt">
				<PriceContent :state='cardInfo' />
				<template v-if="cardInfo.appletProductSpecDTOList && cardInfo.appletProductSpecDTOList.length && token">
					<view class="shop-btn" @click.stop="() => emits('chooseSku', cardInfo.id)"
						v-if="cardInfo.appletProductSpecDTOList.length > 1">
						<view class="cart-tag" v-if="cardInfo.purchaseCount">{{ isNullOrUnDef(cardInfo.purchaseCount) ? 0 : cardInfo.purchaseCount }}
						</view>
						<van-button type="default" size="small" round
							color='linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)'>选规格</van-button>
					</view>
					<view v-else>
						<image mode="aspectFill" class="add-cart" :src="cartBg" @click.stop="handleCart(1)"
							v-if="!cardInfo.purchaseCount"></image>
						<NumberBox :value="isNullOrUnDef(cardInfo.purchaseCount) ? 0 : cardInfo.purchaseCount"
							:max-size="cardInfo?.appletProductSpecDTOList[0].upper" :min-size="0"
							@onStep="handleCartUpdate" v-else></NumberBox>
					</view>
				</template>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import NumberBox from "../NumberBox.vue"
import cartBg from "@/static/images/category/cartBg.png"
import GoodsTitle from "../../goodsDetail/components/GoodsTitle.vue"
import PriceContent from "../PriceContent.vue"
import { userInfoStore } from "@/stores/modules/user";
import { isNullOrUnDef } from "@/utils/isUtils";
import { storeToRefs } from "pinia";
interface Props {
	cardInfo: any;
}
interface OptionAdd { productId: string, specId: string, isPres: 0 | 1, count: number };
interface OptionUpdate { productId: string, specId: string, number: number };
interface OptionDel { productId: string, specId: string };
const { token } = storeToRefs(userInfoStore())
const props = withDefaults(defineProps<Props>(), {
	cardInfo: () => ({})
})
const emits = defineEmits<{
	(e: 'chooseSku', id: string): void;
	(e: 'addCart', val: OptionAdd): void;
	(e: 'updateCart', val: OptionUpdate): void;
	(e: 'delCart', val: OptionDel): void;
}>()
const handleCart = (count: number) => {
	const curInfo = props.cardInfo?.appletProductSpecDTOList[0]
	if (curInfo.price <= 0) {
		uni.showToast({
			title: "商品价格为0，无法加入购物车！",
			mask: true,
			icon: "none"
		})
		return
	}
	emits('addCart', {
		productId: props.cardInfo.id,
		specId: curInfo.id,
		isPres: props.cardInfo.isPres,
		count,
	})
}

const handleCartUpdate = (val:number,count:number)=>{
	const curInfo = props.cardInfo?.appletProductSpecDTOList[0]
	if(count > 0){
		emits('updateCart', {
			productId: props.cardInfo.id,
			specId: curInfo.id,
			number:val,
		})
	}else{
		emits('delCart', {
			productId: props.cardInfo.id,
			specId: curInfo.id,
		})
	}
}
</script>

<style scoped lang="scss">
.card-box {
	width: 100%;
	display: flex;
	margin-bottom: 20rpx;
	box-sizing: border-box;

	.image {
		width: 150rpx;
		height: 150rpx;
		border-radius: 15rpx;
		margin-right: 10rpx;
	}

	.card-content {
		flex: 1;
		padding-right: 10rpx;
		padding-bottom: 20rpx;
		border-bottom: 2rpx solid #F8F8F8;
		box-sizing: border-box;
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

			}

			.shop-btn {
				position: relative;
				display: flex;

				.cart-tag {
					box-sizing: border-box;
					border-radius: 50%;
					min-width: 30rpx;
					min-height: 30rpx;
					display: flex;
					align-items: center;
					justify-content: center;
					position: absolute;
					right: -4rpx;
					top: -10rpx;
					background-color: red;
					z-index: 1;
					color: #fff;
					font-size: 18rpx;
				}
			}

			.add-cart {
				width: 55rpx;
				height: 55rpx;
			}
		}
	}
}
</style>