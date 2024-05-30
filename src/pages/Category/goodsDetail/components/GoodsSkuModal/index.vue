<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="goods-sku-box">
			<view class="goods-content">
				<view class="goods-img">
					<MaskBanner :is-use-type-mask="true"
						:type="tempRef.isPublish !== 1 ? 'shelves' : availStocks == 0 ? 'stock' : tempRef.isPres == 1 ? 'pres' : null"
						v-if="tempRef.isPublish !== 1 || availStocks == 0 || tempRef.isPres == 1"></MaskBanner>
					<image :src="tempRef.path || tempRef.firstImg" @click="handlePreViewImage" mode="aspectFill">
					</image>
				</view>
				<view class="content-detail">
					<GoodsTitle :state="tempRef" />
					<PriceContent :appletProductSpecDTOList='tempRef.appletProductSpecDTOList || []'
						:is-auto-computed="isAutoComputedPrice" :price="tempRef.price || 0" />
				</view>
			</view>
			<view class="add-cart">
				<view class="add-title">购物车数量</view>
				<view class="add-opt">
					<NumberBox :value="cartNum" :max-stock="availStocks" @update:value='handleStepChange' :maxSize='cartMax' />
				</view>
			</view>
			<view class="footer-box">
				<van-button v-if="type === 'cart'" type="primary" custom-style='width: 100%;' round
					@click="handleClick(modalType)" :disabled="!cartNum">确定</van-button>
				<view class="store-btn" v-else>
					<view class="btn-box">
						<van-button type="default"
							custom-style='width:100%;margin-right: 20rpx;color:var(--primary-color);background:#ecf5ff;'
							round @click="handleClick('cart')" :disabled="!cartNum">加入购物车</van-button>
					</view>
					<!-- otc直接下单 处方药开放 -->
					<view class="btn-box">
						<van-button type="primary" custom-style='width:100%;' round @click="handleClick('shop')"
							:disabled="!cartNum">{{ tempRef.isPres == 1 ? '开方购买' : "去下单" }}</van-button>
					</view>
				</view>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, reactive, toRef, computed, watch } from "vue"
import GoodsTitle from "../GoodsTitle.vue"
import NumberBox from "@/pages/Category/components/NumberBox.vue"
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import { goodsDetail } from "@/services/api/product"
import { isObject } from "@/utils/isUtils";
import useCart from "./hooks/useCart";
import type { BtnType, OptionAdd } from "./hooks/useCart";
interface Props {
	isShowInitCartCount: boolean;
	productId?: string;
	show: boolean;
	state: any;
	safeBottom: boolean;
	customStyle: string | Object | null;
	isAutoComputedPrice: boolean;
	type: BtnType,
	modalType: BtnType,
	placeOrder:string | null,
}
const props = withDefaults(defineProps<Props>(), {
	isShowInitCartCount: false,
	show: false,
	safeBottom: true,
	state: () => ({}),
	customStyle: () => ({}),
	isAutoComputedPrice: true,
	type: 'cart',
	modalType: 'cart'
})
const _placeOrder = computed(()=>props.placeOrder)
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'refresh'): void;
	(e: 'addCart', info: OptionAdd): void;
}>()
const tempRef = ref({ ...props.state })
const { handleSave, cartNum, cartMax,availStocks } = useCart(tempRef,_placeOrder)
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const handleClick = (type: BtnType) => {
	switch (type) {
		case 'cart':
			handleSave('cart', (info) => {
				emits('addCart', info)
				onClose()
			})
			break;
		case 'shop':
			handleSave('shop', () => {
				onClose()
			})
			break;
		default:
			break;
	}
}
const onClose = () => {
	_show.value = false
	emits('refresh')
}
const handlePreViewImage = () => {
	uni.previewImage({
		urls: [tempRef.value.path || tempRef.value.firstImg],
		current: 0
	})
}
const handleStepChange = (val: number) => {
	cartNum.value = val
}
const getDetail = async () => {
	try {
		uni.showLoading({
			title: "加载中...",
			mask: true
		})
		const res = await goodsDetail(props.productId)
		uni.hideLoading()
		tempRef.value = res
	} catch (e) {
		uni.hideLoading()
		uni.showToast({
			title: `获取失败：${e}`,
			icon: 'none',
			mask: true
		})
	}
}

watch(() => props.state, (newVal) => {
	if (isObject(newVal)) {
		tempRef.value = newVal
	}
}, {
	deep: true,
})

watch(() => props.productId, (newVal) => {
	if (newVal) {
		getDetail()
	}
})
watch(() => props.show, (newVal) => {
	if (newVal && props.isShowInitCartCount) {
		cartNum.value = 1
	}
})
</script>

<style scoped lang="scss">
.goods-sku-box {
	font-size: 28rpx;
	padding: 60rpx 20rpx 10rpx;
	box-sizing: border-box;
	position: relative;
	height: 100%;


	.goods-content {
		margin-top: 30rpx;
		display: flex;
		align-items: center;
		height: 150rpx;

		.goods-img{
			position: relative;
			margin-right: 20rpx;
			box-sizing: border-box;
			width: 150rpx;
			height: 150rpx;
			image {
				width: 100%;
				height: 100%;
				border-radius: 20rpx;
			}
		}

		.content-detail {
			height: 100%;
			display: flex;
			flex-direction: column;
			justify-content: space-between;
		}
	}


	.add-cart {
		margin-top: 30rpx;
		display: flex;
		align-items: center;
		justify-content: space-between;

		.add-title {}

		.add-opt {}
	}

	.footer-box {
		margin-top: 100rpx;
		width: 100%;
		box-sizing: border-box;
		padding: 0 20rpx 20rpx;

		.store-btn {
			display: flex;
			justify-content: space-between;

			.btn-box {
				width: 48%;
			}
		}
	}
}
</style>