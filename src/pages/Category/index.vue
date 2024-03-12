<template>
	<view class="category-box">
		<view class="header-search-box" :style="customStyle">
			<view class="search-box" :style="{height:`${rectInfo.rectbtnHeight}px`}">
				<van-search shape='round' :value='modal.keyword' @change='handleChange' placeholder="商品名称" />
			</view>
		</view>
		<view class="content-box">
			<view class="sidebar">
				<SideBar v-model:value="modal.activeKey" v-model:name="modal.cateName"></SideBar>
			</view>
			<view class="content-detail">
				<view class="detail-title">{{modal.cateName}}</view>
				<scroll-view v-if="goodsList.length" class="card-list" scroll-y @scrolltolower="loadGoodsData">
					<view class="card-item" v-for="item in goodsList" @click="handleNav('goods',item.id)"
						:key="item.id">
						<Card :cardInfo='item' @chooseSku='chooseSku'></Card>
					</view>
					<LoadLoading :loading='goodsLoading' customStyle='padding:10rpx;' />
				</scroll-view>
				<van-empty description="暂无商品" v-else />
			</view>
		</view>
		<GoodsSkuModal v-model:show="show" :state='skuState' :safeBottom='false' v-model:sku="curSku"
			@refresh='refresh' />
	</view>
</template>

<script lang="ts" setup>
	import { ref, watch, computed, onMounted } from "vue"
	import { useRectInfo } from "@/hooks"
	import { useGoodData } from "./hooks"
	import SideBar from "./components/SideBar.vue";
	import Card from "./components/Card/index.vue";
	import LoadLoading from "@/components/LoadLoading/index.vue"
	import GoodsSkuModal from "./goodsDetail/components/GoodsSkuModal/index.vue"
	const { rectInfo } = useRectInfo()
	const initParams = {
		keyword: '',
		activeKey: 0,
		cateName: ''
	}
	const modal = ref({ ...initParams })
	const { goodsList, getGoodsList, loadGoodsData, goodsLoading, reloadGoodsData } = useGoodData(modal)
	const customStyle = computed(() => {
		return {
			paddingTop: `${rectInfo.value.mTSize}px`,
			paddingBottom: `${rectInfo.value.mBSize}px`,
			paddingLeft: `${rectInfo.value.mLSize}px`,
			paddingRight: `${rectInfo.value.rectbtnWidth + (rectInfo.value.mLSize * 2)}px`,
		}
	})
	const curSku = ref<string>(null)
	const show = ref<boolean>(false)
	const skuState = ref<any>({})
	const handleChange = (val) => {
		console.log(val)
	}
	const refresh = () => {
		console.log('refresh');
	}
	const handleNav = (type : 'goods', id : string) => {
		const urlMap = {
			goods: '/pages/Category/goodsDetail/index'
		}
		uni.navigateTo({
			url: `${urlMap[type]}?id=${id}`
		})
	}
	//选规格
	const chooseSku = (id:string)=>{
		//获取当前商品
		const info = goodsList.value.find(item=>item.id === id) || {}
		console.log(info,'info')
		skuState.value = JSON.parse(JSON.stringify(info))
		show.value = true
	}
	watch(() => modal.value.activeKey, () => {
		reloadGoodsData()
	})
</script>

<style scoped lang="scss">
	.category-box {
		height: 100vh;
		display: flex;
		flex-direction: column;
		box-sizing: border-box;

		.header-search-box {
			width: 100vw;
			box-sizing: border-box;

			.search-box {
				width: 100%;
			}
		}

		.content-box {
			flex: 1;
			display: flex;

			.sidebar {
				height: 100vh * 0.88;
			}

			.content-detail {
				width: calc(100vw - 150rpx);
				flex: 1;
				background-color: #fff;
				box-sizing: border-box;
				padding: 20rpx;

				.detail-title {
					margin-bottom: 20rpx;
					color: #666666;
				}

				.card-list {
					width: 100%;
					height: calc(100vh * 0.81);
				}
			}
		}
	}

	:deep .van-search {
		padding: 0 !important;
	}
</style>