<template>
	<view>
		<view class="send-box">
			<!-- <van-field :value="commentVal" :maxlength="128" :custom-style="customStyle" @change="onChange"
				style="flex:1"  type="textarea" :autosize=" { minHeight: 12,maxHeight:inputType?100:12 }" :cursor="commentVal.length"  :placeholder="isInput ? '暂时关闭评论':'我也来说两句'" :border="false"
				@blur="handleInput(false)"
				@focus="handleInput(true)"
			/> -->
			<!-- <van-field :value="commentVal" :disabled="isInput" v-else :custom-style="customStyle" 
				style="flex:1"  type="text" :placeholder="isInput ? '暂时关闭评论':'我也来说两句'" :border="false"
				@focus="handleInput(true)"
			/> -->
			<div class="input-box">
				<van-field :value="commentVal" v-if="inputType" :maxlength="128" :custom-style="customStyle"
					@change="onChange" style="flex:1" type="textarea" :autosize="{ maxHeight: 100 }" :auto-focus="true"
					:cursor="commentVal.length" :placeholder="isInput ? '暂时关闭评论' : '我也来说两句'" :border="false"
					@blur="handleInput(false)" />
				<view class="input-mask" :style="{color: !commentVal ? '#999999' : '#666666'}" @click="inputType = true" v-else>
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
				<!-- <van-image @click="" round width="48rpx" height="48rpx" class="expression" fit="contain" :src="Expression"/> -->
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import Expression from "@/static/images/videoComment/expression.png"
const props = withDefaults(defineProps<{
	showEmoji: boolean,
	isInput: boolean,
}>(), {
	showEmoji: false,
	isInput: false
});
const emits = defineEmits<{
	(e: "update:showEmoji", val: boolean): void;
	(e: "send", val: boolean): void;
}>();
const customStyle = "background:#F3F3F3;border-radius: 36rpx;padding: 4px 12px;"
const commentVal = ref<string>('')
const inputType = ref<boolean>(false);
const isAutofocus = ref<boolean>(false);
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
	return props.isInput ? '暂时关闭评论' : '我也来说两句'
})
const onSearch = (e) => {
	commentVal.value = (e.detail as string).trim();
}
const onCancel = () => {
	// commentVal.value = "";
};
const handleInput = (value) => {
	if (value) emits("update:showEmoji", false)
	inputType.value = value
	// isAutofocus.value = value
}
const onChange = (e) => {
	commentVal.value = e.detail
}
const handleEmoji = () => {
	if (!props.isInput) emits("update:showEmoji", !props.showEmoji)
}
const clickEmoji = (val) => {
	commentVal.value += val;
	emits("update:showEmoji", false)

};
const handleSend = (value) => {
	emits("send", value)
	setTimeout(() => {
		commentVal.value = ""
		isAutofocus.value = false
	}, 500)
}
</script>

<style scoped lang="scss">
.send-box {
	padding: 20rpx 24rpx;
	display: flex;
	align-items: center;

	.input-box {
		flex: 1;
		display: flex;
		overflow: hidden;

		.input-mask {
			width: 100%;
			background: #F3F3F3;
			border-radius: 18px;
			padding:16rpx 24rpx;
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
	height: 300rpx;
	padding: 24rpx;
	box-sizing: border-box;
	display: flex;
	flex-wrap: wrap;
	overflow-y: auto;
	animation-duration: 0.3s;

	.emoji-item {
		margin-bottom: 10rpx;
		width: 10%;
		justify-content: center;
		display: flex;
		height: 48rpx;
	}
}

@keyframes slideUp {
	from {
		transform: translateY(100%);
		opacity: 0;
		height: 0rpx;
	}

	to {
		transform: translateY(0);
		opacity: 1;
		height: 300rpx;
	}
}

// @keyframes slideDown {
//   from {
//     transform: translateY(0);
//     opacity: 1;

//   }
//   to {
//     transform: translateY(100%);
//     opacity: 0;

//   }
// }
.slide-up {
	animation-name: slideUp;
}

.slide-down {
	//   animation-name: slideDown;
	display: none !important;
}
</style>
