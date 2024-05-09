<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="goods-sku-box">
			<view class="goods-content">
				<image src="https://img2.baidu.com/it/u=251395925,2855186531&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=d5716a6f30bb4fb41a6375403cf3ba3f" @click="handlePreViewImage" mode="aspectFill"></image>
				<view class="content-detail">
					<GoodsTitle :title='tempRef.frontName' />
					<PriceContent :price='tempVal.curInfo.price || 0'/>
				</view>
			</view>
			<view class="add-cart">
				<view class="add-title">购物车数量</view>
				<view class="add-opt">
					<NumberBox :value="tempVal.cartNum" @update:value='handleStepChange'
						:maxSize='tempVal.curInfo.maxSize' />
				</view>
			</view>
			<view class="footer-box">
				<van-button v-if="type === 'normal'" type="primary" custom-style='width: 100%;' round @click="handleSave"
					:disabled="!tempVal.cartNum" >确定</van-button>
				<view class="store-btn" v-else>
					<van-button type="default" custom-style='margin-right: 20rpx;color:var(--primary-color);background:#ecf5ff;' round
							@click="handleSave" :disabled="!tempVal.cartNum">加入购物车</van-button>
					<!-- otc直接下单 处方药开放 -->
					<van-button type="primary" custom-style='width: 48%;' round @click="handleShop"
					:disabled="!tempVal.cartNum" >{{ tempRef.isPres == 1?'开方购买':"去下单" }}</van-button>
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
import { goodsDetail } from "@/services/api/product"
interface Props {
	//是否默认加载详情数据可控
	isImmediate?: boolean;
	productId?: string;
	show: boolean;
	cartNum?: number;
	state: any;
	safeBottom: boolean;
	customStyle: string | Object | null;
	type:"normal"|"shop"
}
const props = withDefaults(defineProps<Props>(), {
	isImmediate: false,
	show: false,
	cartNum: 1,
	safeBottom: true,
	state: () => ({}),
	customStyle: () => ({}),
	type:'normal',
})
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'update:cartNum', val: number): void;
	(e: 'getData', val: any): void;
	(e: 'refresh'): void;
}>()
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const tempVal = reactive({
	cartNum: 1,
	data: {},
	curInfo: {
		path: '',
		price: 0,
		maxSize: 99
	},
})
const tempRef = ref({ ...props.state })
const onClose = () => {
	_show.value = false
	emits('refresh')
}


const handleStepChange = (val: number) => {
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
	} catch (e) {
		uni.hideLoading()
		uni.showToast({
			title: `获取失败：${e}`,
			icon: 'none',
			mask: true
		})
	}
}

const handleShop = ()=>{
	console.log('下单')
}
const handleSave = () => {
	const info = {
		...tempVal.data,
		isPres: tempRef.value.isPres,
	}
	emits('update:cartNum', tempVal.cartNum)
	emits('getData', info)
	emits('refresh')
	_show.value = false
}

watch(() => props.state, (newVal) => {
	if (Object.keys(newVal).length) {
		tempRef.value = newVal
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


	.goods-content {
		margin-top: 30rpx;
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
		.store-btn{
			display: flex;
			justify-content: space-between;
		}
	}
}
</style>