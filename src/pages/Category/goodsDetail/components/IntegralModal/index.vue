<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="goods-sku-box">
			<view class="goods-content">
				<view class="goods-img">
					<MaskBanner :is-use-type-mask="true"
						:type="curGoodsInfo.availStocks == 0 ? 'stock' : curGoodsInfo.isDeleted == 1 ? 'specDeleted' : null"
						v-if="curGoodsInfo.disabled">
					</MaskBanner>
					<image :src="tempRef.path || tempRef.firstImg" @click="handlePreViewImage(0)" mode="aspectFill">
					</image>
				</view>
				<view class="content-detail">
					<GoodsTitle :state="tempRef" />
				    <IntegralContent :sku-info="curGoodsInfo"></IntegralContent>
				</view>
			</view>
			<view class="sku-list">
				<view class="tag-item" @click='handleSkuClick(item)'
					v-for="item in skuList" :key="item.specId">
					<TagBtn :active='item.id === curSku' :custom-style="customStyleTag">
						{{ item.name || item.specName }}
					</TagBtn>
				</view>
			</view>
			<view class="footer-box">
				<van-button type="primary" custom-style='width: 100%;' round
					@click="handleClick" :disabled="!cartNum || !curSku">立即兑换</van-button>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, reactive, toRef, computed, watch } from "vue"
import GoodsTitle from "../GoodsTitle.vue"
import IntegralContent from "@/pages/Category/components/IntegralContent.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import TagBtn from "@/components/TagBtn/index.vue";
import { pointProductDetail } from "@/services/api/product"
import { isObject } from "@/utils/isUtils";
import {useIntegral} from "./hooks";
import type { StyleValue } from "vue";
interface Props {
	isShowInitCartCount: boolean;
	productId?: string;
	show: boolean;
	state: any;
	safeBottom: boolean;
	customStyle: string | Object | null;
	placeOrder: string | null,
	skuId: string | null,
}
const props = withDefaults(defineProps<Props>(), {
	isShowInitCartCount: false,
	productId:null,
	show: false,
	safeBottom: true,
	state: () => ({}),
	customStyle: () => ({}),
	placeOrder: null,
	skuId: null,
})
const _placeOrder = computed(() => props.placeOrder)
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'update:skuId', val: string): void;
}>()
const tempRef = ref({ ...props.state })
const { curGoodsInfo, curSku, skuList, cartNum,handleConfirmOrder } = useIntegral({
	goodsInfo:tempRef,
	placeOrder:_placeOrder
})
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const customStyleTag = computed<StyleValue>(() => {
	return {
		backgroundColor: '#F8F8F8',
		borderRadius: '8rpx',
		borderColor: '#F8F8F8',
		color: '#000',
	}
})
const handleClick = ()=>{
	handleConfirmOrder(()=>{
		_show.value = false
	})
}
const onClose = () => {
	_show.value = false
}
const handlePreViewImage = (index: number = 0) => {
	uni.previewImage({
		urls: [tempRef.value.path || tempRef.value.firstImg],
		current: index
	})
}
const handleSkuClick = (val: any) => {
	curSku.value = val.id
	emits('update:skuId', curSku.value)
}
const getDetail = async () => {
	try {
		uni.showLoading({
			title: "加载中...",
			mask: true
		})
		const res = await pointProductDetail(props.productId)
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
	if (newVal) {
		if (props.isShowInitCartCount) {
			cartNum.value = 1
		}
	}
})
watch(() => props.skuId, (newVal) => {
	if (newVal) {
		curSku.value = newVal
	}
})
</script>

<style scoped lang="scss">
.shelve {
	filter: opacity(50%);
}

.goods-sku-box {
	font-size: 28rpx;
	padding: 60rpx 24rpx 24rpx;
	box-sizing: border-box;
	position: relative;
	height: 100%;


	.goods-content {
		margin-top: 30rpx;
		display: flex;
		align-items: center;

		.goods-img {
			position: relative;
			margin-right: 20rpx;
			box-sizing: border-box;
			width: 160rpx;
			height: 160rpx;

			image {
				width: 100%;
				height: 100%;
				min-width: 160rpx;
				border-radius: 20rpx;
			}
		}

		.content-detail {
			height: 160rpx;
			display: flex;
			flex-direction: column;
			justify-content: space-between;
		}
	}

	.sku-list {
		margin-top: 20rpx;
		display: flex;
		flex-wrap: wrap;
		max-height: 300rpx;
		overflow: auto;

		.tag-item {
			margin: 0 20rpx 20rpx 0;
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
		margin-top: 76rpx;
		width: 100%;
		box-sizing: border-box;

		.store-btn {
			display: flex;
			justify-content: space-between;

			.btn-box {
				width: 340rpx;
			}
		}
	}
}
</style>