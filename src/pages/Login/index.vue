<template>
	<view class='base-page' :style="{'background-image': `url(${LoginBackground})`}" @click="showList.msgShow = false">
		<van-loading v-if='isLoadingRef' type="spinner" style="position: absolute;top:50%;left: 50%;transform: translate(-50%,-50%);"/>
		<template v-else>
      <van-nav-bar :customStyle="customStyle">
        <view slot="title">
          <text style="font-size:32rpx;font-weight: 400;color: #000000">用户登录</text>
        </view>
        <view slot="left" @click="_navigateBack">
          <van-icon name="arrow-left" size="40rpx" custom-style="color: #000000"/>
        </view>
      </van-nav-bar>
			<view class="loginImg">
				<van-image v-if="Home.imgPath" round width="160rpx" height="160rpx" :src="Home.imgPath" />
        <view v-if="Home.name" style="margin-top: 16rpx">{{ Home.name }}</view>
			</view>
			<view class="btn-wrapper">
        <template v-if="msg_active">
          <van-button  
            v-if='isNeedGetPhoneRef'
            :disabled='isErrorRef' 
            type="primary" 
            open-type="getPhoneNumber" 
            round 
            block 
            @getphonenumber="getPhoneHandler"
          >
					  手机号码快捷登录
				  </van-button>
          <van-button  
            v-else
            :disabled='isErrorRef' 
            type="primary" 
            round 
            block 
            @click="loginSuccess"
          >
            微信授权登录1
				  </van-button>
        </template>
        <van-button v-else :disabled='isErrorRef' type="primary" round block @click="showList.useShow = true">
          {{ isNeedGetPhoneRef?'手机号码快捷登录':'微信授权登录' }}
        </van-button>
        <view class="title-wrapper">
          <van-checkbox v-bind:value="msg_active" @change="msg_active = !msg_active" icon-size="28rpx">
            我已阅读、理解并同意
            <text style="color: #FF6864" @click="toAgreement(SystemPDFKeyEnum.Agreement)">《用户服务协议》</text>
            和
            <text style="color: #FF6864" @click="toAgreement(SystemPDFKeyEnum.Policy)">《隐私政策》</text>
          </van-checkbox>
        </view>
        <view v-if="showList.msgShow" class="message-box">
          <view class="triangle"></view>
          <view class="message-content">
            请先勾选，同意后再登录
          </view>
        </view>
			</view>
      <van-dialog 
        use-slot 
        :show="showList.useShow"
        title="温馨提示"
        :show-confirm-button="false"  
        :show-cancel-button="false"
        @close="showList.useShow = false" 
      >
        <view class="content">
          <view class="tip">
            请阅读、理解并同意
            <text style="color: #FF6864" @click="toAgreement(SystemPDFKeyEnum.Agreement)">《用户服务协议》</text>
            和
            <text style="color: #FF6864" @click="toAgreement(SystemPDFKeyEnum.Policy)">《隐私政策》</text>
          </view>
          <van-button 
            type="default" 
            round 
            @click="showList.useShow = false"
            custom-style="width: 40%;background-color: #F8F8F8;margin:0 10% 0 5%"
          >
            取消
          </van-button>
          <van-button 
           v-if='isNeedGetPhoneRef'
            type="primary" 
            round 
            @click="msg_active=true" 
            @getphonenumber="getPhoneHandler" 
            open-type=getPhoneNumber 
            custom-style="width: 40%; margin-right:5%"
          >
            确认同意
          </van-button>
          <van-button  
            v-else
            type="primary" 
            round 
            custom-style="width: 40%; margin-right:5%"
            @click="()=>{msg_active=true;loginSuccess()}"
          >
          确认同意
				  </van-button>
        </view>
      </van-dialog>
      <van-dialog 
        use-slot 
        :show="showList.tipShow"
        title="温馨提示"
        :show-confirm-button="false"  :show-cancel-button="false"
        @close="showList.tipShow = false" 
      >
        <view class="content">
          <view class="tip">
            暂时无法获取手机号快捷登录，将为您使用微信账户信息登录，你可以正常购物下单。
          </view>
          <van-button 
            type="default" 
            round 
            @click="showList.tipShow = false"
            custom-style="width: 40%;background-color: #F8F8F8;margin:0 10% 0 5%"
          >
            取消
          </van-button>
          <van-button 
            type="primary" 
            round 
            @click="loginSuccess" 
            custom-style="width: 40%; margin-right:5%"
          >
            确定
          </van-button>
        </view>
      </van-dialog>
		</template>
	</view>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue';
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import LoginBackground from "@/static/images/user/LoginBackground.png"
import { onShow } from '@dcloudio/uni-app';
import { getLoginCode } from '@/utils/wxSdkUtils/account';
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateBack, navigateTo, switchTab } from '@/routes/utils/navigateUtils';
import { clearAllStorage } from '@/utils/cache/storage';
import { accountLogin, getUserPhoneByCode } from '@/services/api/account';
import userRectInfo from "@/hooks/useRectInfo";
import {previewDocumentByUrl} from "@/utils/fileUtils";
import { homeHeaderInfo } from "@/services/api/home";
import {getAgreementByKey} from "@/services/api/system";
import {SystemPDFKeyEnum} from "@/enum/systemConfigEnum";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution";
const systemStore = useSystemStoreWithoutSetup();
const distributionStore = useDistributionStoreWithoutSetup();
const { getRectSizeInfo, rectInfo } = userRectInfo()
const userStore = useUserInfoStoreWithoutSetup();
const isNeedGetPhoneRef = ref(false)
const isLoadingRef = ref(true)
const msg_active = ref(false)
const showList = ref({
  useShow:false,
  tipShow:false,
  msgShow:true
})
const Home = ref({
  name:'',
  imgPath:''
})
let userInfo = null
let isErrorRef = ref(false)
const customStyle = computed(() => {
  return `
  background-color: transparent;
  z-index: 200;
  position: fixed;
  width: 100vw;
  padding-top: ${rectInfo.value.mTSize}px;
  top: -20rpx`
})

