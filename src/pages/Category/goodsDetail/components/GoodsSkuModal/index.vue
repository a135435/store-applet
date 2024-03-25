<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle"
		@close="onClose" :safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="goods-sku-box" >
			<view class="popup-header">选择商品规格</view>
			<view class="goods-content">
				<image :src="tempVal.curInfo.path" @click="handlePreViewImage" mode="aspectFill"></image>
				<view class="content-detail">
					<GoodsTitle tagName='处方药' :showTag='tempRef.isPres == 1' :title='tempRef.frontName' />
					<PriceContent :price='tempVal.curInfo.price || 0' :isAutoComputed='!tempVal.curSku' :state='tempRef' />
				</view>
			</view>
			<view class="sku-box">
				<view class="sku-title">规格</view>
				<view class="sku-list">
					<view class="tag-item" @click='handleClick(item)'
						v-for="item in (tempRef.appletProductSpecDTOList||[])" :key="item.id">
						<SkuTag :title='item.name' :active='item.id === tempVal.curSku'>
						</SkuTag>
					</view>
				</view>
			</view>
			<view class="add-cart">
				<view class="add-title">购物车数量</view>
				<view class="add-opt">
					<NumberBox :value="tempVal.cartNum" @update:value='handleStepChange' :maxSize='tempVal.curInfo.maxSize' />
				</view>
			</view>
			<view class="footer-box">
				<van-button type="default" custom-style='width: 100%;' round @click="handleSave" :disabled="!tempVal.cartNum || !tempVal.curSku"
					color='linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)'>确定</van-button>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
	import { ref, reactive, toRef, computed, watch } from "vue"
	import SkuTag from "../SkuTag.vue"
	import GoodsTitle from "../GoodsTitle.vue"
	import NumberBox from "@/pages/Category/components/NumberBox.vue"
	import PriceContent from "@/pages/Category/components/PriceContent.vue"
	import { goodsDetail } from "@/services/api/product"
	interface Props {
		//是否默认加载详情数据可控
		isImmediate ?: boolean;
		productId ?: string;
		show : boolean;
		sku : string;
		cartNum : number;
		state : any;
		safeBottom : boolean;
		customStyle:string | Object |null;
	}
	const props = withDefaults(defineProps<Props>(), {
		isImmediate: false,
		show: false,
		curSku: '',
		cartNum: 1,
		safeBottom: true,
		state: () => ({}),
		customStyle: () => ({}),
	})
	const emits = defineEmits<{
		(e : 'update:show', val : boolean) : void;
		(e : 'update:sku', val : string) : void;
		(e : 'update:cartNum', val : number) : void;
		(e : 'getData', val : any) : void;
		(e : 'refresh') : void;
	}>()
	const _show = computed({
		get: () => props.show,
		set: (val) => emits('update:show', val)
	})
	const tempVal = reactive({
		skuList: [],
		cartNum: 1,
		curSku: '',
		curSkuIndex:0,
		data:{},
		curInfo: {
			path: '',
			price: 0,
			maxSize:99
		},
	})
	const tempRef = ref({...props.state})
	const onClose = () => {
		_show.value = false
		emits('refresh')
	}
	const handlePreViewImage = () => {
		const urls = tempRef.value.appletProductImgDTOList?tempRef.value.appletProductImgDTOList.map(item=>item.path):[]
	    uni.previewImage({
	      urls,
		  indicator:'number',
		  current:tempVal.curSkuIndex
	    })
	}
	const handleSkuData = () => {
		tempVal.cartNum = 1
		//获取当前数据
		if (tempVal.curSku) {
			const info = tempVal.skuList.find(item => item.id == tempVal.curSku) || {}
			// tempVal.curInfo.path = info.path
			tempVal.curInfo.price = info.price / 100
			tempVal.curInfo.maxSize = info.upper
		} else {
			tempVal.curInfo.path = tempRef.value?.path
			tempVal.curInfo.price = 0
			tempVal.curInfo.maxSize = 99
		}
	}
	const handleStepChange = (val:number)=>{
		if(!tempVal.curSku){
			uni.showToast({
				title:'请选择规格！',
				icon:'none',
				mask:true
			})
			return
		}
		tempVal.cartNum = val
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
			tempVal.skuList = res?.appletProductSpecDTOList || []
			tempVal.data = tempVal.skuList.find(item=>item.id === tempVal.curSku) || {}
			handleSkuData()
		} catch (e) {
			uni.hideLoading()
			uni.showToast({
				title: `获取失败：${e}`,
				icon:'none',
				mask: true
			})
		}
	}
	const handleClick = (info:any) => {
		if (info.id === tempVal.curSku) {
			tempVal.curSku = ''
		} else {
			tempVal.curSku = info.id
		}
		if(!tempVal.curSku){
			tempVal.cartNum = 1
		}
		tempVal.data = info
		handleSkuData()
	}
	const handleSave = () => {
		const info = {
			...tempVal.data,
			isPres:tempRef.value.isPres,
			specId: tempVal.curSku, count: tempVal.cartNum
		}
		emits('update:sku', tempVal.curSku)
		emits('update:cartNum', tempVal.cartNum)
		emits('getData', info)
		emits('refresh')
		_show.value = false
	}
	watch(()=>props.sku,(val)=>{
		//获取当前规格的索引
	    const index = tempVal.skuList.findIndex((item) => item.id === val)
		tempVal.curSkuIndex = index!=-1?index:0
		tempVal.curSku = val
		handleSkuData()
	})
	watch(() => props.state, (newVal) => {
		if (Object.keys(newVal).length) {
			tempRef.value = newVal
			tempVal.skuList = newVal?.appletProductSpecDTOList || []
			tempVal.data = tempVal.skuList.find(item=>item.id === tempVal.curSku) || {}
			handleSkuData()
		}
	}, {
		deep: true,
		immediate: true
	})
	watch(() => props.cartNum, (newVal) => {
		tempVal.cartNum = newVal
	})

	watch(() => props.productId, (newVal) => {
		if (newVal) {
			getDetail()
		}
	}, {
		immediate: props.isImmediate,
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
				border-radius: 8rpx;
			}

			.shop-price {
				flex: 1;
				display: flex;
				align-items: center;
				color: #FF4D00;
				margin-top: 20rpx;

				.price-icon,
				.price-stock,
				.price-warp {
					display: inline-block;
				}

				.price-icon {
					padding-top: 8rpx;
					margin-right: 6rpx;
				}

				.price-stock {
					padding: 8rpx 0 0 8rpx;
					color: #00B42A;
					font-size: 20rpx;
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