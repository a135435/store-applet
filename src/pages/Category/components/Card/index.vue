<template>
	<view class="card-box">
		<view class="image">
			<MaskBanner :is-use-type-mask="true" :custom-style="{borderRadius: '8rpx'}"
				:type="totalStock == 0 ? 'stock' : cardInfo.isPres == 1 ? 'pres' : null"
				v-if="totalStock == 0 || cardInfo.isPres == 1">
			</MaskBanner>
			<van-image fit="cover" :lazy-load="true" width="100%" height="100%" :src="cardInfo.firstImg" />
		</view>
		<view class="card-content">
			<GoodsTitle :state="cardInfo" :custom-style="{ fontSize: '26rpx' }" />
			<view class="content-opt">
				<IntegralContent :numFontSize="36" :skuInfo="minSkuInfo"
					v-if="existIntegral == GoodsExistIntegralEnum.Exist">
				</IntegralContent>
				<PriceContent v-else :sku-info="minSkuInfo" price-key="minPrice" :price-font-size="36" />
				<!-- <PriceContent v-else :sku-info="minSkuInfo" price-key="minPrice" :is-suffix="cardInfo.type == GoodsType.COMMON_GOODS
					&& (cardInfo.appletProductSpecDTOList && cardInfo.appletProductSpecDTOList.length > 1)" :price-font-size="36" /> -->
				<template v-if="existIntegral == GoodsExistIntegralEnum.Exist">
					<view @click.stop="handleClick">
						<van-button type="danger" size="small" round>兑换</van-button>
					</view>
				</template>
				<template v-else-if="storeQuality == StoreQualityEnum.public || isBindGroup">
					<template v-if="cardInfo.type == GoodsType.COMMON_GOODS">
						<view @click.stop="handleClick">
							<van-button type="danger" size="small" round>购买</van-button>
						</view>
					</template>
					<template v-else>
						<view @click.stop="handleClick" v-if="!cardInfo.purchaseCount">
							<van-button type="danger" size="small" round>购买</van-button>
						</view>
						<NumberBox :value="isNullOrUnDef(cardInfo.purchaseCount) ? 0 : cardInfo.purchaseCount"
							:max-size="minSkuInfo.upper" :min-size="0" :max-stock="minSkuInfo.availStocks"
							@onStep="handleCartUpdate" v-else></NumberBox>
					</template>
				</template>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { computed, watch, ref } from "vue";
import GoodsTitle from "../../goodsDetail/components/GoodsTitle.vue"
import IntegralContent from "../IntegralContent.vue"
import NumberBox from "../NumberBox.vue"
import PriceContent from "../PriceContent.vue"
import { userInfoStore } from "@/stores/modules/user";
import { systemStore } from "@/stores/modules/system";
import MaskBanner from "@/components/MaskBanner/index.vue";
import { isNullOrUnDef } from "@/utils/isUtils";
import { StoreQualityEnum } from "@/enum/storeNamesEnum";
import { GoodsType, GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { contrastMinPriceSku, filterSkuMinIntegral } from "@/utils/commonUtils";
import { storeToRefs } from "pinia";
import { useCommon } from "@/hooks";
interface Props {
	cardInfo: any;
	existIntegral: GoodsExistIntegralType;
}
interface OptionUpdate { productId: string, specId: string, number: number };
interface OptionDel { productId: string, specId: string };
const { token, isBindGroup } = storeToRefs(userInfoStore())
const { storeQuality } = storeToRefs(systemStore())
const { jumpToUrl } = useCommon()
const props = withDefaults(defineProps<Props>(), {
	cardInfo: () => ({}),
	existIntegral: 0
})
const emits = defineEmits<{
	(e: 'chooseSku', id: string): void;
	(e: 'updateCart', val: OptionUpdate): void;
	(e: 'delCart', val: OptionDel): void;
}>()
const normalMaxSize = ref<number>(0);
const skuList = computed<any[]>(() => {
	let list = []
	if (props.existIntegral == GoodsExistIntegralEnum.Exist) {
		list = props.cardInfo?.appletPointSpecDTOS || []
	} else {
		list = props.cardInfo?.appletProductSpecDTOList || []
	}
	return list
});

//最小规格数据
const minSkuInfo = computed(() => {
	let info: any = {}
	if (props.existIntegral == GoodsExistIntegralEnum.Exist) {
		info = filterSkuMinIntegral(skuList.value)
	} else {
		info = contrastMinPriceSku(skuList.value)
	}
	return {
		...info,
		price: info?.price || 0,
		minPrice: info?.minPrice || 0,
		exchangePrice: info?.exchangePrice || 0,
		upper: info.upper || normalMaxSize.value,
		availStocks: info.availStocks || 0
	}
})
//获取总库存数量
const totalStock = computed(() => {
	return skuList.value.reduce((pre, cur) => {
		return pre + (cur.availStocks || 0);
	}, 0);
})

const handleClick = () => {
	if (!token.value) {
		jumpToUrl('Login')
		return
	}
	emits('chooseSku', props.cardInfo.id || props.cardInfo.productId)
}
const handleCartUpdate = (val: number, count: number) => {
	if (count > 0) {
		emits('updateCart', {
			productId: props.cardInfo.id,
			specId: minSkuInfo.value?.id,
			number: val,
		})
	} else {
		emits('delCart', {
			productId: props.cardInfo.id,
			specId: minSkuInfo.value?.id,
		})
	}
}
</script>

<style scoped lang="scss">
.card-box {
	width: 100%;
	display: flex;
	margin-bottom: 24rpx;
	box-sizing: border-box;

	.image {
		position: relative;
		width: 150rpx;
		height: 150rpx;
		margin-right: 16rpx;
	}

	.card-content {
		flex: 1;
		// min-height: 150rpx;
		padding-bottom: 20rpx;
		border-bottom: 2rpx solid #F8F8F8;
		box-sizing: border-box;
		font-size: 28rpx;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: space-between;

		.content-opt {
			margin-top: 8rpx;
			display: flex;
			justify-content: space-between;
			align-items: center;
		}
	}
}
</style>