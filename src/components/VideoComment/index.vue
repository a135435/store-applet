<template>
	<van-popup round :show="_show" position="bottom" :safe-area-inset-bottom='true' :custom-style="customStyle"
		@click-overlay="onClose">
		<view class="popup-wapper">
			<view class="popup-tit">
				<text>视频ID:{{ props.videoId ?? '-' }}</text>
				<van-image @click="onClose" round width="40rpx" height="40rpx" fit="contain" :src="CloseIcon" />
			</view>
			<scroll-view :scroll-y="true" class="popup-scroll"	@scrolltolower="handleLoad">
				<view class="popup-container" v-if="comm.length">
					<view class="popup-content" v-for="(item, index) in comm" :key="item.id">
						<view class="con-img">
							<van-image round width="64rpx" height="64rpx" style="border-radius:32rpx" fit="contain" :src="DefaultAvatar" />
						</view>
						<view class="con-msg">
							<view class="issuemsg">
								<text class="name">{{ item.name }}</text>
								<text v-if="item.id =='01'" class="author">作者</text>
							</view>
							<text class="msg-comment">{{ item.con }}</text>
							<view class="msg-bottom">
								<view class="announce">
									<text>{{ commentTimeTransition(item.time) }}</text>
									<text v-if="item.id =='02'" class="delete" @click="deleteCon">删除</text>
								</view>
								<view class="upvote" @click="debounceInitUpvote(index, item.isUpovte)">
									<van-image round width="32rpx" height="32rpx" fit="contain"
										:src="item.isUpovte == 1 ? Upvote : NoUpvote" />
									<text style="margin-left: 8rpx">{{ item.upovteNum }}</text>
								</view>
							</view>
						</view>
					</view>
					<LoadLoading :show="isLoading" :status="loadStatus" />
				</view>
				<view v-else :class="['noComment', isEmoji ? 'comment-h-300rpx' : 'comment-h']">
					暂无评论
				</view>
			</scroll-view>
			<view>
				<CommentSend v-model:showEmoji="isEmoji" @send="handleSend"></CommentSend>
			</view>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted, type StyleValue } from "vue";
