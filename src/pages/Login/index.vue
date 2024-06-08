<template>
	<view class='base-page'>
		<van-loading v-if='isLoadingRef' type="spinner" style="position: absolute;top:50%;left: 50%;transform: translate(-50%,-50%);"/>
		<template v-else>
			<view>
				<van-image round width="160rpx" height="160rpx" :src="defaultAvatarSrc" />
			</view>
			<view class="title-wrapper">
				<p class="title">申请获取以下权限</p>
				<p class="sub-title">获得你的公开信息（头像、昵称等)</p>
			</view>
			<view class="btn-wrapper">
				<van-button v-if='isNeedGetPhoneRef' :disabled='isErrorRef' type="primary" open-type="getPhoneNumber" round block @getphonenumber="getPhoneHandler">
					微信授权登录
				</van-button>
				<van-button v-else :disabled='isErrorRef' type="primary" round block @click="loginSuccess">
					微信授权登录
				</van-button>
				<view style="margin-top: 24rpx;">
					<van-button color="#F8F8F8" round block @click="quitLogin">
						<text style="color:#666666">
							暂不登录
						</text>
					</van-button>
				</view>
			</view>
		</template>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import { onShow } from '@dcloudio/uni-app';
import defaultAvatarSrc from "@/static/images/prescription/defaultAvatar.jpg"
import { getLoginCode } from '@/utils/wxSdkUtils/account';
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateBack, navigateTo, switchTab } from '@/routes/utils/navigateUtils';
import { clearAllStorage } from '@/utils/cache/storage';
import { accountLogin, getUserPhoneByCode } from '@/services/api/account';

const userStore = useUserInfoStoreWithoutSetup();
const isNeedGetPhoneRef = ref(false)
const isLoadingRef = ref(true)
let userInfo = null
let isErrorRef = ref(false)
onShow(async () => {
	if (userStore.token) {
		isLoadingRef.value = false
		switchTab({
			url: RouteName.Cate
		})
	}
	else {
		try {
			isLoadingRef.value = true
			const _loginCode = await getLoginCode()
			userInfo = await accountLogin({code:_loginCode})
			if(userInfo.mobile){
				isNeedGetPhoneRef.value = false
			}
			else{
				isNeedGetPhoneRef.value = true
			}
			isErrorRef.value = false
		}
		catch (e) {
			isErrorRef.value = true
			uni.showToast({
				title: `${e}，请刷新后重试`,
				icon: "none",
			});
		}
		finally{
			isLoadingRef.value = false
		}
	}
})

async function getPhoneHandler(e) {
	const phoneCode = e.detail.code || ''
	try {
		if(phoneCode){
			uni.showLoading({
				title: '登录中...',
				mask: true,
			})
			userStore.setToken(userInfo.token)
			let mobile = await getUserPhoneByCode(phoneCode)
			if(mobile){
				userInfo.mobile = mobile
			}
			// loginSuccess()
		}
		else{
			uni.showToast({
				title: '获取手机号暂不可用，请联系相关人员',
				icon: "none",
			});
		}
	} 
	catch (e) {
		userStore.setToken(null)
		uni.hideLoading()
		uni.showToast({
			title: e,
			icon: "none",
		});
	}
	finally{
		loginSuccess()
	}
}

function loginSuccess(){
	userStore.setUserInfo(userInfo)
	userStore.setToken(userInfo.token)
	uni.hideLoading()
	uni.showToast({
		title: '登录成功!',
		icon: "none",
		mask: true,
		complete: () => {
			userInfo = null
			setTimeout(()=>{
				navigateBack({
					fail: () => {
						switchTab({
							url: RouteName.Cate
						})
					}
				})
			},1000)
		}
	});
}

function quitLogin() {
	clearAllStorage();
	userStore.$reset()
	userInfo = null
	isErrorRef.value = false
	navigateBack({
		fail: () => {
			switchTab({
				url: RouteName.Cate
			})
		}
	})
}

</script>

<style lang='scss'>
.base-page {
	width: 100vw;
	height: 100vh;
	box-sizing: border-box;
	padding: 64rpx 80rpx;
	text-align: center;

	.title-wrapper {
		width: 100%;
		margin-top: 64rpx;

		.title {
			color: #333333;
			line-height: 40rpx;
			font-weight: 400;
			font-size: 32rpx;
			margin-bottom: 24rpx;
		}

		.sub-title {
			color: #666666;
			line-height: 40rpx;
			font-size: 28rpx;

		}
	}

	.btn-wrapper {
		margin-top: 112rpx;
	}
}
</style>
