<template>
	<view class="card-box">
		<view class="image">
			<van-image width="100%" height="100%" :src="cardInfo.path" />
		</view>
		<!-- <image mode="aspectFill" class="image" :src="cardInfo.path"></image> -->
		<view class="card-content">
			<GoodsTitle tagName='处方药' :showTag='cardInfo.isPres == 1' :title='cardInfo.frontName' />
			<view class="content-sub-title">{{cardInfo.desc || '-'}}</view>
			<view class="content-opt">
				<PriceContent :state='cardInfo' />
				<template v-if="cardInfo.appletProductSpecDTOList && cardInfo.appletProductSpecDTOList.length">
					<view class="shop-btn" v-if="cardInfo.appletProductSpecDTOList.length>1"
						@click.stop="()=>emits('chooseSku',cardInfo.id)">
						选规格</view>
					<view v-else>
						<image mode="aspectFill" class="add-cart" :src="cartBg" @click.stop="handleCart"
							v-if="!showCart"></image>
						<NumberBox v-model:value="cardNum" v-else></NumberBox>
					</view>
				</template>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
	import { ref, watch } from "vue";
	import NumberBox from "../NumberBox.vue"
	import cartBg from "@/static/images/category/cartBg.png"
	import GoodsTitle from "../../goodsDetail/components/GoodsTitle.vue"
	import PriceContent from "../PriceContent.vue"
	interface Props {
		cardInfo : any;
	}
	const props = withDefaults(defineProps<Props>(), {
		cardInfo: () => ({})
	})
	const emits = defineEmits<{
		(e : 'chooseSku', id : string) : void;
	}>()
	const cardNum = ref<number>(0)
	const showCart = ref<boolean>(false)
	const handleCart = () => {
		showCart.value = true
	}
</script>

<style scoped lang="scss">
	:deep .van-image .image-class {
		border-radius: 15rpx;
	}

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