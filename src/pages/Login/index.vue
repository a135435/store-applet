<template>
	<view class='base-page'>
		<van-button 
			type="primary"
			round 
			block  
			@click="loginHandler"					
		>
			微信一键授权登录
		</van-button>
	</view>
</template>

<script setup lang="ts">
import { accountLogin } from '@/services/api/account';
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import { onShow } from '@dcloudio/uni-app';
const userStore = useUserInfoStoreWithoutSetup();
	let _loginCode = null
	onShow(()=>{
		if(userStore.token){
			uni.switchTab({
					url:`/pages/Category/index`
				})
		}
		else{
			wx.login({
				success: (res) => {
					_loginCode = res.code
				},
				fail:(err)=>{
					console.log(err);
				}
		
			})
		}
	})
	async function loginHandler(){
		try{
			const resp = await accountLogin({
				code:_loginCode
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
				uni.switchTab({
					url:`/pages/Category/index`
				})
			}
		}
		catch(e){
			console.log(e);
		}
	}
	
</script>

<style lang='scss'>
	.mask_layer{
		width: 100vw;
		height: 100vh;
		background-color: #ddd;
	}
</style>
