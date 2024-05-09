<template>
	<view class="category-box">
		<view class="header-search-box" :style="customStyle">
            <view class="search-box" :style="{ height: `${rectInfo.rectbtnHeight}px` }">
				<view class="back" @click="handleBack">
					<van-icon name="arrow-left" />
				</view>
                <view class="search-input" @click="jumpSearch">
                    <image class="customer-icon" :src="searchIcon" mode="aspectFit"></image>
                    <input type="text" readonly  placeholder="商品名称" />
                </view>
            </view>
        </view>
		<view class="recipeHint-box" v-if="recipeHintId">
			<view class="recipeHint">
				<view class="hintTitle">您有处方待使用</view>
				<view class="hintBtn" @click="handleRecipeHint">去使用</view>
			</view>
		</view>
		<view class="content-box">
			<view class="sidebar" :style="sideBarStyle">
				<SideBar v-model:value="modal.activeKey" v-model:name="modal.cateName"></SideBar>
			</view>
			<view class="content-detail">
				<view class="detail-title">{{ modal.cateName }}</view>
				<scroll-view class="card-list" :style="goodsBarStyle" scroll-y @scrolltolower="loadGoodsData">
					<view class="card-item" v-for="item in goodsList" @click="handleNav('goods', item.id)"
						:key="item.id">
						<Card :cardInfo='item' @chooseSku='chooseSku' @addCart="addCart" @updateCart="updateCart"
							@delCart="delCart"></Card>
					</view>
					<LoadLoading :show='goodsLoading' />
					<van-empty description="暂无商品" :image="goodsEmpty" v-if="!goodsLoading && !goodsList.length" />
				</scroll-view>
			</view>
		</view>
		<GoodsSkuModal v-model:show="show" :state='skuState' :safeBottom='false' @getData='handleSure' />
	</view>
</template>

<script lang="ts" setup>
import { onShow } from "@dcloudio/uni-app";
import { ref, watch, computed, onMounted } from "vue"
import { useGoodData, useRecipeHint } from "./hooks"
import useSearch from "@/pages/Home/hooks/useSearch";
import SideBar from "./components/SideBar.vue";
import Card from "./components/Card/index.vue";
import LoadLoading from "@/components/LoadLoading/index.vue"
import GoodsSkuModal from "./goodsDetail/components/GoodsSkuModal/index.vue"
import goodsEmpty from "@/static/images/category/empty.png";
import searchIcon from "@/static/images/home/search.png";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateTo } from '@/routes/utils/navigateUtils';
const { token } = storeToRefs(userInfoStore());
const initParams = {
	keyword: '',
	activeKey: '',
	cateName: '全部'
}
const modal = ref({ ...initParams })
const { jumpSearch,customStyle,handleBack,rectInfo } = useSearch()
const { recipeHintId, handleRecipeHint, goodsBarStyle, sideBarStyle, getPresUse } = useRecipeHint()
const { goodsList, getGoodsList, loadGoodsData, goodsLoading, reloadGoodsData, addCart, updateCart, delCart } = useGoodData(modal, token)

const show = ref<boolean>(false)
const skuState = ref<any>({})
const handleSure = (data: any) => {
	if (data.price <= 0) {
		uni.showToast({
			title: "商品价格为0，无法下单或开处方！",
			mask: true,
			icon: "none"
		})
		return
	}
	addCart({
		productId: data.productId,
		specId: data.specId,
		isPres: data.isPres,
		count: data.count
	})
}
const handleNav = (type: 'goods', id: string) => {
	navigateTo({
		url:RouteName.GoodsDetail,
		props:{
			id
		}
	})
}
//选规格
const chooseSku = (id: string) => {
	//获取当前商品
	const info = goodsList.value.find(item => item.id === id) || {}
	skuState.value = JSON.parse(JSON.stringify(info))
	show.value = true
}

watch(() => modal.value.activeKey, () => {
	reloadGoodsData()
})
watch(() => token.value, () => {
	reloadGoodsData()
})
onShow(() => {
	if (token.value) {
		recipeHintId.value = null
		getPresUse()
	}
})
onMounted(() => {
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
            display: flex;
            align-items: center;

            .search-input {
                flex: 1;
				margin-left: 10rpx;
                height: 100%;
                border-radius: 45rpx;
                box-sizing: border-box;
                display: flex;
                align-items: center;
                padding: 20rpx;
                background-color: #F8F8F8;

                image {
                    width: 30rpx;
                    height: 30rpx;
                    margin-right: 10rpx;
                }
            }
        }
    }

	.recipeHint-box {
		padding: 20rpx 20rpx 10rpx;
		box-sizing: border-box;

		.recipeHint {
			border-radius: 20rpx;
			background: linear-gradient(90deg, #FF8902 0%, #FD4F01 100%);
			display: flex;
			justify-content: space-between;
			align-items: center;
			padding: 20rpx;

			.hintTitle {
				font-size: 28rpx;
				font-weight: bold;
				color: #FEE9B4;
			}

			.hintBtn {
				padding: 10rpx 20rpx;
				background-color: #fff;
				color: #FF5C00;
				border-radius: 30rpx;
				font-size: 24rpx;
			}
		}
	}

	.content-box {
		flex: 1;
		display: flex;

		.sidebar {}

		.content-detail {
			width: calc(100vw - 150rpx);
			flex: 1;
			background-color: #fff;
			box-sizing: border-box;
			padding: 10rpx;

			.detail-title {
				margin-bottom: 20rpx;
				color: #666666;
				text-overflow: ellipsis;
				overflow: hidden;
				white-space: nowrap;
			}

			.card-list {
				width: 100%;
			}
		}
	}
}

:deep .van-search {
	padding: 0 !important;
}

:deep(.card-box .van-image__img) {
	border-radius: 8rpx;
}
</style>
