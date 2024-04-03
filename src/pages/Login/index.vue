<template>
	<view class='base-page'>
		<view>
			<van-image
 				round
 				width="160rpx"
 				height="160rpx"
 				:src="defaultAvatarSrc"
			/>
		</view>
		<view class="title-wrapper">
			<p class="title">申请获取以下权限</p>
			<p class="sub-title">获得你的公开信息（头像、昵称等)</p>
		</view>
		<view class="btn-wrapper">
			<van-button 
				type="primary"
				open-type="getPhoneNumber"
				round 
				block  
				@getphonenumber="loginHandler"					
			>
				微信授权登录
			</van-button>
			<view style="margin-top: 24rpx;">
				<van-button 
					color="#F8F8F8"
					round 
					block  
					@click="quitLogin"					
				>
					<text style="color:#666666">
						暂不登录
					</text>
				</van-button>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { accountLogin } from '@/services/api/account';
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import { onShow } from '@dcloudio/uni-app';
import defaultAvatarSrc from  "@/static/images/prescription/defaultAvatar.jpg"
import { getLoginCode } from '@/utils/wxSdkUtils/account';
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateBack, navigateTo, switchTab } from '@/routes/utils/navigateUtils';
const userStore = useUserInfoStoreWithoutSetup();
	let _loginCode = null
	onShow(async()=>{
		if(userStore.token){
			// switchTab({
			// 	url:RouteName.Cate
			// })
			navigateTo({
				url:RouteName.GoodsDetail,
				props:{
					id:'1772917873057013762'
				}
			})
		}
		else{
			try{
				_loginCode = await getLoginCode()
			}
			catch(e){
				_loginCode = null
			}
		}
	})
	async function loginHandler(e){
		const phoneCode = e.detail.code || ''
		try{
			const resp = await accountLogin({
				code:_loginCode,
				phoneCode
			})
			const { gender , nickName , mobile , name , idNo , token } = resp
			const userInfo = {
				gender,
				nickName,
				mobile,
				name,
				idNo
			}
			userStore.setUserInfo(userInfo)
			if(token){
				userStore.setToken(token)
				// navigateBack({
				// 	fail:()=>{
				// 		switchTab({
				// 			url:RouteName.Cate
				// 		})
				// 	}
				// })
				navigateTo({
					url:RouteName.GoodsDetail,
					props:{
						id:'1772917873057013762'
					}
				})
				// const index = getCurrentPages().length
				// if(index != 1){
				// 	uni.navigateBack()
				// }
				// else{
				// 	uni.switchTab({
				// 		url:`/pages/Category/index`
				// 	})
				// }
				
			}
		}
		catch(e){
			console.log(e);
		}
	}
	function quitLogin(){
		navigateBack()
	}
	
</script>

<style lang='scss'>
.base-page{
	width: 100vw;
	height: 100vh;
	box-sizing: border-box;
	padding:64rpx 80rpx;
	text-align: center;
	.title-wrapper{
		width: 100%;
		margin-top: 64rpx;
		.title{
			color: #333333;
			line-height: 40rpx;
			font-weight: 400;
			font-size: 32rpx;
			margin-bottom: 24rpx;
		}
		.sub-title{
			color: #666666;
			line-height: 40rpx;
			font-size: 28rpx;
			
		}
	}
	
	.btn-wrapper{
		margin-top: 112rpx;
	}
}
	
</style>
