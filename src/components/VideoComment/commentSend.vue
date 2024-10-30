<template>
	<view>
		<view class="send-box">
			<div class="input-box">
				<van-field :value="commentVal" v-if="inputType" :maxlength="128" :custom-style="customStyle"
					@change="onChange" style="flex:1" type="textarea" :autosize="{ maxHeight: 100 }" :auto-focus="true"
					:cursor="commentVal.length" :placeholder="ploText" :border="false" :show-confirm-bar="false"
					:disabled="commentConfigReactive.isCommentLimit"
					@blur="handleInput(false)" @focus="handleInput(true)" />
				<view class="input-mask" :style="{color: !commentVal ? '#999999' : '#666666'}" @click="handleMask" v-else>
					{{ commentVal || ploText }}
				</view>
			</div>
			<view class="enter">
				<view class="enter-item">
					<van-image @click="handleEmoji" round width="48rpx" height="48rpx" class="expression" fit="contain"
						:src="Expression" />
					<view class="send" @click="handleSend(commentVal)">发送</view>
				</view>
			</view>
		</view>
		<view :class="['emoji', props.showEmoji ? 'slide-up' : 'slide-down']">
			<view v-for="(item, index) in emojiList" :key="index" class="emoji-item" @click="clickEmoji(item)">
				<text>{{ item }}</text>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import Expression from "@/static/images/videoComment/expression.png"
import { useVideoComment } from "./hook/useVideoComment"
const { commentVal,commentConfigReactive,inputType } = useVideoComment()
const props = withDefaults(defineProps<{
	showEmoji: boolean,
}>(), {
	showEmoji: false,
});
const emits = defineEmits<{
	(e: "update:showEmoji", val: boolean): void;
	(e: "send", val: boolean): void;
}>();
const customStyle = "background:#F3F3F3;border-radius: 36rpx;padding: 8rpx 24rpx;"
const emojiList = [
	"😃", "😄", "😁", "😆", "😅", "🤣", "😂", "🙂", "🙃", "😉", "😊", "😇", "😍",
	"🤩", "😘", "😗", "☺", "😚", "😙", "😋", "😛", "😜", "🤪", "😝", "🤑", "🤗",
	"🤭", "🤫", "🤔", "🤐", "🤨", "😐", "😑", "😶", "😏", "😒", "🙄", "😬", "🤥",
	"😌", "😔", "😪", "🤤", "😴", "😷", "🤒", "🤕", "🤢", "🤮", "🤧", "😵", "🤯",
	"🤠", "😎", "🤓", "🧐", "😕", "😟", "🙁", "☹", "😮", "😯", "😲", "😳", "😦",
	"😧", "😨", "😰", "😥", "😢", "😭", "😱", "😖", "😣", "😞", "😓", "😩", "😫",
	"😤", "😡", "😠", "🤬"
]
const ploText = computed(() => {
	return commentConfigReactive.isCommentLimit ? '暂时关闭评论' : '我也来说两句'
})

const handleInput = (value) => {
	if(value) emits("update:showEmoji", false)
	inputType.value = value
}

const handleMask = ()=>{
	if(commentConfigReactive.isCommentLimit) return
	emits("update:showEmoji", false)
	setTimeout(()=>{inputType.value = true},100)
}

const onChange = (e) => {
	commentVal.value = (e.detail as string).trim()
}

const handleEmoji = () => {
	if (!commentConfigReactive.isCommentLimit) emits("update:showEmoji", !props.showEmoji)
}

const clickEmoji = (val) => {
	if (!commentConfigReactive.isCommentLimit) commentVal.value += val;
	emits("update:showEmoji", false)

};

const handleSend = (value) => {
	if (!commentConfigReactive.isCommentLimit){
		emits("send", value)
	}else{
		uni.showToast({
          title: `已暂时关闭评论`,
          icon: "none",
          mask: true,
      })
	}
}
</script>

<style scoped lang="scss">
.send-box {
	padding: 20rpx 24rpx;
	display: flex;
	align-items: center;
	height: 80rpx;
	padding-bottom: 0rpx;
	.input-box {
		flex: 1;
		display: flex;
		overflow: hidden;
		.input-mask {
			min-height: 38prx;
			width: 100%;
			background: #F3F3F3;
			border-radius: 36rpx;
			padding:12rpx 24rpx 16rpx;
			white-space: nowrap;
			text-overflow: ellipsis;
			overflow: hidden;
			box-sizing: border-box;
			color: #666666;
			font-size: 28rpx;
		}
	}

	.enter {
		display: flex;
		align-items: flex-end;

		.enter-item {
			display: flex;
			align-items: center;
			height: 66prx;
			.expression {
				display: flex;
				margin-left: 16rpx;
				margin-right: 20rpx
			}

			.send {
				background: #4DA4FF;
				color: #ffffff;
				width: 120rpx;
				height: 64rpx;
				border-radius: 36rpx;
				text-align: center;
				line-height: 64rpx;
				font-size: 28rpx;
			}
		}
	}
}

.emoji {
	box-sizing: border-box;
	display: flex;
	flex-wrap: wrap;
	overflow-y: auto;
	height: 300rpx;
	opacity: 1;
	animation-duration: 0.3s;
	.emoji-item {
		margin-bottom: 10rpx;
		width: 10%;
		font-size: 38rpx;
		justify-content: center;
		display: flex;
	}
}

@keyframes slideUp {
	from {
		transform: translateY(100%);
		height: 0rpx;
	}

	to {
		transform: translateY(0);
		height: 300rpx;
	}
}
@keyframes slideDown {
	from {
		transform: translateY(100%);
		height: 300rpx;
	}

	to {
		transform: translateY(0);
		height: 0rpx;
	}
}
.slide-up {
	animation-name: slideUp;
	padding:12rpx 24rpx 24rpx;
}

.slide-down {
	animation-name: slideDown;
	height: 0rpx;
	visibility: hidden;
}
</style>
