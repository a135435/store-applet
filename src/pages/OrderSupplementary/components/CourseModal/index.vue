<template>
	<van-popup round :show="_show" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom="safeBottom" lock-scroll>
		<view class="popup-container">
			<view class="popup-header">选择课程</view>
			<view class="search-box">
				<van-search :value="modal.keyword" shape="round" :clearable="false" @focus="showAction = true"
					placeholder="请输入课程名称" :show-action="showAction" @change="onChange" @cancel="onCancel" />
			</view>
			<view class="popup-content">
				<scroll-view :scroll-y="true" class="cart-container" @scrolltolower="handleLoad">
					<view class="cart-list">
						<view class="cart-item" @click="handleClick(item)" v-for="item in courseList" :key="item.id">
							<image :src="item.img" mode="aspectFill"></image>
							<view class="item-right">
								<view class="title">{{ item.name }}</view>
								<view class="tag">{{ item.category }}</view>
							</view>
						</view>
					</view>
					<LoadLoading :show="loading" :status="loadStatus" />
				</scroll-view>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted, type StyleValue } from "vue";
import LoadLoading from "@/components/LoadLoading/index.vue";
import useCourseData from "./hooks/useCourseData";
import { _debounce } from "@/utils/math";
interface Props {
	show: boolean;
	safeBottom: boolean;
	customStyle: StyleValue;
}
export interface CourseInfo {
	name: string;
	id: number;
}
const props = withDefaults(defineProps<Props>(), {
	show: false,
	safeBottom: true,
	customStyle: () => ({}),
});
const emits = defineEmits<{
	(e: "update:show", val: boolean): void;
	(e: "refresh", val: CourseInfo): void;
}>();
const _show = computed({
	get: () => props.show,
	set: (val) => emits("update:show", val),
});
const initParams = {
	keyword: "",
	name: "",
	id: null,
};
const modal = ref({ ...initParams });
const { loadStatus, loading, handleLoad, reloadData, courseList } =
	useCourseData(modal);
const showAction = ref<boolean>(false);
const onClose = () => {
	_show.value = false;
	emits("refresh", {
		name: modal.value.name,
		id: modal.value.id,
	});
};
const onChange = _debounce((e) => {
	modal.value.keyword = (e.detail as string).trim();
	reloadData();
}, 300);
const onCancel = () => {
	modal.value.keyword = "";
	showAction.value = false;
	reloadData();
};
const handleClick = (item: CourseInfo) => {
	modal.value.name = item.name;
	modal.value.id = item.id;
	onClose();
};
watch(
	() => props.show,
	(val) => {
		if (val) {
			// reloadData()
		}
	}
);
</script>

<style scoped lang="scss">
.popup-container {
	font-size: 28rpx;
	padding: 30rpx 20rpx 10rpx;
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
		padding: 20rpx 0;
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
					margin-bottom: 20rpx;

					image {
						width: 160rpx;
						height: 120rpx;
						min-width: 160rpx;
						border-radius: 20rpx;
						margin-right: 20rpx;
					}
				}

				.item-right {
					flex: 1;

					.title {
						word-break: break-all;
						font-size: 28rpx;
						font-weight: bold;
						margin-bottom: 10rpx;
						display: -webkit-box;
						-webkit-box-orient: vertical;
						-webkit-line-clamp: 2;
						overflow: hidden;
						text-overflow: ellipsis;
					}

					.tag {
						background-color: #ECF5FF;
						color: var(--primary-color);
						border-radius: 10rpx;
						padding: 5rpx 10rpx;
						font-size: 24rpx;
						width: fit-content;
						word-break: break-all;
					}
				}
			}

		}
	}
}
</style>
