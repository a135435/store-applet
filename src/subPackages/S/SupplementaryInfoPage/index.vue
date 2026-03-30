<template>
  <view class="supplementary-info-page">
    <!-- <view v-if="showTip" class="tip-container" :class="{'show-tip':tipContent == '请点击微信默认昵称观看视频'}">
      <view class="tip-content">{{tipContent}}</view>
      <view class="tip-arrow">
        <van-image width="128rpx" height="128rpx" :src="TipSrc" class="arrow-img"></van-image>
      </view>
    </view> -->
    <view class="content">
      <button :open-type="userStore.token ? 'chooseAvatar' : ''" @chooseavatar="updateAvtar">
        <view v-if="userInfo.avatarImg">
          <van-image round width="184rpx" height="184rpx" :src="userInfo.avatarImg"></van-image>
        </view>
        <view v-else class="upload-container">
          <van-image round width="64rpx" height="64rpx" :src="uploadImgSrc"></van-image>
          <text style="margin-top: 10rpx;">点击上传</text>
        </view>
      </button>
      <view class="nickname-container">
        <text class="label">昵称</text>
        <input type="nickname" v-model="userInfo.nickname" placeholder="请输入微信昵称" class="input" :focus="nicknameFocus" @blur="(e) => nicknameFocus = false"
          @change="onNicknameChange" @confirm="onNicknameConfirm" />
      </view>
    </view>
    <button class="watch-btn" :class="{ 'disabled-btn2': !isFormValid || !userInfo.nickname }"
      :open-type="openTypeForWatch" @chooseavatar="updateAvtar" @click="handleWatch">立即观看</button>
    <view class="watch-btn-container">
      <image style="width: 36rpx; height: 36rpx;" :src="NoticeSrc"></image>
      <text class="label">请上传头像和昵称，完成后即可观看视频</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { navigateTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
import uploadImgSrc from "@/static/images/user/upload.png"
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/S/cache/config";
import { completeUserInfo } from "@/services/api/S/account";
import { upsgloadImg } from '@/services/api/S/system';
import { onLoad } from "@dcloudio/uni-app";
import NoticeSrc from "@/static/images/user/notice.png"
// import TipSrc from "@/static/images/user/tip.png"
const codeStorage = createCacheStorage(CacheConfig.Code)
const userStore = useUserStoreWithoutSetup();
const isStoreLive = ref(false)
const isDemo = ref(false)
const showTip = ref(false)
// const tipContent = ref('请点击微信默认头像观看视频')

onLoad((options) => {
  userInfo.value.avatarImg = ''
  userInfo.value.nickname = ''
  isStoreLive.value = options.isStoreLive == 1 ? true : false
  isDemo.value = options.isDemo == 1 ? true : false
})

const userInfo = ref({
  avatarImg: '',
  nickname: ''
});

const newAvatarImgRef = ref('')
const nicknameFocus = ref(false)
const submitting = ref(false)

// 显示提示容器的函数
// const showTipContainer = () => {
//   setTimeout(() => {
//     showTip.value = true;
//   }, 500);
// };
const isFormValid = computed(() => {
  return userInfo.value.avatarImg && userInfo.value.avatarImg != 'https://thirdwx.qlogo.cn/mmopen/vi_32/5VyzJw8GtQycSjzaMvGeb1wELy5z260OYl8kXa7Mq9PicQ9gAybibFUFUAiafUDjEYiciaK8Dr2M7r6MibafZPAVbrmA/132';
});
const openTypeForWatch = computed(() => {
  return !isFormValid.value && userStore.token ? 'chooseAvatar' : ''
})
const MAX_SIZE = 50 * 1024; // 50KB限制
const updateAvtar = async (e) => {
  try {
    const image = e.detail.avatarUrl
    const fs = wx.getFileSystemManager();
    const fileInfo: any = await new Promise((resolve, reject) => {
      fs.getFileInfo({
        filePath: image,
        success: (fileRes) => resolve(fileRes),
        fail: (err) => reject(err)
      });
    });
    if (fileInfo.size > MAX_SIZE) {
      wx.showToast({
        title: '图片不能超过50KB',
        icon: 'none'
      });
    } else {
      uni.showLoading({
        title: '图片上传中...',
        icon: 'none'
      });
      userInfo.value.avatarImg = image
      const src = await upsgloadImg({
        filePath: image
      }) as string
      newAvatarImgRef.value = src
      uni.hideLoading()
      setTimeout(() => {
        nicknameFocus.value = true
      }, 50)
    }
  } catch (error) {
    wx.showToast({
      title: '获取信息失败',
      icon: 'none'
    });
    uni.hideLoading()
    console.log('文件信息获取失败:', error);
  }
};

const tryAutoSubmit = () => {
  if (submitting.value) return
  if (userInfo.value.nickname && isFormValid.value) {
    submitting.value = true
    handleWatch().finally(() => {
      submitting.value = false
    })
  }
}
// @focus="onNicknameFocus" @blur="onNicknameBlur"
// const onNicknameFocus = () => {
//   tipContent.value = '请点击微信默认昵称观看视频'
// }

// const onNicknameBlur = () => {
//   tipContent.value = '请点击微信默认头像观看视频'
// }

const onNicknameChange = () => {
  tryAutoSubmit()
}

const onNicknameConfirm = () => {
  tryAutoSubmit()
}

const handleWatch = async () => {
  if(!userInfo.value.avatarImg) return
  if(!userInfo.value.nickname){
    uni.showToast({
      title: '请点击选中微信昵称',
      icon: 'none',
    });
    setTimeout(() => {
      nicknameFocus.value = true
    }, 500)
    return
  }
  // if(!userInfo.value.nickname || !userInfo.value.avatarImg){
    // tipContent.value = !userInfo.value.nickname ? '请点击微信默认头像观看视频' : '请点击微信默认昵称观看视频'
    // showTipContainer()
  //   return
  // }
  try {
    showTip.value = false;
    uni.showLoading({
      title: '加载中',
    })
    const res = await completeUserInfo({
      nickname: userInfo.value.nickname,
      img: newAvatarImgRef.value
    })
    uni.hideLoading()
    // 存储用户信息
    userStore.setUserInfo({
      ...userStore.userInfo,
      avatarImg: res,
      name: userInfo.value.nickname
    });
    getGoto()
  } catch (error) {
    uni.hideLoading()
    uni.showToast({
      title: '完善用户信息失败' + error,
      icon: "none",
      message: error,
    });
  }
};

const getGoto = () => {
  if (isStoreLive.value) {
    navigateTo({
      url: RouteName.StoreLive,
    });
  } else if (isDemo.value) {
    navigateTo({
      url: RouteName.Demo,
    });
  }
  else {
    uni.showToast({
      title: `您当前无权限观看该内容`,
      icon: "none",
    });
    codeStorage.remove()
  }
}
// const handleAvatarClick = () => {
//   showTipContainer()
// }
</script>

<style lang="less" scoped>
.supplementary-info-page {
  width: 100%;
  min-height: 100vh;
  background-color: #F8F8F8;
  padding-top: 32rpx;
}

.content {
  display: flex;
  box-sizing: border-box;
  flex-direction: column;
  align-items: center;
  padding: 40rpx 40rpx 0 40rpx;
  margin: 0 32rpx 32rpx 32rpx;
  border-radius: 24rpx;
  background-color: #FFFFFF;
}

.avatar-container {
  width: 184rpx;
  height: 184rpx;
  margin-bottom: 40rpx;
  margin-top: 20rpx;

  .avatar {
    width: 100%;
    height: 100%;
    border-radius: 50%;
  }
}

.upload-container {
  width: 184rpx;
  height: 184rpx;
  background-color: #F8F8F8;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  font-size: 28rpx;
  color: #999999;
}


.nickname-container {
  width: 100%;
  height: 88rpx;
  background: #F8F8F8;
  box-sizing: border-box;
  margin: 0 40rpx 40rpx 40rpx;
  display: flex;
  align-items: center;
  padding: 0 30rpx;
  border-radius: 24rpx;
  font-weight: bold;

  .label {
    font-size: 28rpx;
    color: #666;
    margin-right: 40rpx;
    font-size: 32rpx;
  }

  .input {
    color: #999999;
    font-size: 32rpx;
  }
}


.watch-btn {
  height: 88rpx;
  background-color: #FE2B54;
  color: #fff;
  font-size: 40rpx;
  border-radius: 24rpx;
  border: none;
  font-weight: bold;
  line-height: 88rpx;
  cursor: pointer;
  text-align: center;
  margin:32rpx;
}
.watch-btn-container {
  display: flex;
  align-items: center;
  margin: 30rpx 40rpx;
  .label {
    font-size: 32rpx;
    color: #333333;
    margin-left: 10rpx;
    font-weight: 500;

  }
}

.disabled-btn {
  background-color: #ffbfcc;
}

button::after {
  border: none;
}

button {
  position: relative;
  display: block;
  margin-left: auto;
  margin-right: auto;
  margin-bottom: 40rpx;
  padding-left: 0px;
  padding-right: 0px;
  box-sizing: border-box;
  // font-size: 18px;
  text-align: center;
  text-decoration: none;
  // line-height: 1;
  line-height: 1.35;
  // border-radius: 5px;
  -webkit-tap-highlight-color: transparent;
  overflow: hidden;
  color: #000000;
  background-color: transparent;
  width: auto;
  height: auto;
  text-align: end;
}
// 提示容器样式
.tip-container {
  position: fixed;
  top: 54%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  .tip-content {
    background-color: rgba(0, 0, 0, 0.7);
    color: #fff;
    padding: 20rpx 40rpx;
    border-radius: 20rpx;
    font-size: 36rpx;
    font-weight: bold;
    text-align: center;
    background-color: #FE2B54;
    white-space: nowrap;
  }
  // 箭头样式
  .tip-arrow {
    width: 128rpx;
    height: 128rpx;
    // width: 0;
    // height: 0;
    // border-left: 20rpx solid transparent;
    // border-right: 20rpx solid transparent;
    // border-top: 20rpx solid #FE2B54;
    // margin-top: 10rpx;
  }
}
.show-tip {
  top: 38%;
}

</style>
