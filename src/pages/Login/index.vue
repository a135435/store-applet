<template>
	<view class='base-page'>
		<van-button 
			type="primary"
			round 
			block  
			open-type="getPhoneNumber"
			@getphonenumber="getPhoneNumber"						
		>
			微信一键授权登录
		</van-button>
	</view>
</template>

<script>
	import {createStorage} from "@/utils/cache/storage.js"
	import {STORAGE_NAME,RESULT_TYPE} from '@/utils/constants.js'
	const checkLoginStatus = ()=>{
		const phoneStorage = createStorage({key:STORAGE_NAME.PHONE});
		const sceneStorage = createStorage({key:STORAGE_NAME.SCENE});
		const scene = sceneStorage.get();
		console.log('checkScene',scene)
		const code = phoneStorage.get();
		console.log('checkCode',code)
		if(!scene || scene === 'undefined'){
			console.log('no scene');
			return;
		}
		else if(code && scene){
			console.log('scene: ',scene);
			return;
		}
	}
	
	export default {
		setup(){
			const getPhoneNumber=(e)=>{	
				console.log(e);
				if (e.detail.errMsg == 'getPhoneNumber:fail user deny') {
				    console.log('用户拒绝提供手机号');
				}
				else {
					const {code} = e.detail;
					const phoneStorage = createStorage({key:STORAGE_NAME.PHONE});
					phoneStorage.set(code)
					console.log('csPhone',code)
					// checkLoginStatus()
				}
			}
			return {
				getPhoneNumber
			}
		},
		onShow(){
			// checkLoginStatus()
		},
	}
</script>

<style lang='scss'>
	.mask_layer{
		width: 100vw;
		height: 100vh;
		background-color: #ddd;
	}
</style>
