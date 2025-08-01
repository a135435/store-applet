<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll @before-enter="hiddenTabbar(true)"
		@leave="hiddenTabbar(false)">
		<view class="goods-sku-box" :style="customStyle">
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
					<IntegralContent :sku-info="curGoodsInfo" v-if="!isNotInIntegral"></IntegralContent>
					<view v-else style="color:red">该规格暂未开放兑换</view>
				</view>
			</view>
			<view class="sku-list">
				<!-- <view class="tag-item" @click='handleSkuClick(item)'
					v-for="item in skuList" :key="item.specId">
					<TagBtn :active='item.id === curSku' type="danger" :custom-style="customStyleTag">
						{{ item.name || item.specName }}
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
			<view class="footer-box">
				<van-button type="warning" custom-style='width: 100%;' round @click="handleClick"
						:disabled="!curSku || curGoodsInfo.disabled">{{ isNotInIntegral ? '该规格暂未开放兑换' : '立即兑换' }}</van-button>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, reactive, toRef, computed, watch, nextTick } from "vue"
import GoodsTitle from "@/components/GoodsTitle.vue"
import IntegralContent from "@/pages/Category/components/IntegralContent.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import TagBtn from "@/components/TagBtn/index.vue";
import { pointProductDetail } from "@/services/api/product"
import { isObject } from "@/utils/isUtils";
import { useIntegral } from "./hooks";
import type { StyleValue } from "vue";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";

interface Props {
	/**商品id，可通过id重新获取商品数据 */
	productId?: string;
	/**是否显示弹窗 */
	show: boolean;
	/**当前商品数据 */
	state: any;
	/**是否开启底部安全距离 */
	safeBottom: boolean;
	customStyle: string | Object | null;
	/**规格id 默认选中最低积分规格*/
	skuId: string | null,
}

const deviceInfo = wx.getDeviceInfo()

const { setTabbarDisplay } = useTabbar()
const props = withDefaults(defineProps<Props>(), {
	productId: null,
	show: false,
	safeBottom: true,
	state: () => ({}),
	customStyle: () => ({}),
	skuId: null,
})
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'update:skuId', val: string): void;
}>()
const tempRef = ref({ ...props.state })
const { curGoodsInfo, curSku, skuList, handleConfirmOrder, SpecAttrList, cartNum, selectedSpecIds, handleSelectedSpecIds, isNotInIntegral } = useIntegral({
	goodsInfo: tempRef,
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
const handleClick = () => {
	if (isNotInIntegral.value) {
		uni.showToast({
			title: '当前规格暂未开放兑换',
			icon: 'none',
			mask: true,
		})
		return
	}
	handleConfirmOrder(() => {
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
const handleSkuClick = (val: any, key: string) => {
	// curSku.value = val.id
	cartNum.value = 1
	handleSelectedSpecIds(val, key)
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
watch(() => props.skuId, (newVal) => {
	if (newVal) {
		curSku.value = newVal
	}
})
function hiddenTabbar(isHidden: boolean) {
	setTabbarDisplay(!isHidden)
	// if(deviceInfo.platform.toLocaleLowerCase() == 'ios'){
	// 	setTabbarDisplay(!isHidden)
	// }
}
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
			display: flex;
			justify-content: space-between;

			.btn-box {
				width: 340rpx;
			}
		}
	}
}
</style>