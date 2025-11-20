<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="goods-sku-box">
			<view class="goods-content">
				<view class="goods-img">
					<MaskBanner :is-use-type-mask="true" :custom-style="{ borderRadius: '8rpx' }"
						:type="tempRef.isPublish !== 1 ? 'shelves' : curGoodsInfo.availStocks == 0 ? 'stock' : curGoodsInfo.isDeleted == 1 ? 'specDeleted' : tempRef.isPres == 1 ? 'pres' : null"
						v-if="tempRef.isPublish !== 1 || curGoodsInfo.disabled || tempRef.isPres == 1">
					</MaskBanner>
					<image :src="tempRef.path || tempRef.firstImg" @click="handlePreViewImage(0)" mode="aspectFill">
					</image>
				</view>
				<view class="content-detail">
					<GoodsTitle :state="tempRef" />
					<PriceContent :appletProductSpecDTOList='skuList' :is-auto-computed="isAutoComputedPrice"
						price-key="minPrice" :sku-info="curGoodsInfo" />
				</view>
			</view>
			<view class="sku-list" v-if="tempRef.type == GoodsType.COMMON_GOODS">
				<!-- <view class="tag-item" @click='handleSkuClick(item)' v-for="item in skuList" :key="item.id">
					<TagBtn :active='item.id === curSku' type="danger" :custom-style="[customStyleTag]">
						{{ item.name }}
					</TagBtn>
				</view> -->
				<view class="spec-group" v-for="(group, groupIndex) in SpecAttrList" :key="groupIndex">
					<view class="spec-title">{{ group.attributeName }}</view>
					<view class="spec-options">
						<view class="spec-option"
							:class="{ 'spec-option-active': specValue.id === selectedSpecIds[Object.keys(selectedSpecIds)[groupIndex]] }"
							@click='handleSkuClick(specValue, Object.keys(selectedSpecIds)[groupIndex])'
							v-for="(specValue, valueIndex) in group.specValue" :key="valueIndex">
							{{ specValue.attributeValue }}
						</view>
					</view>
				</view>
			</view>
			<view class="add-cart">
				<view class="add-title">数量</view>
				<view class="add-opt">
					<NumberBox :value="cartNum" :disabled-input="false" :max-stock="curGoodsInfo.availStocks"
						@update:value='handleStepChange' :maxSize='curGoodsInfo.upper' />
				</view>
			</view>
			<view class="footer-box">
				<van-button v-if="type === 'cart'" type="warning" custom-style='width: 100%;' round
					@click="handleClick(modalType)" :disabled="!cartNum">确定</van-button>
				<view class="store-btn" v-if="type === 'shop'">
					<view class="btn-box" v-if="tempRef.isVirtual != 1">
						<van-button type="primary" custom-style='color:#fff;background:#FFCD02;width:100%;' round
							@click="handleClick('cart')" :disabled="!cartNum || !curSku">加入购物车</van-button>
					</view>
					<!-- otc直接下单 处方药开放 -->
					<view class="btn-box">
						<van-button type="warning" custom-style='width:100%;' round @click="handleClick('shop')"
							:disabled="!cartNum || !curSku">{{ tempRef.isPres == 1 ? '开方购买' : "去下单" }}</van-button>
					</view>
				</view>
			</view>
		</view>
	</van-popup>
	<ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
</template>

<script setup lang="ts">
import { ref, reactive, toRef, computed, watch } from "vue"
import { storeToRefs } from "pinia";
import { systemStore } from "@/stores/modules/system";
import GoodsTitle from "@/components/GoodsTitle.vue"
import ToastBanner from "@/components/ToastBanner/index.vue";
import NumberBox from "@/pages/Category/components/NumberBox.vue"
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import TagBtn from "@/components/TagBtn/index.vue";
import { goodsDetail } from "@/services/api/product"
import { isObject } from "@/utils/isUtils";
import useCart from "./hooks/useCart";
import type { BtnType, OptionAdd } from "./hooks/useCart";
import type { StyleValue } from "vue";
import { GoodsType } from "@/enum/goodsTypeEnum";

