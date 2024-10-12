<template>
    <view>
		<view class="send-box">
			<van-field :value="commentVal" v-if="inputType" :custom-style="customStyle" @change="onChange"
				style="flex:1"  type="textarea" :autosize=" { minHeight: 10 }" :auto-focus="isAutofocus" :cursor="commentVal.length"  placeholder="我也来说两句" :border="false"
				@blur="handleInput(false)"
			/>
			<van-field :value="commentVal" v-else :custom-style="customStyle" 
				style="flex:1"  type="text" placeholder="我也来说两句" :border="false"
				@focus="handleInput(true)"
			/>
			<view class="enter">
				<view class="enter-item">
					<van-image @click="handleEmoji" round width="48rpx" height="48rpx" class="expression" fit="contain" :src="Expression"/>
					<view class="send" bind:tap="onClick">发送</view>
				</view>
			</view>
		</view>
		<view class="emoji" v-if="props.showEmoji">
			<view v-for="(item,index) in emojiList" :key="index" class="emoji-item" @click="clickEmoji(item)">
				<text>{{item}}</text>
				<!-- <van-image @click="" round width="48rpx" height="48rpx" class="expression" fit="contain" :src="Expression"/> -->
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import Expression from "@/static/images/videoComment/expression.png"
const props = withDefaults(defineProps<{
    showEmoji: boolean;
}>(), {
	showEmoji: false,
});
const emits = defineEmits<{
	(e: "update:showEmoji", val: boolean): void;
}>();
const customStyle = "background:#F3F3F3;border-radius: 36rpx;padding: 4px 12px;"
const commentVal = ref<string>('')
const inputType = ref<boolean>(false);
const isAutofocus = ref<boolean>(false);
const emojiList = [
	"😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","😍",
	"🤩","😘","😗","☺","😚","😙","😋","😛","😜","🤪","😝","🤑","🤗",
	"🤭","🤫","🤔","🤐","🤨","😐","😑","😶","😏","😒","🙄","😬","🤥",
	"😌","😔","😪","🤤","😴","😷","🤒","🤕","🤢","🤮","🤧","😵","🤯",
	"🤠","😎","🤓","🧐","😕","😟","🙁","☹","😮","😯","😲","😳","😦",
	"😧","😨","😰","😥","😢","😭","😱","😖","😣","😞","😓","😩","😫",
	"😤","😡","😠","🤬","😀"
]
const onSearch = (e) => {
	commentVal.value = (e.detail as string).trim();
}
const onCancel = () => {
	// commentVal.value = "";
};
const handleInput = (value) => {
	if(value)emits("update:showEmoji", false)
	inputType.value = value
	isAutofocus.value = value
}
const onChange = (e) => {
	commentVal.value = e.detail
}
const handleEmoji = ()=>{
	emits("update:showEmoji", !props.showEmoji)
}
const clickEmoji = (val) => {
	commentVal.value += val;
	emits("update:showEmoji", false)
	
};
</script>

<style scoped lang="scss">
.send-box{
	padding: 20rpx 24rpx;
	display: flex;
	.enter{
		display: flex;
		align-items: flex-end;
		.enter-item{
			display: flex;
			align-items: center;
			.expression{
				display: flex;
				margin-left: 16rpx;
				margin-right: 20rpx
			}
			.send{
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
.emoji{
	height: 300rpx;
	padding:24rpx;
	box-sizing: border-box;
	display: flex;
    flex-wrap: wrap;
	overflow-y: auto;
	.emoji-item{
		margin-bottom: 10rpx;
		width: 10%;
		justify-content: center;
		display: flex; 
		height: 48rpx;
	}
}
</style>
