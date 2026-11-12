<template>
  <view class="app-auth">
    <van-nav-bar title="微信登录" left-arrow @click-left="goHome" />
    <view class="auth-body">
      <!-- 加载中 -->
      <template v-if="loading">
        <van-loading size="48rpx" color="#1989fa">登录中...</van-loading>
        <text class="auth-tip">{{ tipText }}</text>
      </template>
      <!-- 登录成功 -->
      <template v-else-if="authStatus === 'success'">
        <image class="auth-emoji" mode="aspectFit" :src="imgAuthSuccess" />
        <text class="auth-tip auth-tip-bold">登录成功</text>
        <button open-type="launchApp" :app-parameter="appParameter" class="auth-btn-primary">返回APP</button>
      </template>
      <!-- 登录失败 / 返回App失败 -->
      <template v-else>
        <image class="auth-emoji" mode="aspectFit" :src="imgAuthFail" />
        <text class="auth-tip">{{ tipText }}</text>
        <van-button type="primary" custom-style="background: #4D9CFD; border: none; border-radius: 44rpx; height: 88rpx; font-size: 32rpx; min-width: 400rpx;" @click="doLogin">重新登录</van-button>
      </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getLoginCode } from '@/utils/wxSdkUtils/account'
import { accountLogin, wxAuthLogin } from '@/services/api/account'
import {useUserInfoStoreWithoutSetup} from "@/stores/modules/user";
const userStore = useUserInfoStoreWithoutSetup();

import { getStaticImageUrl } from '@/utils/imageUtils'

/** 登录状态 emoji 图片（CDN 加载，不打包进主包） */
const imgAuthSuccess = getStaticImageUrl('app-auth/auth-success.png')
const imgAuthFail = getStaticImageUrl('app-auth/auth-fail.png')

/**
 * App 中转登录授权页（被 packages/store App 端 launchMiniProgram 拉起）
 *
 * 流程双轨：
 * - 带 loginKey（新版 App）：wx.login → wxAuthLogin 仅绑定 code → navigateBackMiniProgram 回传 loginKey，App 端轮询 getWxAuthStatus 收口
 * - 不带 loginKey（旧版 App）：wx.login → accountLogin → extraData 回传 token/userInfo
 * App 侧 App.vue handleAppReturnFromWX 解析 extraData.token 写入 userStore + onMallLoginSuccess
 *
 * @param from  来源标识，'app-login' 表示 App 中转拉起
 * @param domain App 商城域名（环境对齐预留，同一套后端下非必需）
 */
const loading = ref(false)
const tipText = ref('正在使用微信登录')
const authStatus = ref<'loading' | 'success' | 'fail'>('loading')
const fromApp = ref(false)
const appParameter = ref('')
const loginKey = ref('')
onLoad((options: any) => {
  appParameter.value = ''
  fromApp.value = options?.from === 'app-login'
  loginKey.value = options?.loginKey || ''
  if (fromApp.value) {
    // App 中转拉起：自动静默登录（wx.login 无需用户授权动作）
    doLogin()
  } else {
    tipText.value = '请在 App 中发起登录'
  }
})

/** 返回商城首页 */
const goHome = () => {
  uni.switchTab({ url: '/pages/Home/index' })
}

const doLogin = async () => {
  loading.value = true
  authStatus.value = 'loading'
  tipText.value = '正在使用微信登录'
  try {
    const code = await getLoginCode()
    if (loginKey.value) {
      // wxAuth 双轨：仅绑定 code 到 loginKey，token 由 App 端轮询 getWxAuthStatus 收口
      const ok = await wxAuthLogin({ loginKey: loginKey.value, code })
      if (!ok) {
        throw new Error('微信授权绑定失败')
      }
      appParameter.value = `from=app-login&loginKey=${loginKey.value}`
      wx.navigateBackMiniProgram({
        extraData: {
          from: 'app-login',
          loginKey: loginKey.value,
        },
        success: () => console.log('[app-auth] wxAuth 绑定成功，已回传 App（轮询收口）'),
        fail: (err: any) => {
          console.error('[app-auth] 回传 App 失败', err)
          authStatus.value = 'fail'
          tipText.value = '返回APP失败，请手动切换回APP'
          uni.showToast({ title: '请手动返回App', icon: 'none' })
        },
      })
      // 回传成功时也显示成功状态（navigateBackMiniProgram 可能已跳走，兜底展示）
      authStatus.value = 'success'
      return
    }
    // 旧链路：accountLogin 直接持 token 回传 extraData（兼容旧版 App 拉起）
    const userInfo = await accountLogin({ code })
    if (!userInfo?.token) {
      throw new Error('未获取到登录凭证')
    }
    if (fromApp.value) {
      // 回传 App：extraData 携带 token + 用户信息
      appParameter.value = `from=app-login&token=${userInfo.token}&userInfo=${JSON.stringify(userInfo)}`
      wx.navigateBackMiniProgram({
        extraData: {
          from: 'app-login',
          token: userInfo.token,
          userInfo,
        },
        success: () => console.log('[app-auth] 回传 App 成功'),
        fail: (err: any) => {
          console.error('[app-auth] 回传 App 失败', err)
          authStatus.value = 'fail'
          tipText.value = '返回APP失败，请手动切换回APP'
          uni.showToast({ title: '请手动返回App', icon: 'none' })
        },
      })
      // 回传成功时也显示成功状态（navigateBackMiniProgram 可能已跳走，兜底展示）
      authStatus.value = 'success'
    } else {
      authStatus.value = 'success'
    }
  }
  catch (e: any) {
    console.error('[app-auth] 登录失败', e)
    authStatus.value = 'fail'
    tipText.value = `登录失败：${e?.message || e}`
    uni.showToast({ title: `登录失败：${e?.message || e}`, icon: 'none' })
  }
  finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
.app-auth {
  min-height: 100vh;
  background: #f8f8f8;

  :deep(.van-nav-bar__arrow) {
    font-size: 40rpx !important;
    color: #000000 !important;
  }

  .auth-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 160rpx 48rpx 80rpx;
    gap: 32rpx;
  }

  .auth-emoji {
    width: 240rpx;
    height: 240rpx;
  }

  .auth-tip {
    font-size: 30rpx;
    color: #333333;
    text-align: center;
    line-height: 42rpx;
  }

  .auth-tip-bold {
    font-weight: 600;
  }

  .auth-btn-primary {
    margin-top: 16rpx;
    width: 400rpx;
    height: 88rpx;
    line-height: 88rpx;
    text-align: center;
    font-size: 32rpx;
    color: #ffffff;
    background: #4D9CFD;
    border-radius: 44rpx;
    border: none;
  }
}
</style>