function _navigateBack(){
  navigateBack({
			fail: () => {
				switchTab({
					url: RouteName.Home
				})
			}
		})
}

onShow(async () => {
  homeHeaderInfo().then(res=>{
    Home.value.name = res.name
    Home.value.imgPath = res.imgPath
  }).catch(err=>{
    uni.showToast({
      title: `获取首页Logo失败:${err}`,
      icon: "none",
    });
  })
	if (userStore.token) {
		isLoadingRef.value = false
		// await switchTab({
    //   url: RouteName.Home
    // })
    _navigateBack()
	}
	else {
		try {
			isLoadingRef.value = true
			const _loginCode = await getLoginCode();
			userInfo = await accountLogin({
        code:_loginCode,
        sharingInfo: distributionStore.isDistributionScene ? distributionStore.distributorId : systemStore.sharingInfoKey,
        sharingType:distributionStore.isDistributionScene ? 2 : 1
      })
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
  showList.value.useShow = false
	const phoneCode = e.detail.code || ''
  const msg = e.detail.errMsg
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
			loginSuccess()
		}
		else if (msg != 'getPhoneNumber:fail user deny'){
      showList.value.tipShow = true
    }
	}
	catch (e) {
		userStore.setToken(null)
    showList.value.tipShow = true
		uni.hideLoading()
		uni.showToast({
			title: e,
			icon: "none",
		});
	}
}

function loginSuccess(){
  showList.value.tipShow = false
	userStore.setUserInfo(userInfo)
  userStore.setUnionId(userInfo.encryptUnionId)
	userStore.setToken(userInfo.token)
	userStore.setIsVip(userInfo.isPayMember)

	uni.hideLoading()
	uni.showToast({
		title: '登录成功!',
		icon: "none",
		mask: true,
		complete: () => {
			userInfo = null
			setTimeout(()=>{
				_navigateBack()
			},1000)
		}
	});
}

function quitLogin() {
	clearAllStorage();
	userStore.$reset()
	userInfo = null
	isErrorRef.value = false
  _navigateBack()
}
const toAgreement = async (key) => {
  getAgreementByKey(key).then(async res=> {
    const srcEndWith = res.value
    if (!srcEndWith) throw ('暂无内容');
    try{
      await previewDocumentByUrl(JSON.parse(srcEndWith).url)
    }catch(e){
      throw e
    }
  }).catch(e=>{
    console.log(e,'err');
    const text = e.errMsg || e;
    uni.showToast({
      title: text,
      icon: 'none',
    })
  })
}
</script>

<style lang='scss' scoped>
.base-page {
	width: 100vw;
	height: 100vh;
	box-sizing: border-box;
  background-color: #FFFFFF;
  background-repeat: no-repeat;
  background-size: 100vw;
	text-align: center;
  .loginImg{
    position: fixed;
    top: 354rpx;
    margin: 0 auto;
    width: 100vw;
  }
  .title-wrapper{
    text-align: left;
    margin-top: 32rpx;
    font-weight: 400;
    font-size: 28rpx;
    color: #666666;
    line-height: 33rpx;
    font-style: normal;
    text-transform: none;
  }
	.btn-wrapper {
    position: fixed;
    top: 808rpx;
    width: calc(100vw - 144rpx);
    margin: 0 72rpx;
	}
}
.content{
  color: #666666;
  padding: 20rpx 20rpx 48rpx 20rpx;
  .tip{
    text-align: left;
    font-size: 28rpx;
    margin: 0 20rpx 50rpx;
  }
}
.message-box {
  position: relative;
  padding: 12rpx 24rpx;
  border-radius: 4rpx;
  font-weight: 400;
  font-size: 24rpx;
  line-height: 32rpx;
  text-align: left;
  font-style: normal;
  text-transform: none;
  background-color: #333333;
  color:#FFFFFF;
  right: 16rpx;
  display: inline-block;
  float: left;
  .triangle {
    position: absolute;
    top: -16rpx;
    width: 0; height: 0;
    border-bottom: 16rpx solid #333333;
    border-left: 10rpx solid transparent;
    border-right: 10rpx solid transparent;
  }
}

::v-deep .checkbox-index--van-checkbox{
  align-items: unset !important;
}
::v-deep .checkbox-index--van-checkbox__label{
  padding-left: 4rpx;
}
::v-deep .checkbox-index--van-checkbox__icon--round{
  margin-top: 4rpx;
}
::v-deep .van-hairline--bottom:after{
  border-bottom-width: 0;
}
</style>
