<!--
 * @module pages/check/index.vue
 * @description index 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * index 功能组件
 -->
<template>
  <View
    class="onboarding-wrapper"
    :style="{ background: '#fff' }"
  >
    <van-loading vertical>
      <p style="word-break: break-all;">
        {{ errorInfoRef }}
      </p>
    </van-loading>
  </View>
</template>

<script setup lang="ts">
/**
 * JTLive 直播入口中转页
 *
 * @description
 * 负责把短链/scene/state 登录链路和直播页解耦，统一处理：
 * - sg 短链登录
 * - 已登录用户刷新
 * - 未登录用户补登录
 * - 登录完成后跳转到 JTLive 原生直播页
 */

import { ref } from "vue"
import { onLoad } from "@dcloudio/uni-app"
import { useUserStoreWithoutSetup } from "@/stores/S/user"
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user"
import { CacheConfig } from "@/utils/S/cache/config"
import { createCacheStorage } from "@/utils/S/cache/storage"
import { switchTab, navigateTo } from "@/routes/utils/navigateUtils"
import { RouteName } from "@/routes/enums/routeNameEnum"
import {
  getWXUserInfo,
  refreshUserInfo,
  getIsOpenMallAuth,
  getOfficialState,
  getMallUserInfo,
  type GetUserInfoParams,
} from "@/services/api/S"
import { getUserIpInfo } from "@/services/api/S/system"
import { afterLogin } from "@/utils/S/accountUtils"
import { randomSleep } from "@/utils/S/commonUtils"
import { checkMemberLoginBan } from "@/utils/S/memberLoginBanUtils"
import { DPScene } from "@/services/api/S/dp"
import { useJTLiveLogin } from "@/subPackages/JTLive/hooks/useJTLiveLogin"
import { RoleTypeEnum } from "@/subPackages/JTLive/types/role"
import { isShortLinkState, isWebCourseState } from "@/subPackages/JTLive/utils/state"

const { sgLogin, handleAfterLogin, getStoreToken, isShowCourseDetailRef } = useJTLiveLogin()
const errorInfoRef = ref<string | null>('正在加载中...')

const userStore = useUserStoreWithoutSetup()
const storeUserInfo = useUserInfoStoreWithoutSetup()

const codeStorage = createCacheStorage(CacheConfig.Code)
const authStorage = createCacheStorage(CacheConfig.Token)

onLoad(async (options: any) => {
  console.log('[JTLiveCheck] 页面加载，参数:', options)

  try {
    await handleStateOrScene(options)

    if (!isShowCourseDetailRef.value) {
      console.log('[JTLiveCheck] sgLogin 已处理跳转，停止后续流程')
      return
    }

    const token = authStorage.get("value")
    const wxappid = authStorage.get("wxappId")

    if (token && wxappid === userStore.officialState.appId) {
      await handleLoggedInUser(options)
      return
    }

    await handleNotLoggedInUser(options)
  }
  catch (error) {
    handleError(error)
  }
})

/**
 * 优先处理 state/scene 入参，把短链信息同步到用户上下文。
 */
async function handleStateOrScene(options: any) {
  const state = options?.state ? String(options.state) : ''
  const scene = options?.scene ? String(options.scene) : ''

  if (state) {
    await prepareEntryState(state)
    return
  }

  if (scene) {
    await prepareEntryState(scene)
  }
}

async function prepareEntryState(entryState: string) {
  userStore.setMiniProgramState(entryState)

  if (isShortLinkState(entryState)) {
    await sgLogin(entryState)
    return
  }

  await hydrateOfficialStateForActualState(entryState)
  isShowCourseDetailRef.value = true
}

async function hydrateOfficialStateForActualState(state: string) {
  const currentOfficialState: any = userStore.officialState || {}
  const currentState = currentOfficialState?.state ? String(currentOfficialState.state) : ''
  const currentAppId = currentOfficialState?.appId ? String(currentOfficialState.appId).trim() : ''

  if (currentState === state && currentAppId) {
    return
  }

  const stateResp: any = await getOfficialState(state)
  if (!stateResp || typeof stateResp !== 'object') {
    throw new Error('课程已过期，请重新进入')
  }

  const {
    id,
    wxappid,
    wxappImg,
    name,
    corpId,
    agentId,
    qwId,
    gmName,
    courseDto,
    dealerId,
    gmId,
    gmImg,
    isShowMgrInfo,
    scene,
  } = stateResp

  userStore.setOfficialState({
    ...currentOfficialState,
    id,
    appId: String(wxappid || '').trim(),
    wxappImg,
    name,
    corpId,
    agentId,
    qwId,
    gmName,
    courseDto,
    dealerId,
    gmId,
    gmImg,
    isShowMgrInfo,
    scene: scene ?? currentOfficialState.scene ?? DPScene.Course,
    state,
  } as any)
  userStore.setCourseState(state)
}

/**
 * 已登录场景下刷新用户信息，并直接进入后续跳转流程。
 */
async function handleLoggedInUser(options: any) {
  console.log('[JTLiveCheck] 用户已登录，刷新用户信息')

  try {
    const resp = await refreshUserInfo()
    await afterLogin(resp)
    await ensureMemberCanAccessJTLive()
    await handleAfterLoginRedirect(options)
  }
  catch (error) {
    console.error('[JTLiveCheck] 刷新用户信息失败:', error)

    codeStorage.remove()
    authStorage.remove()

    const result = await getIsOpenMallAuth()
    if (result.value === 'false' || !result.value) {
      navigateTo({ url: RouteName.SWebView })
      return
    }

    await retryWithSgLogin(options)
  }
}

/**
 * 未登录场景下优先尝试已有 code 登录，失败后回退到 sg 登录。
 */
