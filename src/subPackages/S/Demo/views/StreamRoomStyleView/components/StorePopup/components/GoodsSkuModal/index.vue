<template>
	<!-- 自定义图标 -->
	<van-popup round v-model:show="_show" closeable teleport="body" close-icon="close" position="bottom"
		@close="onClose" :safe-area-inset-bottom='safeBottom' lock-scroll>
		<JLoadingWrapper :show="isLoading">
			<div class="goods-sku-box">
				<div class="goods-content">
					<div class="goods-img">
						<MaskBanner :is-use-type-mask="true"
							:type="tempRef.isPublish == 0?'shelves':curGoodsInfo.availStocks == 0 ? 'stock' : curGoodsInfo.isDeleted == 1 ? 'specDeleted': null"
							v-if="curGoodsInfo.disabled">
						</MaskBanner>
						<img :src="tempRef.path || tempRef.firstImg" @click="handlePreviewImage(0)">
					</div>
					<div class="content-detail">
						<GoodsTitle :state="tempRef"></GoodsTitle>
						<PriceContent :appletProductSpecDTOList='skuList' :is-auto-computed="isAutoComputedPrice"
							price-key="minPrice" :sku-info="curGoodsInfo" />
					</div>
				</div>
				<div class="sku-list">
					<TagBtn type="primary" class="tag-item" @click='handleSkuClick(item)' v-for="item in skuList" 
					:key="item.id" :active='item.id === curSku' :style="customStyleTag">
						{{ item.name }}
					</TagBtn>
				</div>
				<div class="add-cart">
					<div class="add-title">数量</div>
					<div class="add-opt">
						<NumberBox :value="cartNum" :disabledInput="curGoodsInfo.disabled" :max-stock="curGoodsInfo.availStocks"
							@update:value='handleStepChange' :maxSize='curGoodsInfo.upper' />
					</div>
				</div>
				<div class="footer-box">
					<van-button type="default" class="btn" round @click="handleClick"
						:disabled="!cartNum || curGoodsInfo.disabled">去下单</van-button>
				</div>
			</div>
		</JLoadingWrapper>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, reactive, toRef, computed, watch } from "vue"
import { showImagePreview } from 'vant';
import GoodsTitle from "@/components/GoodsTitle.vue"
import NumberBox from "../NumberBox.vue"
import PriceContent from "../PriceContent.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import TagBtn from "../TagBtn/index.vue";
import { goodsDetail } from "@/services/api/product"
import { isObject } from "@/utils/isUtils";
import useCart from "./hooks/useCart";
import JLoadingWrapper from "@/subPackages/S/components/JLoadingWrapper/index.vue";
import type { StyleValue } from "vue";
interface Props {
	isShowInitCartCount: boolean;
	productId?: string;
	show: boolean;
	state: any;
	safeBottom: boolean;
	isAutoComputedPrice: boolean;
	skuId: string | null;
	productIdField?:string;
	isWatchGoods:boolean;
}
const props = withDefaults(defineProps<Props>(), {
	isShowInitCartCount: false,
	show: false,
	safeBottom: true,
	state: () => ({}),
	isAutoComputedPrice: false,
	skuId: null,
	productId: null,
	productIdField:'id',
	isWatchGoods:true
})
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'refresh', info: any): void;
	(e: 'update:skuId', val: string): void;
}>()
const tempRef = ref({ ...props.state })
const { handleSave, cartNum, curSku, curGoodsInfo, skuList } = useCart({ goodsInfo: tempRef,productIdField:props.productIdField,isWatchGoods:props.isWatchGoods })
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
const handleClick = () => {
	handleSave((info: any) => {
		_show.value = false
		emits('refresh', info)
	})
}
const onClose = () => {
	_show.value = false
}
const handlePreviewImage = (index: number) => {
	showImagePreview({
		images: [tempRef.value.path || tempRef.value.firstImg],
		startPosition: index
	})
}
const handleStepChange = (val: number) => {
	cartNum.value = val
}
const handleSkuClick = (val: any) => {
	// if (val.disabled) return
	curSku.value = val.id
	cartNum.value = 1
	emits('update:skuId', curSku.value)
}
const getDetail = async () => {
	try {
		uni.showLoading({
			title: '',
			mask: true
		})
		const res = await goodsDetail(props.productId)
		res[props.productIdField] = res?.id
		tempRef.value = res
	} catch (e) {
		uni.showToast({
			title: `获取失败：${e}`,
			icon: 'none'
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
	font-size: 20rpx;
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

			img {
				width: 100%;
				height: 100%;
				min-width: 160rpx;
				border-radius: 20rpx;
				object-fit: contain;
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
		margin-top: 48rpx;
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
		margin-top: 38rpx;
		width: 100%;
		box-sizing: border-box;

		.btn {
			background: var(--error-color-gradient);
			width: 100%;
			color: #fff;
		}
	}
}
</style>