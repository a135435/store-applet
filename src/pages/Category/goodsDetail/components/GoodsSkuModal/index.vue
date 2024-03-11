<template>
	<!-- 自定义图标 -->
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle"
		@close="onClose" :safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="goods-sku-box" >
			<view class="popup-header">选择商品规格</view>
			<view class="goods-content">
				<image @click="handlePic([])" src="../../../../../static/images/success.png" mode="aspectFill"></image>
				<view class="content-detail">
					<GoodsTitle tagName='处方药' title='商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代商品阿萨大时代' />
					<view class="shop-price">
						<text class="price-icon">￥</text>
						<text class="price-warp">
							128
						</text>
						<text class="price-stock">
							库存充足
						</text>
					</view>
				</view>
			</view>
			<view class="sku-box">
				<view class="sku-title">规格</view>
				<view class="sku-list">
					<view class="tag-item" @click='handleClick(item.id)' v-for="item in skuList" :key="item.id">
						<SkuTag :title='item.name' :active='item.id === tempVal.curSku'>
						</SkuTag>
					</view>
					<view class="tag-item" @click='handleClick(item.id)' v-for="item in skuList" :key="item.id">
						<SkuTag :title='item.name' :active='item.id === tempVal.curSku'>
						</SkuTag>
					</view>
					<view class="tag-item" @click='handleClick(item.id)' v-for="item in skuList" :key="item.id">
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
				<van-button type="default" custom-style='width: 100%;' round @click="handleSave" :disabled="!tempVal.cartNum || !tempVal.curSku"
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
	interface Props {
		show : boolean;
		sku : string;
		state : any;
		safeBottom : boolean;
		customStyle:string | Object |null;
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
	const cartNum = ref<number>(0)
	const skuList = ref([
		{
			name: "1疗程2盒",
			id: "1"
		},
		{
			name: "1疗程3盒",
			id: "2"
		},
		{
			name: "1疗程4盒",
			id: "3"
		},
		{
			name: "1疗程5盒",
			id: "4"
		},
		{
			name: "1疗程6盒",
			id: "5"
		},
		{
			name: "1疗程7盒",
			id: "6"
		},
	])
	const tempVal = reactive({
		skuList: [],
		cartNum: 0,
		curSku: ''
	})
	const handlePic = (imgList : string[]) => {
		uni.previewImage({
			urls: imgList,
		})
	}
	const onClose = () => {
		console.log('关闭')
		_show.value = false
		emits('refresh')
	}
	const handleClick = (id : string) => {
		console.log(id, 'id')
		if (id === tempVal.curSku) {
			tempVal.curSku = ''
		} else {
			tempVal.curSku = id
		}
	}
	const handleSave = () => {
		console.log('保存=====')
		emits('update:sku', tempVal.curSku)
		emits('refresh')
		_show.value = false
	}
	watch(()=>props.sku,(val)=>{
		tempVal.curSku = val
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