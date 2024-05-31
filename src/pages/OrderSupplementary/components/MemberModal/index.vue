<template>
	<van-popup round :show="_show" position="bottom" :style="customStyle" closeable close-icon="close" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="popup-container">
			<view class="popup-header">选择会员</view>
			<view class="search-box">
				<van-search :value="modal.keyword" shape="round" :clearable="false" @focus="showAction = true"
					placeholder="请输入会员昵称/姓名/ID" :show-action="showAction" @search="onSearch" @cancel="onCancel" />
			</view>
			<view class="popup-content">
				<scroll-view :scroll-y="true" class="cart-container" @scrolltolower="handleLoad">
					<view class="cart-list">
						<view class="cart-item" @click="handleClick(item)" v-for="item in memberList" :key="item.id">
							<image :src="item.img" mode="aspectFit"></image>
							<view class="item-right">
								<view class="title text-ellipsis">{{ item.nickname }}</view>
								<view class="desc">
									<text class="desc-text" v-if="item.name">{{ item.name }}</text>
									<text class="desc-text">id：{{ item.id }}</text>
								</view>
							</view>
						</view>
					</view>
					<LoadLoading :show='loading' :status='loadStatus' />
				</scroll-view>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted, type StyleValue } from "vue";
import LoadLoading from "@/components/LoadLoading/index.vue";
import useMemberData from "./hooks/useMemberData";
import { _debounce } from "@/utils/commonUtils";
interface Props {
	show: boolean;
	safeBottom: boolean;
	customStyle: StyleValue;
}
export interface MemberInfo {
	nickname: string,
	id: string,
	name: string,
	unionId: string,
	img: string,
}
interface Params {
	keyword: string;
	info:MemberInfo
}
const props = withDefaults(defineProps<Props>(), {
	show: false,
	safeBottom: true,
	customStyle: () => ({}),
})
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'refresh', val: MemberInfo): void;
}>()
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const initParams:Params = {
	keyword: "",
	info: {
		id:"",
		name:"",
		nickname:"",
		unionId:"",
		img:""
	},
}
const modal = ref({ ...initParams })
const { loadStatus, loading, handleLoad, reloadData, memberList } = useMemberData(modal)
const showAction = ref<boolean>(false)
const onClose = () => {
	_show.value = false
	emits('refresh', modal.value.info)
}
const onSearch = (e) => {
	modal.value.keyword = (e.detail as string).trim()
	reloadData()
}
const onCancel = () => {
	modal.value.keyword = ''
	showAction.value = false
	reloadData()
}
const handleClick = (item: MemberInfo) => {
	modal.value.info.id = item.id
	modal.value.info.name = item.name
	modal.value.info.nickname = item.nickname
	modal.value.info.unionId = item.unionId
	modal.value.info.img = item.img
	showAction.value = true
}
watch(() => props.show, (val) => {
	if (val) {
		showAction.value = false
		modal.value = { ...initParams }
		reloadData()
	}
})
</script>

<style scoped lang="scss">
.popup-container {
	font-size: 28rpx;
	padding: 30rpx 24rpx 10rpx;
	box-sizing: border-box;
	position: relative;
	height: 100%;
	font-size: 24rpx;

	.popup-header {
		font-size: 32rpx;
		display: flex;
		width: 100%;
		justify-content: center;
		align-items: center;
		margin-bottom: 20rpx;
	}

	.search-box {
		width: 100%;
		padding: 24rpx 0;
	}

	.popup-content {
		.cart-container {
			height: 50vh;

			.cart-list {
				box-sizing: border-box;
				border-radius: 30rpx;
				background-color: #fff;

				.cart-item {
					display: flex;
					align-items: center;
					margin-bottom: 40rpx;

					image {
						width: 80rpx;
						height: 80rpx;
						min-width: 80rpx;
						border-radius: 50%;
						margin-right: 16rpx;
					}

					.item-right {
						flex: 1;
						display: flex;
						flex-direction: column;
						justify-content: center;

						.title {
							font-size: 28rpx;
							font-weight: bold;
							margin-bottom: 4rpx;
							max-width: 580rpx;
						}

						.desc {
							font-size: 24rpx;
							color: #666666;
							// display: flex;

							.desc-text {
								display: inline-block;
								margin-right: 10rpx;
								// &:nth-child(1) {
								// 	margin-right: 20rpx;
								// 	max-width: 350rpx;
								// 	overflow: hidden;
								// 	text-overflow: ellipsis;
								// 	white-space: nowrap;
								// }
							}
						}
					}
				}

			}
		}
	}
}
</style>