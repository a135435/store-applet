<template>
	<van-popup round :show="_show" position="bottom" :safe-area-inset-bottom='true' :custom-style="customStyle" z-index="9999"
		@click-overlay="onClose">
		<view class="popup-wapper">
			<view class="popup-tit">
				<text>视频ID:{{ props.videoMsg.videoId ?? '-' }}</text>
				<van-image @click="onClose" round width="40rpx" height="40rpx" fit="contain" :src="CloseIcon" />
			</view>
			<scroll-view :scroll-y="true" class="popup-scroll" 	:scroll-into-view="isUserCommentId"	@scrolltolower="handleLoad">
				<view class="popup-container">
					<view class="popup-content" v-if="props.videoMsg.description">
						<view class="con-img" @click="goToMyVideo(props.videoMsg)">
							<van-image round width="64rpx" height="64rpx" style="border-radius:32rpx" fit="contain" :src="props.videoMsg.customerImg ||DefaultAvatar" />
						</view>
						<view class="con-msg">
							<view class="issuemsg">
								<text class="name">{{ props.videoMsg.customerName}}</text>
								<text class="author">作者</text>
							</view>
							<text class="msg-comment">{{ props.videoMsg.description }}</text>
						</view>
					</view>
					<block v-if="commentList.length">
						<view class="popup-content" v-for="(item, index) in commentList" :id="'comment'+item.id" :key="item.id">
							<block v-if="
								item.auditState == auditStateEnum.AuditPass || 
								item.auditState == auditStateEnum.SkipPass ||
								item.userId == userIdRef ||
								item.isAuthor == 1
							">
								<view class="con-img" 
								@click="goToMyVideo({
									customerName:item.nickname,
									publisherId:item.userId,
									customerImg:item.img,
								})">
									<van-image round width="64rpx" height="64rpx" style="border-radius:32rpx" fit="contain" :src="item.img||DefaultAvatar" />
								</view>
								<view class="con-msg">
									<view class="issuemsg">
										<text class="name">{{ item.nickname }}</text>
										<text v-if="item.isAuthor == 1" class="author">作者</text>
									</view>
									<text class="msg-comment">{{ item.comment }}</text>
									<view class="msg-bottom">
										<view class="announce">
											<text>{{ commentTimeTransition(item.createTime) }}</text>
											<text v-if="item.userId == userIdRef && item.isDeleted == 0" class="delete" @click="deleteCon(item)">删除</text>
										</view>
										<view class="upvote" @click="debounceInitUpvote(item)">
											<van-image round width="32rpx" height="32rpx" fit="contain"
												:src="item.isLike ? Upvote : NoUpvote" />
											<text style="margin-left: 8rpx">{{ item.likesCount }}</text>
										</view>
									</view>
								</view>
							</block>
						</view>
					</block>
					<view v-else class="noComment" >
						{{loadStatusRef == 'noData'?'暂无评论':''}}
					</view>
					<LoadLoading v-if="commentList.length || (!commentList.length && loadStatusRef!='noData')" :show="isLoadingRef" :status="loadStatusRef" />
				</view>
			</scroll-view>
			<CommentSend v-model:showEmoji="isEmoji" @send="handleSend"></CommentSend>
		</view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref, watch, computed, type StyleValue } from "vue";
import DefaultAvatar from "@/static/images/prescription/defaultAvatar.png"
import CloseIcon from "@/static/images/videoComment/close.png"
import Upvote from "@/static/images/videoComment/upvote.png"
import NoUpvote from "@/static/images/videoComment/noUpvote.png"
import LoadLoading from "@/components/LoadLoading/index.vue"
import { _debounce } from "@/utils/commonUtils"
import CommentSend from "./commentSend.vue"
import { useVideoComment } from "./hook/useVideoComment"
import { auditStateEnum } from "@/enum/videoCommentEnum"
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
type videoMsgType = {
	/**视频id */
	videoId: string,
	/**发布者id */
	publisherId:string,
	/**发布者昵称 */
	customerName:string,
	/**发布者头像 */
	customerImg:string,
	/**视频描述 */
	description:string,
}
interface Props {
	show: boolean;
	customStyle: StyleValue;
	videoMsg:videoMsgType;
}
// export interface CourseInfo {
// }
const props = withDefaults(defineProps<Props>(), {
	show: true,
	customStyle: null
});
const { 
	commentTimeTransition,
	AddvideoComment,
	deleteVideoComment, 
	getVideoCommentPage,
	commentTotal,
	commentPageVO,
	inputType,
	isLoadingRef,
	loadStatusRef,
	commentList,
	resetPage,
	getUserInfoFn,
	userIdRef,
	likeVideoComment,
	isUserCommentId,
	token,
	goToMyVideo
} = useVideoComment()
const emits = defineEmits<{
	(e: "update:show", val: boolean): void;
	(e: "commentSuccess", id: string): void;
	(e: "deleteCommentSuccess", id: string): void;
}>();
const _show = computed({
	get: () => props.show,
	set: (val) => emits("update:show", val),
});
const isEmoji = ref<boolean>(false)
//加载评论分页
const handleLoad = () => {
	if (commentPageVO.current * commentPageVO.size < commentTotal.value && !isLoadingRef.value) {
		commentPageVO.current++;
	   getVideoCommentPage(props.videoMsg.videoId);
	}
};
const onClose = () => {
	if(isEmoji.value) return isEmoji.value = false
	if(inputType.value) return
	_show.value = false
};
const deleteCon = (item) => {
	// 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
	uni.showModal({
		title: '提示',
		content: '确定删除该该评论吗？',
		success: async function (res) {
			if (res.confirm) {
				deleteVideoComment(
					item.videoId,
					item.id,
					() => {
						emits("deleteCommentSuccess", item.videoId)
					}
				)
			}
		}
	})
}
//评论
const handleSend = async(value) => {
	// 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
	if (!value) {
		uni.showToast({
			title: "请输入评论!",
			mask: true,
			icon: "none",
		});
		return
	}
	if(!userIdRef.value){
	  await	getUserInfoFn()
	}
	await AddvideoComment(
		props.videoMsg.videoId,
		value,
		props.videoMsg.publisherId == userIdRef.value?1:0,
		() => {
			emits('commentSuccess', props.videoMsg.videoId)
		}
	)
}
// 评论点赞
async function handleUpvote(item) {
	// 判断是否登录
    if (!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
	const params = {
		data:{
			likeAction:item.isLike? 0:1,
			videoId:item.videoId,
			commentId:item.id,
		}
	} 
	likeVideoComment(params)
}
//防止多次触发点赞
const debounceInitUpvote = _debounce(handleUpvote, 400)

watch(
	() => props.show,(newVal) => {
		if (newVal && props.videoMsg.videoId) {
			resetPage()
			getVideoCommentPage(props.videoMsg.videoId)
		}
	}
)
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
		height:35vh;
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
		// max-height:38vh;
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
