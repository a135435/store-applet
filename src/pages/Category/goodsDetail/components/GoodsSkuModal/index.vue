<template>
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="goods-sku-box">
			<view class="popup-header">选择商品规格</view>
			<view class="goods-content">
				<image @click="handlePic([])" :src="tempVal.curInfo.path" mode="aspectFill"></image>
				<view class="content-detail">
					<GoodsTitle tagName='处方药' :showTag='state.isPres == 1' :title='state.frontName' />
					<PriceContent :price='tempVal.curInfo.price' :isAutoComputed='isAuto' :state='state' />
				</view>
			</view>
			<view class="sku-box">
				<view class="sku-title">规格</view>
				<view class="sku-list">
					<view class="tag-item" @click='handleClick(item.id)'
						v-for="item in (state.appletProductSpecDTOList||[])" :key="item.id">
						<SkuTag :title='item.name' :active='item.id === tempVal.curSku'>
						</SkuTag>
					</view>
				</view>
			</view>
			<view class="add-cart">
				<view class="add-title">购物车数量</view>
				<view class="add-opt">
					<NumberBox v-model:value="tempVal.cartNum" />
				</view>
			</view>
			<view class="footer-box">
				<van-button type="default" custom-style='width: 100%;' round @click="handleSave"
					:disabled="!tempVal.cartNum || !tempVal.curSku"
					color='linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)'>确定</van-button>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
	import { ref, reactive, computed, watch } from "vue"
	import SkuTag from "../SkuTag.vue"
	import GoodsTitle from "../GoodsTitle.vue"
	import NumberBox from "@/pages/Category/components/NumberBox.vue"
	import PriceContent from "@/pages/Category/components/PriceContent.vue"
	interface Props {
		show : boolean;
		sku : string;
		state : any;
		safeBottom : boolean;
		customStyle : string | Object | null;
	}
	const props = withDefaults(defineProps<Props>(), {
		show: false,
		curSku: '',
		safeBottom: true,
		state: () => ({}),
		customStyle: () => ({}),
	})
	const emits = defineEmits<{
		(e : 'update:show', val : boolean) : void;
		(e : 'update:sku', val : string) : void;
		(e : 'refresh') : void;
	}>()
	const _show = computed({
		get: () => props.show,
		set: (val) => emits('update:show', val)
	})
	const tempVal = reactive({
		skuList: [],
		cartNum: 0,
		curSku: '',
		curInfo: {
			frontName: '',
			isPres: '',
			isPublish: '',
			path: '',
			price: 0
		},
	})
	const isAuto = ref<boolean>(true)
	const handlePic = (imgList : string[]) => {
		uni.previewImage({
			urls: imgList,
		})
	}
	const onClose = () => {
		_show.value = false
		emits('refresh')
	}
	const changeCurInfo = (isSku : boolean = false, info ?: any) => {
		tempVal.curInfo.frontName = props.state.frontName
		if (!isSku) {
			tempVal.curInfo.path = props.state.path
			tempVal.curInfo.isPres = props.state.isPres
			tempVal.curInfo.isPublish = props.state.isPublish
			tempVal.curInfo.price = 0
			isAuto.value = true
		} else {
			tempVal.curInfo.path = info.path
			tempVal.curInfo.isPres = info.isPres
			tempVal.curInfo.isPublish = info.isPublish
			tempVal.curInfo.price = info.price / 100
			isAuto.value = false
		}
	}
	const handleClick = (id : string) => {
		if (id === tempVal.curSku) {
			tempVal.curSku = ''
		} else {
			tempVal.curSku = id
		}
		//获取当前数据
		if (tempVal.curSku) {
			const info = tempVal.skuList.find(item => item.id == tempVal.curSku) || {}
			changeCurInfo(true, info)
		} else {
			changeCurInfo()
		}
	}

	const handleSave = () => {
		emits('update:sku', tempVal.curSku)
		emits('refresh')
		_show.value = false
	}
	watch(() => props.sku, (val) => {
		tempVal.curSku = val
		if (tempVal.curSku) {
			const info = tempVal.skuList.find(item => item.id == tempVal.curSku) || {}
			changeCurInfo(true, info)
		} else {
			changeCurInfo()
		}
	})
	watch(() => props.state, () => {
		tempVal.skuList = props.state?.appletProductSpecDTOList || []
		changeCurInfo()
	}, {
		deep: true,
		immediate: true
	})
</script>

<style scoped lang="scss">
	.goods-sku-box {
		font-size: 28rpx;
		padding: 30rpx 20rpx 10rpx;
		box-sizing: border-box;
		position: relative;
		height: 100%;

		.popup-header {
			font-size: 32rpx;
			display: flex;
			width: 100%;
			justify-content: center;
			align-items: center;
			margin-bottom: 20rpx;
		}

		.goods-content {
			display: flex;
			align-items: center;

			image {
				width: 150rpx;
				height: 150rpx;
				min-width: 150rpx;
				margin-right: 20rpx;
			}

			.shop-price {
				flex: 1;
				display: flex;
				align-items: center;
				color: #FF4D00;
				margin-top: 20rpx;

				.price-icon,
				.price-warp {
					display: inline-block;
				}

				.price-icon {
					padding-top: 8rpx;
					margin-right: 6rpx;
				}

				.price-warp {
					word-break: break-all;
					font-size: 40rpx;
					font-weight: bold;
				}
			}
		}

		.sku-box {
			margin-top: 30rpx;

			.sku-title {}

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
			// position: absolute;
			// left: 0;
			// bottom: 0;
			margin-top: 100rpx;
			width: 100%;
			box-sizing: border-box;
			padding: 0 20rpx 20rpx;
		}
	}
</style>