interface Props {
	isShowInitCartCount: boolean;
	productId?: string;
	show: boolean;
	state: any;
	safeBottom: boolean;
	customStyle: string | Object | null;
	isAutoComputedPrice: boolean;
	//底部按钮类型
	type: BtnType,
	//提交类型
	modalType: BtnType,
	placeOrder: string | null,
	skuId: string | null,
}
const props = withDefaults(defineProps<Props>(), {
	isShowInitCartCount: false,
	show: false,
	safeBottom: true,
	state: () => ({}),
	customStyle: () => ({}),
	isAutoComputedPrice: false,
	type: 'cart',
	modalType: 'cart',
	skuId: null,
})
const _placeOrder = computed(() => props.placeOrder)
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'refresh'): void;
	(e: 'addCart', info: OptionAdd): void;
	(e: 'update:skuId', val: string): void;
}>()
const tempRef = ref({ ...props.state })
const { getIsShowPrice } = storeToRefs(systemStore());
const { handleSave, cartNum, curSku, curGoodsInfo, skuList, messageRef, SpecAttrList, selectedSpecIds, handleSelectedSpecIds } = useCart({ goodsInfo: tempRef, placeOrder: _placeOrder, isUseCustomToast: true })
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const customStyleTag = computed<StyleValue>(() => {
	return {
		backgroundColor: '#F8F8F8',
		borderRadius: '8rpx',
		borderColor: 'transparent',
		color: '#000',
	}
})
const handleClick = (type: BtnType) => {
	// 检查会员购买权限
    if (!getIsShowPrice.value) {
      uni.showToast({
        title: "仅支持会员购买!",
        icon: "none",
      });
      return;
    }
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
const handlePreViewImage = (index: number = 0) => {
	uni.previewImage({
		urls: [tempRef.value.path || tempRef.value.firstImg],
		current: index
	})
}
const handleStepChange = (val: number) => {
	cartNum.value = val
}
const handleSkuClick = (val: any,key:string) => {
	// if (val.disabled) return
	// curSku.value = val.id
	handleSelectedSpecIds(val,key)
	cartNum.value = 1
	emits('update:skuId', curSku.value)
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
				border-radius: 8rpx;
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
		// display: flex;
		// flex-wrap: wrap;
		max-height: 600rpx;
		overflow: auto;
		padding: 10rpx;

		.tag-item {
			margin: 0 20rpx 20rpx 0;
		}

		.spec-group {
			margin-bottom: 40rpx;

			.spec-title {
				font-size: 28rpx;
				font-weight: 600;
				color: #333;
				margin-bottom: 24rpx;
				position: relative;
				padding-left: 24rpx;

				&::before {
					content: '';
					position: absolute;
					left: 0;
					top: 50%;
					transform: translateY(-50%);
					width: 6rpx;
					height: 28rpx;
					background-color: #ff4444;
					border-radius: 4rpx;
				}
			}

			.spec-options {
				display: flex;
				flex-wrap: wrap;
				gap: 20rpx;

				.spec-option {
					padding: 16rpx 32rpx;
					box-sizing: border-box;
					border-radius: 8rpx;
					background-color: #f8f8f8;
					color: #333;
					font-size: 28rpx;
					transition: all 0.2s ease;
					min-width: 134rpx;
					text-align: center;

					&:hover {
						border-color: #ff4444;
					}

					&.spec-option-active {
						// border: 1px solid #ff4444;
						background-color: #FFEDED;
						color: #ff4444;
						/** 边框不占宽高 */
						box-shadow: 0 0 0 1px #ff4444;
					}
				}
			}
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
			gap: 20rpx;
			display: flex;
			justify-content: space-between;

			.btn-box {
				flex: 1;
			}
		}
	}
}
</style>