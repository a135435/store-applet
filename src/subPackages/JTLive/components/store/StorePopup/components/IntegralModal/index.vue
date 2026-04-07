<!--
 * @module components/IntegralModal
 * @description IntegralModal 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * IntegralModal 功能组件
 -->
<template>
	<!-- 自定义图标 -->
	<van-popup round v-model:show="_show" closeable close-icon="close" position="bottom" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<JLoadingWrapper :show="isLoading">
			<view class="goods-sku-box">
				<view class="goods-content">
					<view class="goods-img">
						<MaskBanner :is-use-type-mask="true"
							:type="tempRef.isPublish == 0 ? 'shelves' : curGoodsInfo.availStocks == 0 ? 'stock' : curGoodsInfo.isDeleted == 1 ? 'specDeleted' : null"
							v-if="curGoodsInfo.disabled">
						</MaskBanner>
						<image :src="tempRef.path || tempRef.firstImg" @click="handlePreviewImage(0)" mode="aspectFill">
						</image>
					</view>
					<view class="content-detail">
						<GoodsTitle :state="tempRef" />
						<IntegralContent :sku-info="curGoodsInfo"></IntegralContent>
					</view>
				</view>
				<view class="sku-list">
					<div class="tag-item" @click='handleSkuClick(item)' v-for="item in skuList" :key="item.specId">
						<TagBtn :active='item.id === curSku' type="primary" :custom-style="customStyleTag">
							{{ item.name || item.specName }}
						</TagBtn>
					</div>
				</view>
				<view class="footer-box">
					<van-button type="warning" custom-style='width: 100%;' round @click="handleClick"
						:disabled="!curSku || curGoodsInfo.disabled">立即兑换</van-button>
				</view>
			</view>
		</JLoadingWrapper>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, reactive, toRef, computed, watch, nextTick } from "vue"
import GoodsTitle from "@/components/GoodsTitle.vue"
import IntegralContent from "@/pages/Category/components/IntegralContent.vue"
import MaskBanner from "@/components/MaskBanner/index.vue";
import TagBtn from "../TagBtn/index.vue";
import JLoadingWrapper from "@/components/JLoadingWrapper/index.vue"
import { goodsIntergralDetail } from "@/services/api/S/product"
import { isObject } from "@/utils/isUtils";
import { useIntegral } from "./hooks";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import type { StyleValue } from "vue";

interface Props {
	/**商品id，可通过id重新获取商品数据 */
	productId?: string;
	/**是否显示弹窗 */
	show: boolean;
	/**当前商品数据 */
	state: any;
	/**是否开启底部安全距离 */
	safeBottom: boolean;
	/**规格id 默认选中最低积分规格*/
	skuId: string | null,
}
const props = withDefaults(defineProps<Props>(), {
	productId: null,
	show: false,
	safeBottom: true,
	state: () => ({}),
	skuId: null,
})
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'update:skuId', val: string): void;
	(e: 'refresh', info: any): void;
}>()
const tempRef = ref({ ...props.state })
const { curGoodsInfo, curSku, skuList, handleConfirmOrder, isLoading } = useIntegral({
	goodsInfo: tempRef,
})
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const customStyleTag = computed<StyleValue>(() => {
	return {
		backgroundColor: '#F8F8F8',
		borderRadius: '4px',
		borderColor: '#F8F8F8',
		color: '#000',
	}
})
const handleClick = () => {
	handleConfirmOrder((info: any) => {
		_show.value = false
		emits('refresh', info)
	})
}
const onClose = () => {
	_show.value = false
}
const handlePreviewImage = (index: number) => {
	uni.previewImage({
		urls: [tempRef.value.path || tempRef.value.firstImg],
		current: index
	})
}
const handleSkuClick = (val: any) => {
	console.log(val,'val');
	curSku.value = val.id
	emits('update:skuId', curSku.value)
}
const getDetail = async () => {
	try {
		uni.showLoading({
			title: '加载中...',
			mask: true
		})
		const res = await goodsIntergralDetail(props.productId)
		uni.hideLoading()
		tempRef.value = res
	} catch (e) {
		uni.hideLoading()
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
			width: 80px;
			height: 80px;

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
		display: flex;
		flex-wrap: wrap;
		max-height: 300rpx;
		overflow: auto;

		.tag-item {
			margin: 0 10px 10px 0;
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
	}
}
</style>
