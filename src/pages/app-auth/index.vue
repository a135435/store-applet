<template>
  <view class="app-auth">
    <van-nav-bar title="微信登录" />
    <view class="auth-body">
      <van-loading v-if="loading" size="48rpx" color="#1989fa">登录中...</van-loading>
      <template v-else-if="!appParameter">
        <view class="auth-tip">{{ tipText }}</view>
        <van-button type="primary" custom-style="min-width: 400rpx; padding: 0 60rpx;" @click="doLogin">重新登录</van-button>
      </template>
      <button v-if="appParameter" open-type="launchApp" :app-parameter="appParameter" class="auth-button auth-button-secondary">
        登录成功请点击返回APP
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getLoginCode } from '@/utils/wxSdkUtils/account'
import { accountLogin } from '@/services/api/account'
import {useUserInfoStoreWithoutSetup} from "@/stores/modules/user";
const userStore = useUserInfoStoreWithoutSetup();
/**
 * App 中转登录授权页（被 packages/store App 端 launchMiniProgram 拉起）
 *
 * 流程：wx.login → accountLogin（同一套后端，token 通用）→ navigateBackMiniProgram 回传 token/userInfo
 * App 侧 App.vue handleAppReturnFromWX 解析 extraData.token 写入 userStore + onMallLoginSuccess
 *
 * @param from  来源标识，'app-login' 表示 App 中转拉起
 * @param domain App 商城域名（环境对齐预留，同一套后端下非必需）
 */
const loading = ref(false)
const tipText = ref('正在使用微信登录')
const fromApp = ref(false)
const appParameter = ref('')
onLoad((options: any) => {
  appParameter.value = ''
  fromApp.value = options?.from === 'app-login'
  if (fromApp.value) {
    // App 中转拉起：自动静默登录（wx.login 无需用户授权动作）
    doLogin()
  } else {
    tipText.value = '请在 App 中发起登录'
  }
})

const doLogin = async () => {
  loading.value = true
  tipText.value = '正在使用微信登录'
  try {
    const code = await getLoginCode()
    const userInfo = await accountLogin({ code })
    if (!userInfo?.token) {
      throw new Error('未获取到登录凭证')
    }
    userStore.setUserInfo(userInfo)
    userStore.setUnionId(userInfo.encryptUnionId)
    userStore.setToken(userInfo.token)
    userStore.setIsVip(userInfo.isPayMember)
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
          tipText.value = '返回App失败，请手动切换回App'
          uni.showToast({ title: '请手动返回App', icon: 'none' })
        },
      })
    }
  }
  catch (e: any) {
    console.error('[app-auth] 登录失败', e)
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

  .auth-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 80rpx 48rpx;
    gap: 40rpx;
  }

  .auth-tip {
    font-size: 28rpx;
    color: #666;
    text-align: center;
  }
}
</style>
