<template>
	<view class="card-box">
		<view class="image">
			<MaskBanner :is-use-type-mask="true"
				:type="cardInfo.availStocks == 0 ? 'stock' : cardInfo.isPres == 1 ? 'pres' : null"
				v-if="cardInfo.availStocks == 0 || cardInfo.isPres == 1"></MaskBanner>
			<van-image fit="cover" width="100%" height="100%" :src="cardInfo.firstImg" :lazy-load="true" />
		</view>
		<view class="card-content">
			<GoodsTitle :state="cardInfo" />
			<view class="content-opt">
				<PriceContent :price="cardInfo.price" :is-auto-computed="false" />
				<view @click.stop="handleClick" v-if="!cardInfo.purchaseCount">
					<van-button type="primary" size="small" round>购买</van-button>
				</view>
				<NumberBox :value="isNullOrUnDef(cardInfo.purchaseCount) ? 0 : cardInfo.purchaseCount"
					:max-size="cardInfo.upper || 99" :min-size="0" @onStep="handleCartUpdate" v-else></NumberBox>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import GoodsTitle from "../../goodsDetail/components/GoodsTitle.vue"
import NumberBox from "../NumberBox.vue"
import PriceContent from "../PriceContent.vue"
import { userInfoStore } from "@/stores/modules/user";
import MaskBanner from "@/components/MaskBanner/index.vue";
import { isNullOrUnDef } from "@/utils/isUtils";
import { storeToRefs } from "pinia";
import { useCommon } from "@/hooks";
interface Props {
	cardInfo: any;
}
interface OptionUpdate { productId: string, specId: string, number: number };
interface OptionDel { productId: string, specId: string };
const { token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const props = withDefaults(defineProps<Props>(), {
	cardInfo: () => ({})
})
const emits = defineEmits<{
	(e: 'chooseSku', id: string): void;
	(e: 'updateCart', val: OptionUpdate): void;
	(e: 'delCart', val: OptionDel): void;
}>()
const handleClick = () => {
	if (!token.value) {
		jumpToUrl('Login')
		return
	}
	emits('chooseSku', props.cardInfo.id)
}

const handleCartUpdate = (val: number, count: number) => {
	if (count > props.cardInfo.availStocks) {
		uni.showToast({
			title: "库存不足!",
			mask: true,
			icon: "none"
		})
		return
	}
	
	if (count > 0) {
		emits('updateCart', {
			productId: props.cardInfo.id,
			specId: props.cardInfo.specId,
			number: val,
		})
	} else {
		emits('delCart', {
			productId: props.cardInfo.id,
			specId: props.cardInfo.specId,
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
		height: 170rpx;
		// padding-right: 10rpx;
		padding-bottom: 20rpx;
		border-bottom: 2rpx solid #F8F8F8;
		box-sizing: border-box;
		font-size: 28rpx;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: space-between;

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