import DefaultAvatar from "@/static/images/prescription/defaultAvatar.png"
import CloseIcon from "@/static/images/videoComment/close.png"
import Upvote from "@/static/images/videoComment/upvote.png"
import NoUpvote from "@/static/images/videoComment/noUpvote.png"
import LoadLoading from "@/components/LoadLoading/index.vue"
import { _debounce } from "@/utils/commonUtils"
import CommentSend from "./commentSend.vue"
import { useVideoComment } from "./hook/useVideoComment"
import dayjs from "dayjs";
interface Props {
	show: boolean;
	customStyle: StyleValue;
	videoId: string
}
// export interface CourseInfo {
// }
const props = withDefaults(defineProps<Props>(), {
	show: true,
	customStyle: null
});
const { commentTimeTransition } = useVideoComment()
const emits = defineEmits<{
	(e: "update:show", val: boolean): void;
}>();
const _show = computed({
	get: () => props.show,
	set: (val) => emits("update:show", val),
});
const isEmoji = ref<boolean>(false)
const isLoading = ref<boolean>(false)
const loadStatus = ref<"loading" | "noData">("loading");
const comm = ref([
	{
		name: '学习不打烊',
		con: "我说了两句，我再说两句，就两句，我相信大家都知道的讲的这两句是什么，所以我就说两句",
		time: "2024-10-11 11:00:00",
		id: '01',
		isUpovte: 0,
		upovteNum: 1234
	},
	{
		name: '高级牛',
		con: "高级牛的发表，我相信大家都知道的讲的这两句是什么",
		time: "2024-10-12 12:00:00",
		id: '02',
		isUpovte: 1,
		upovteNum: 1234
	},
	{
		name: '吗喽大神',
		con: "吗喽大神的发表，两字真言猛干",
		time: "2024-10-12 11:00:00",
		id: '03',
		isUpovte: 1,
		upovteNum: 1234
	},
	{
		name: '吗喽1号超级超级超级超级超级超级超级超级超级吗喽1号',
		con: "吗喽1号的发表，吗喽大神是真的强",
		time: "2024-10-12 10:00:00",
		id: '04',
		isUpovte: 0,
		upovteNum: 1234
	},
	{
		name: '普通牛马哥',
		con: "普通牛马哥的发表，努力成为牛马之王",
		time: "2024-10-12 09:00:00",
		id: '05',
		isUpovte: 0,
		upovteNum: 1234
	},
	{
		name: '吗喽妹妹',
		con: "吗喽妹妹的发表，吗喽妹妹在努力的加油的了",
		time: "2024-10-12 14:40:00",
		id: '06',
		isUpovte: 0,
		upovteNum: 1234
	},
	{
		name: '我不是吗喽1',
		con: "我不是吗喽的发表，我是吗喽救世主2",
		time: "2024-10-12 14:30:00",
		id: '07',
		isUpovte: 0,
		upovteNum: 1234
	},
	{
		name: '我不是吗喽2',
		con: "我不是吗喽的发表，我是吗喽救世主1",
		time: "2024-10-12 14:54:00",
		id: '08',
		isUpovte: 0,
		upovteNum: 1234
	}
])
//加载分页
let num = 1
const handleLoad = () => {
	if(!isLoading.value){
		num++
		if (num > 3) {
			loadStatus.value = "noData"
			isLoading.value = true
		} else {
			isLoading.value = true
			setTimeout(() => { isLoading.value = false }, 3000)
		}
	}
	//    if (pageVo.current * pageVo.size < pageVo.total && !isLoading.value) {
	//       pageVo.current++;
	//       getList();
	//     }
};
const onClose = () => {
	_show.value = false
	isEmoji.value = false
};
const deleteCon = () => {
	uni.showModal({
		title: '提示',
		content: '确定删除该该评论吗？',
		success: async function (res) {
			if (res.confirm) {
				try {
					// uni.showLoading({
					//     title: "删除中...",
					//     mask: true,
					// });
					// uni.hideLoading();
					uni.showToast({
						title: "删除成功！",
						icon: "none",
						mask: true,
					});
				} catch (e) {
					uni.hideLoading();
					uni.showToast({
						title: `删除失败：${e}`,
						icon: "none",
						mask: true,
					});
				} finally {

				}
			}
		}
	});
	isLoading.value = !isLoading.value
}
//评论
let numId = 100
const handleSend = (value) => {
	if (!value) {
		uni.showToast({
			title: "请输入评论!",
			mask: true,
			icon: "none",
		});
		return
	}
	numId++
	const params = {
		name: '高级牛1',
		con: value,
		time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
		id: numId.toString(),
		isUpovte: 0,
		upovteNum: 2323,
	}
	console.log(params, dayjs().format('YYYY-MM-DD HH:mm:ss'));
	comm.value.unshift(params)
}
// 评论点赞
function handleUpvote(index, state) {
	console.log('点赞', index, state);
	comm.value[index].isUpovte = state == 1 ? 0 : 1
}
//防止多次触发点赞
const debounceInitUpvote = _debounce(handleUpvote, 200)

watch(
	() => props.show,
	(val) => {
		if (val) {

		}
	}
);
</script>

<style scoped lang="scss">
.popup-wapper {
	font-size: 24rpx;
	color: #999999;
	.popup-tit {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 16rpx 24rpx;
	}
	.popup-scroll {
		max-height:38vh;
		box-sizing: border-box;
		.popup-container {
			padding: 16rpx 24rpx;
			box-sizing: border-box;
			.popup-content {
				display: flex;
				width: 100%;
				margin-bottom: 12px;

				.con-img {
					margin-right: 16rpx;
				}

				.con-msg {
					display: flex;
					flex-direction: column;
					width: 100%;
					.issuemsg{
						display: flex;
						align-items: center;
						.name{
							white-space: nowrap;
							text-overflow: ellipsis;
							overflow: hidden;
							max-width: 78%;
						}
						.author{
							display: inline-block;
							background: #FF4D4D;
							border-radius: 4rpx;
							margin-left: 8rpx;
							padding: 0 8rpx;
							width: 48rpx;
							line-height:24rpx; 
							height: 24rpx;
							font-size: 16rpx;
							color: #FFFFFF;
							text-align: center
						}
					}
					.msg-comment {
						color: #333333;
						font-size: 28rpx;
						margin: 8rpx 0;
					}

					.msg-bottom {
						display: flex;
						justify-content: space-between;
						align-items: center;

						.upvote,
						.announce {
							display: flex;
							align-items: center;

							.delete {
								color: #ff6c63;
								margin-left: 32rpx;
							}
						}
					}
				}
			}
		}
	}

	.noComment {
		box-sizing: border-box;
		text-align: center;
		padding-top: 60rpx;
		color: #999999;
		font-size: 28rpx;
	}
	// .comment{
	// 	position: fixed;
	// 	left: 0;
	// 	bottom: 0;
	// 	z-index: 101;
	// 	width: 100%;
	// 	background: #ffffff;
	// }
}
</style>
