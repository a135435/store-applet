<template>
	<view class="category-box">
		<view class="header-search-box" :style="customStyle">
			<view class="search-box" :style="{height:`${rectInfo.rectbtnHeight}px`}">
				<van-search shape='round' :value='modal.keyword' @change='handleChange' placeholder="商品名称" />
			</view>
		</view>
		<view class="content-box">
		   <SideBar :sideList="sidebarList" v-model:value="modal.activeKey"></SideBar>
		   <view class="content-detail" >
			 <view class="detail-title">{{sidebarContent.title}}</view>
			 <div class="card-list">
				 <view class="card-item" v-for="item in sidebarContent.list" @click="handleNav('goods','111')" :key="item.id">
				    <Card :cardInfo='item'></Card>
				 </view>
			 </div>
		   </view>
		</view>
	</view>
</template>

<script lang="ts" setup>
	import { ref, watch, computed } from "vue"
	import { useRectInfo } from "./hooks/index"
	import { onLoad } from "@dcloudio/uni-app";
	import SideBar from "./components/SideBar.vue";
	import Card from "./components/Card/index.vue";
	import type { Option } from "./types";
	const { getRectSizeInfo, rectInfo } = useRectInfo()
	const initParams = {
		keyword: '',
		activeKey:'',
	}
	const modal = ref({ ...initParams })
	const sidebarList = ref<Option[]>([
		{
			value:'',
			label:'全部'
		},
		{
			value:1,
			label:'保健品1'
		},
		{
			value:2,
			label:'保健品2'
		},
		{
			value:3,
			label:'保健品3'
		},
		{
			value:4,
			label:'保健品4'
		},
		{
			value:5,
			label:'保健品5'
		},
	])
	const sidebarContent = ref({
		title:"保健品",
		list:[
			{
				img:"https://img2.baidu.com/it/u=396436058,219850851&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1709139600&t=7210039ab290be469c687c2247f35029",
				isdrug:true,
				title:"山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算",
				subTitle:"药品描述啊阿斯顿药品描述啊阿斯顿药品描述啊阿斯顿药品描述啊阿斯顿",
				id:"1",
				price:"128",
				stockStatus:1,
				type:1,
			},
			{
				img:"https://img2.baidu.com/it/u=396436058,219850851&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1709139600&t=7210039ab290be469c687c2247f35029",
				isdrug:true,
				title:"山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算",
				subTitle:"药品描述啊阿斯顿药品描述啊阿斯顿药品描述啊阿斯顿药品描述啊阿斯顿",
				id:"1",
				price:"128",
				stockStatus:0,
				type:2,
			},
			{
				img:"https://img2.baidu.com/it/u=396436058,219850851&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1709139600&t=7210039ab290be469c687c2247f35029",
				isdrug:true,
				title:"山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算山沟啊实打实打算",
				subTitle:"药品描述啊阿斯顿药品描述啊阿斯顿药品描述啊阿斯顿药品描述啊阿斯顿",
				id:"1",
				price:"128",
				stockStatus:1,
				type:3,
			},
		]
	})
	const customStyle = computed(() => {
		return {
			paddingTop: `${rectInfo.value.mTSize}px`,
			paddingBottom: `${rectInfo.value.mBSize}px`,
			paddingLeft: `${rectInfo.value.mLSize}px`,
			paddingRight:`${rectInfo.value.rectbtnWidth + (rectInfo.value.mLSize*2)}px`,
		}
	})
	const handleChange = (val) => {
		console.log(val)
	}
	const handleNav = (type:'goods',id:string)=>{
		const urlMap = {
			goods:'/pages/Category/goodsDetail/index'
		}
		console.log(1111)
		uni.navigateTo({
			url:`${urlMap[type]}?id=${id}`
		})
	}
	onLoad(async () => {
		//获取头部信息
		getRectSizeInfo()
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
		.content-box{
			flex: 1;
			display: flex;
			.content-detail{
				width: calc(100vw - 150rpx);
				flex: 1;
				background-color: #fff;
				box-sizing: border-box;
				padding: 20rpx;
				.detail-title{
					margin-bottom: 20rpx;
					color: #666666;
				}
				.card-list{

				}
			}
		}
	}
	:deep .van-search{
		padding: 0 !important;
	}
</style>