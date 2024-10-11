<template>
	<van-popup round :show="_show" position="bottom" :custom-style="props.customStyle">
		<view class="popup-tit">
			<text>视频ID:{{ "xxxxxxxxxx" }}</text>
			<van-image @click="onClose" round width="40rpx" height="40rpx"  fit="contain" :src="CloseIcon"/>
		</view>
		<scroll-view :scroll-y="true" class="popup-scroll" @scrolltolower="handleLoad">
			<view class="popup-container">
				<view class="popup-content" v-for="(item,index) in comm" :key="item.id">
					<view class="con-img">
						<van-image round width="64rpx" height="64rpx" style="border-radius:32rpx" fit="contain" :src="DefaultAvatar"/>
					</view>
					<view class="con-msg">
						<text>{{ item.name }}</text>
						<text class="msg-comment">{{ item.con }}</text>
						<view class="msg-bottom">
							<view class="announce">
								<text>{{ item.time }}</text>
								<text class="delete" @click="deleteCon">删除</text>
							</view>
							<view class="upvote" @click="debounceInitValue(index,item.isUpovte)">
								<van-image round width="32rpx" height="32rpx" fit="contain" :src="item.isUpovte == 1 ? Upvote:NoUpvote"/>
								<text style="margin-left: 8rpx">{{ item.upovteNum }}-{{  item.isUpovte }}</text>
							</view>
						</view>
					</view>
				</view>	
				<LoadLoading :show="isLoadLoading" />
			</view>
		</scroll-view>
		<!-- <view class="search-box">
			<van-search :value="modal.title" shape="round" :clearable="false" @focus="showAction = true"
				placeholder="我也来说两句" :show-action="showAction" @search="onSearch" @cancel="onCancel" />
		</view> -->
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
interface Props {
	show: boolean;
	safeBottom: boolean;
	customStyle: StyleValue;
}
export interface CourseInfo {
	title: string;
	courseId:string;
}
const props = withDefaults(defineProps<Props>(), {
	show: true,
	safeBottom: true,
	customStyle: "height:50%;"
});
const emits = defineEmits<{
	(e: "update:show", val: boolean): void;
	(e: "refresh", val: CourseInfo): void;
}>();
const _show = computed({
	get: () => props.show,
	set: (val) => emits("update:show", val),
});
const isLoadLoading = ref(false)
const loadStatus = ref<"loading" | "noData">("loading");
const comm = ref([
	{
		name:'学习不打烊',
		con:"我说了两句，我再说两句，就两句，我相信大家都知道的讲的这两句是什么，所以我就说两句",
		time:"2024-10-11 11:00:00",
		id:'01',
		isUpovte:0,
		upovteNum:1234
	},
	{
		name:'高级牛',
		con:"高级牛的发表，我相信大家都知道的讲的这两句是什么",
		time:"2024-10-11 11:00:00",
		id:'02',
		isUpovte:1,
		upovteNum:1234
	},
	{
		name:'吗喽大神',
		con:"吗喽大神的发表，两字真言猛干",
		time:"2024-10-11 11:00:00",
		id:'03',
		isUpovte:1,
		upovteNum:1234
	},
	{
		name:'吗喽1号',
		con:"吗喽1号的发表，吗喽大神是真的强",
		time:"2024-10-11 11:00:00",
		id:'04',
		isUpovte:0,
		upovteNum:1234
	},
	{
		name:'我不是吗喽',
		con:"我不是吗喽的发表，我是吗喽救世主",
		time:"2024-10-11 11:00:00",
		id:'05',
		isUpovte:0,
		upovteNum:1234
	}
])
const showAction = ref<boolean>(false);
 //加载分页
const handleLoad = () => {
   
};
const onClose = () => {
	_show.value = false;
};
const deleteCon = ()=>{
	isLoadLoading.value = !isLoadLoading.value
}
const debounceInitValue = (index,state)=>{
  return _debounce(handlUpvote,2000)(index,state)
}
function handlUpvote(index,state){
	console.log('点赞',index,state);
	comm.value[index].isUpovte = state == 1?0:1
}
const onSearch = (e) => {
	// modal.value.title = (e.detail as string).trim();
}
const onCancel = () => {
	// modal.value.title = "";
};
const handleClick = (item:CourseInfo) => {
	emits("refresh", {...item});
	_show.value = false;
};
watch(
	() => props.show,
	(val) => {
		if (val) {
			
		}
	}
);
</script>

<style scoped lang="scss">
.popup-scroll{
	height: calc(100% - 48rpx - 54rpx - 82rpx);
	box-sizing: border-box;
}
.popup-tit,.popup-container{
	font-size: 24rpx;
	padding: 16rpx 24rpx;
	color: #999999;
}
.popup-tit{
	display: flex;
    justify-content: space-between;
    align-items: center;
}
.popup-container{
	height: calc(100%);
	box-sizing: border-box;
	.popup-content{
		display: flex;
		width: 100%;
		margin-bottom: 12px;
		.con-img{
			margin-right: 16rpx;
		}
		.con-msg{
			display: flex;
			flex-direction: column;
			width: 100%;
			.msg-comment{
				color: #333333;
				font-size: 28rpx;
				margin: 8rpx 0;
			}
			.msg-bottom{
				display: flex;
				justify-content: space-between;
				align-items: center;
				.upvote,.announce{
					display: flex;
					align-items: center;
					.delete{
						color: #666666;
						margin-left: 32rpx;
					}
				}
			}
		}
	}
}
</style>
