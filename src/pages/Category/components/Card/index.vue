<template>
	<view class="card-box">
		<view class="image">
			<MaskBanner :is-use-type-mask="true"
								 :type="cardInfo.availStocks == 0?'stock':cardInfo.isPres == 1?'pres':null"
								  v-if="cardInfo.availStocks == 0 || cardInfo.isPres == 1"></MaskBanner>
			<van-image width="100%" height="100%" :src="cardInfo.firstImg" :lazy-load="true" />
		</view>
		<view class="card-content">
			<GoodsTitle :state="cardInfo" />
			<view class="content-opt">
				<PriceContent :price="cardInfo.price" :is-auto-computed="false" />
				<view @click.stop="() => emits('chooseSku', cardInfo.id)">
					<van-button type="primary" size="small" round>购买</van-button>
				</view>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import GoodsTitle from "../../goodsDetail/components/GoodsTitle.vue"
import PriceContent from "../PriceContent.vue"
import { userInfoStore } from "@/stores/modules/user";
import MaskBanner from "@/components/MaskBanner/index.vue";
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
		position: relative;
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
		}
	}
}
</style>