async function handleNotLoggedInUser(options: any) {
  console.log('[JTLiveCheck] 用户未登录')

  if (isWebCourseState(getEntryState(options))) {
    await loginWithMallToken(options)
    return
  }

  const code = codeStorage.get()
  if (code) {
    await loginWithCode(options, code)
    return
  }

  const result = await getIsOpenMallAuth()
  if (result.value === 'false' || !result.value) {
    navigateTo({ url: RouteName.SWebView })
    return
  }

  await retryWithSgLogin(options)
}

/**
 * 使用小程序登录 code 换取社群用户信息。
 */
async function loginWithCode(options: any, code: string) {
  try {
    const loginParams: any = {
      type: 'wx',
      appId: userStore.officialState.appId,
      code,
    }

    const scene = (userStore.officialState as any)?.scene
    if (scene === DPScene.Course) {
      loginParams.stateType = 'course'
      loginParams.state = userStore.officialState.state
    }
    else if (scene === DPScene.MemberSignup) {
      loginParams.stateType = 'link'
      loginParams.state = userStore.officialState.state
    }
    else if (scene === DPScene.DealerSignup || scene === DPScene.MgrSignup) {
      loginParams.stateType = 'notVerify'
    }

    await randomSleep(100, 150)
    const resp = await getWXUserInfo(loginParams)
    await randomSleep(100, 150)
    await afterLogin(resp)
    await ensureMemberCanAccessJTLive()
    await handleAfterLoginRedirect(options)
  }
  catch (error) {
    console.error('[JTLiveCheck] code 登录失败:', error)
    codeStorage.remove()

    const errorMessage = error instanceof Error ? error.message : String(error)
    uni.showToast({
      title: `登录失败: ${errorMessage}`,
      icon: "none",
    })
    errorInfoRef.value = `登录异常，请刷新小程序重试: ${errorMessage}`
  }
}

async function loginWithMallToken(options: any) {
  const result = await getIsOpenMallAuth()
  if (result.value === 'false' || !result.value) {
    navigateTo({ url: RouteName.SWebView })
    return
  }

  if (!storeUserInfo.token) {
    await getStoreToken()
  }

  const loginParams: GetUserInfoParams = {
    type: 'wx',
    appId: userStore.officialState.appId,
    token: storeUserInfo.token,
  }

  const currentState = String(userStore.officialState.state || getEntryState(options) || '')
  const currentScene = userStore.officialState.scene ?? DPScene.Course
  if (currentScene === DPScene.Course) {
    loginParams.stateType = 'course'
    loginParams.state = currentState
  }
  else if (currentScene === DPScene.MemberSignup) {
    loginParams.stateType = 'link'
    loginParams.state = currentState
  }
  else if (currentScene === DPScene.DealerSignup || currentScene === DPScene.MgrSignup) {
    loginParams.stateType = 'notVerify'
  }

  let resp
  try {
    resp = await getMallUserInfo(loginParams)
  }
  catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    if (errorMessage.includes('令牌') || errorMessage.includes('token') || errorMessage.includes('Token') || errorMessage.includes('失效') || errorMessage.includes('过期')) {
      storeUserInfo.setToken(null)
      await getStoreToken()
      loginParams.token = storeUserInfo.token
      resp = await getMallUserInfo(loginParams)
    }
    else {
      throw error
    }
  }

  await randomSleep(100, 150)
  await afterLogin(resp)
  await randomSleep(100, 150)
  await ensureMemberCanAccessJTLive()
  await handleAfterLoginRedirect(options)
}

/**
 * 重新走一遍 sg 登录链路，作为普通登录失败后的兜底方案。
 */
async function retryWithSgLogin(options: any) {
  const entryState = getEntryState(options)

  if (isWebCourseState(entryState)) {
    await hydrateOfficialStateForActualState(entryState)
    await loginWithMallToken(options)
    return
  }

  isShowCourseDetailRef.value = false

  try {
    await sgLogin(entryState)
    await handleAfterLoginRedirect(options)
  }
  catch (error) {
    errorInfoRef.value = error instanceof Error ? error.message : String(error)
  }
}

async function ensureMemberCanAccessJTLive() {
  if (userStore.userInfo?.type !== RoleTypeEnum.Member) {
    return
  }

  try {
    const ipInfo = await getUserIpInfo()
    const isMemberLoginBanned = await checkMemberLoginBan(userStore.userInfo, ipInfo, true)
    if (isMemberLoginBanned) {
      throw new Error('当前区域暂不支持观看该直播')
    }
  }
  catch (error) {
    if (error instanceof Error && error.message === '当前区域暂不支持观看该直播') {
      throw error
    }

    console.warn('[JTLiveCheck] 登录禁用校验失败，按允许进入处理:', error)
  }
}

/**
 * 登录完成后的统一跳转出口。
 */
async function handleAfterLoginRedirect(options: any) {
  if (options.userColumn === 'true') {
    await switchTab({ url: RouteName.User })
    return
  }

  const entryState = getEntryState(options)
  if (isWebCourseState(entryState)) {
    await navigateTo({
      url: RouteName.JTLive,
      props: { state: entryState },
    })
    return
  }

  await handleAfterLogin()
}

function getEntryState(options: any) {
  return options?.state || options?.scene || userStore.miniProgramState || ''
}

/**
 * 页面级兜底错误处理。
 */
function handleError(error: unknown) {
  const errorMessage = error instanceof Error ? error.message : String(error)
  console.error('[JTLiveCheck] 错误:', errorMessage)

  errorInfoRef.value = errorMessage
  uni.showToast({
    title: errorMessage,
    icon: "none",
    duration: 3000,
  })
}
</script>

<style lang="less" scoped>
.onboarding-wrapper {
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  height: 100vh;
  width: 100vw;
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
