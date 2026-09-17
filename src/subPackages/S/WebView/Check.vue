<template>
    <View class="onboarding-wrapper" :style="{ background: `#fff` }">
        <!-- 加载/429 由 JLoadingWrapper 承载：普通 loading 显示 spinner，
             商城登录 / 社群登录 接口 429 限流时切换为倒计时卡片 -->
        <JLoadingWrapper :show="isLoading && !hasError && !!retryTip" :retry-tip="retryTip">
            <view class="content-center">
                <!-- 错误状态：显示重试按钮 -->
                <view v-if="hasError" class="error-container">
                    <view class="error-icon">
                        <van-icon name="warning-o" size="80rpx" color="#FF9500" />
                    </view>
                    <p class="error-message">{{ errorInfoRef }}</p>
                    <van-button
                        type="primary"
                        round
                        block
                        class="retry-button"
                        @click="handleRetry"
                    >
                        重新加载
                    </van-button>
                </view>

                <!-- 加载中 / 默认兜底：步骤文案，等待期间被遮罩弱化但不消失 -->
                <van-loading v-else vertical>
                    <p style="word-break: break-all;">{{ errorInfoRef }}</p>
                </van-loading>
            </view>
        </JLoadingWrapper>
    </View>

</template>
<script setup lang="ts">
/**
 * Check.vue - 登录状态检查与路由守卫组件
 * 
 * 功能：根据用户进入小程序的方式（state/scene/code/token），完成登录流程并跳转到目标页面
 * 
 * 整体流程：
 * 1. 检查进入参数（options.state / options.scene）
 * 2. 如果有无需登录的参数 → 调用 sgLogin 完成登录
 * 3. 检查本地 token 是否存在且匹配当前公众号
 * 4. 根据 token 状态选择不同的登录路径
 * 5. 登录成功后调用 handleAfterLogin() 跳转到目标页面
 * 6. 如果所有路径都未正常跳转 → 触发兜底逻辑清除缓存
 * 
 * 关键变量说明：
 * - isShowCourseDetailRef：控制页面是否显示课程详情，false 时显示错误信息
 * - errorInfoRef：错误信息显示，初始值为"正在加载中..."，正常流程会被覆盖
 * - authStorage.get("value")：社群 token（_token）
 * - authStorage.get("wxappId")：当前登录的公众号 appId（_wxappid）
 * 
 * 可能导致"正在加载中"卡住的原因：
 * 1. handleAfterLogin() 内部 navigateTo 目标页面不存在或路由未配置
 * 2. sgLogin 成功后，后续的 refreshUserInfo/handleAfterLogin 流程未正确跳转
 * 3. 所有分支都进入了 catch 但未正确设置 errorInfoRef
 * 4. scene 类型不匹配任何已知类型，导致 handleAfterLogin 抛异常但未正确处理
 */
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { CacheConfig as SCacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import { CacheConfig as MallCacheConfig } from "@/utils/cache/config";
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import {navigateBack, navigateTo, redirectTo, switchTab} from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { getLoginCode } from '@/utils/wxSdkUtils/account';
import { accountLogin } from '@/services/api/account';
import { ref, computed, onMounted, nextTick } from "vue";
import {
  getWXUserInfo,
  isAllowDrainage,
  getOfficialState,
  refreshUserInfo,
  updateMemberIpInfo,
  completeUserInfoV2,
  getIsOpenMallAuth
} from "@/services/api/S";
import { afterLogin } from "@/utils/S/accountUtils";
// import { useOpenLoginDialog } from "../Demo/components/OpenLoginDialog/hooks/useOpenLoginDialog";
import { onShow, onLoad, onUnload } from "@dcloudio/uni-app";
// import OpenLoginDialog from "@/pages/S/Demo/components/OpenLoginDialog/index.vue"
import { isObject,isString,isEmpty } from "@/utils/isUtils";
import { randomSleep } from "@/utils/S/commonUtils";
import { useSgLogin, LoginStep } from "@/hooks/S/useSgLogin";
import { DPScene } from "@/services/api/S/dp";
import { retryCountdownState, stopRetryCountdown } from "@/utils/retryCountdown";
import JLoadingWrapper from "@/components/JLoadingWrapper/index.vue";
import { isShortLinkState } from "@/utils/JTLive/state";
const { sgLogin,  getStoreToken, handleAfterLogin, isShowCourseDetailRef,extractErrorMsg, hydrateOfficialState} = useSgLogin({
  onStep: (step: string) => { errorInfoRef.value = step; }
});
const errorInfoRef = ref<string | null>(LoginStep.INIT);

// 加载状态：true=加载中，false=已完成（成功或失败）
const isLoading = ref(true)

// 错误状态：true=显示错误页，false=正常流程
const hasError = ref(false)

/**
 * 传给 JLoadingWrapper 的 429 限流提示（商城登录 / 社群登录接口被限流时由 retryOn429 驱动）
 * 非空时 loading 层显示倒计时卡片，取代普通 spinner
 */
const retryTip = computed(() => {
  if (!retryCountdownState.visible) return null
  return {
    title: retryCountdownState.title,
    remainSeconds: retryCountdownState.remainSeconds,
  }
})

/** 429 限流类错误 → 换成用户能看懂的提示（原始信息仅保留在日志里） */
function isRateLimitMsg(msg: string | null): boolean {
  if (!msg) return false
  return ['429', '限流', '频繁'].some(keyword => msg.includes(keyword))
}

// 缓存 options 参数，用于重试
let cachedOptions: any = null

/**
 * 设置加载中状态
 */
function setLoading(stepText?: string) {
  isLoading.value = true
  hasError.value = false
  if (stepText) {
    errorInfoRef.value = stepText
  }
}

/**
 * 设置错误状态（自动停止 loading）
 * @param errorMsg 错误信息文本
 */
function setError(errorMsg: string) {
  isLoading.value = false
  hasError.value = true
  // 无论成败都收掉倒计时，避免错误页上残留「预计还需 X 秒」
  stopRetryCountdown()
  errorInfoRef.value = isRateLimitMsg(errorMsg)
    ? '当前进入人数较多，请稍后点击重试'
    : errorMsg
}

/**
 * 全流程超时兜底
 *
 * sgLogin / handleAfterLogin / refreshUserInfo 等链路只有个别接口带超时保护，
 * 任一步挂起（弱网、接口无响应）都会让页面永久停在「正在...」，用户无法自救。
 * 这里给整条流程兜一个总超时，超时后切到错误页由用户手动重试。
 *
 * 阈值取 45s：链路里已有 getOfficialState 10s withTimeout + getIsOpenMallAuth 10s race
 * + isAllowDrainage 3s 三段预算，弱网叠加后正常登录也可能到 20s+，阈值过低会误杀
 * 「慢但能成功」的用户，把原本能进的人变成显示错误页。
 */
const OVERALL_FLOW_TIMEOUT_MS = 45000
let flowTimeoutTimer: ReturnType<typeof setTimeout> | null = null

function clearFlowTimeout() {
  if (flowTimeoutTimer) {
    clearTimeout(flowTimeoutTimer)
    flowTimeoutTimer = null
  }
}

function startFlowTimeout() {
  clearFlowTimeout()
  flowTimeoutTimer = setTimeout(() => {
    flowTimeoutTimer = null
    // 已进错误页或已完成登录（即将跳走）时不覆盖当前状态
    if (hasError.value || isShowCourseDetailRef.value) return
    setError('加载超时，请点击重新加载')
  }, OVERALL_FLOW_TIMEOUT_MS)
}

/**
 * 无登录信息时跳公众号授权页
 *
 * SWebView 依赖 officialState 的 appId / domain 渲染 web-view，
 * 为空时会渲染出 `undefined/mc?state=undefined` 的纯白页面（用户无法自救），
 * 因此先校验再跳，缺失时直接给出可读错误。
 */
function redirectToOfficialAuth() {
  const officialState: any = userStore.officialState || {}
  const hasAuthTarget = !!(officialState.appId || officialState.subDomain || officialState.domain)
  if (!hasAuthTarget) {
    setError('登录信息缺失，请关闭小程序后重新进入')
    return
  }
  redirectTo({ url: RouteName.SWebView })
}

/**
 * 重试函数：重新执行 onLoad 流程
 * 包含防抖保护（500ms 内不允许多次点击）
 */
let lastRetryTime = 0
const RETRY_DEBOUNCE_MS = 500

async function handleRetry() {
  // 防抖检查
  const now = Date.now()
  if (now - lastRetryTime < RETRY_DEBOUNCE_MS) {
    return
  }
  lastRetryTime = now

  // 如果没有缓存的 options，提示用户刷新小程序
  if (!cachedOptions) {
    uni.showToast({
      title: '请关闭小程序后重新进入',
      icon: 'none',
      duration: 2000,
    })
    return
  }

  // 重置状态并重新执行 onLoad 逻辑
  stopRetryCountdown()
  setLoading(LoginStep.INIT)
  await executeOnLoad(cachedOptions)
}

// 社群用户信息
const userStore = useUserStoreWithoutSetup()
// 商城用户信息
const storeUserInfo = useUserInfoStoreWithoutSetup()
// const { changeOpenLoginDialogShow } = useOpenLoginDialog()
const codeStorage = createCacheStorage(SCacheConfig.Code)

/**
 * 执行登录检查流程的核心逻辑
 * 从 onLoad 提取出来，支持重试调用
 */
async function executeOnLoad(options: any) {
  console.log('Check.vue executeOnLoad', options)

  // 缓存 options 用于重试
  cachedOptions = options

  setLoading(LoginStep.PARSE_PARAM)
  // 整条链路（登录 + 跳转）总超时兜底
  startFlowTimeout()

  try {
  // ========== 分支 1: 通过分享链接进入（带 state 参数）==========
  if (options.state) {
    try {
      if (isShortLinkState(options.state)) {
        // 短链（sg_/QrLink_）→ 解析实际 state + 登录
        await sgLogin(options.state);
      } else {
        // 非短链 = 录播 / Web 课程 state（其本身就是可直接查 officialState 的课程 state）。
        // 历史实现只认短链、非短链直接抛「无效的state format」，导致从 H5 / 外部链接
        // 进入的用户分享出去的卡片点开必挂（对齐 subPackages/JTLive/pages/check 的处理）
        // 先落 miniProgramState：下方异常兜底分支会用它重新 sgLogin，
        // 不设置的话会传空值、再次触发同一个「无效的state format」。
        userStore.setMiniProgramState(String(options.state))
        await hydrateOfficialState(String(options.state));
        isShowCourseDetailRef.value = true;
      }
    } catch (e) {
      setError(extractErrorMsg(e));
      isShowCourseDetailRef.value = false;
    }
    if (!isShowCourseDetailRef.value) {
      return
    }
  }

  // ========== 分支 2: 通过扫码/小程序码进入（带 scene 参数）==========
  else if (options.scene) {
    if (options.scene.substring(0, 3) == "sg_" || options.scene.startsWith('QrLink_')) {
      try {
        await sgLogin(options.scene);
      } catch (e) {
        setError(extractErrorMsg(e));
        isShowCourseDetailRef.value = false;
      }
      if (!isShowCourseDetailRef.value) {
        return
      }
    }
  }

  const code = codeStorage.get()

  const authStorage = createCacheStorage(SCacheConfig.Token);
  const _token = authStorage.get("value");
  const _wxappid = authStorage.get("wxappId");

  console.log(userStore, 'userStore')

  // ========== 分支 3: 已有 token 且匹配当前公众号 ==========
  if (_token && _wxappid == userStore.officialState.appId) {
    try {
      if (isShowCourseDetailRef.value) {
        if (options.userColumn === 'true') {
          await switchTab({ url: RouteName.User });
        } else {
          await handleAfterLogin()
        }
        return
      }

      setLoading(LoginStep.REFRESH_USER_INFO)
      const resp = await refreshUserInfo()
      await afterLogin(resp)

      if (options.userColumn === 'true') {
        await switchTab({ url: RouteName.User });
      } else {
        await handleAfterLogin()
      }
      return
    } catch (e) {
      console.log(e)

      codeStorage.remove()
      authStorage.remove()

      setLoading(LoginStep.CHECK_MALL_AUTH)
      const result = await Promise.race([
        getIsOpenMallAuth(),
        new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: 'false' }), 10000))
      ]);

      if (result.value === 'false' || !result.value) {
        redirectToOfficialAuth();
      } else {
        isShowCourseDetailRef.value = false
        try {
          await sgLogin(userStore.miniProgramState);

          if (options.userColumn === 'true') {
            await switchTab({ url: RouteName.User });
            return
          } else {
            await handleAfterLogin()
            return
          }
        } catch (e) {
          setError(extractErrorMsg(e));
        }
      }
    }
  }

  // ========== 分支 4 & 5: 无 token 或 token 不匹配 ==========
  else {
    if (code) {
      try {
        setLoading(LoginStep.WX_USER_INFO)

        const loginParams: any = {
          type: 'wx',
          appId: userStore.officialState.appId,
          code: code,
        }

        if (userStore.officialState.scene == DPScene.Course) {
          loginParams.stateType = 'course'
          loginParams['state'] = userStore.officialState.state
        } else if (userStore.officialState.scene == DPScene.MemberSignup) {
          loginParams.stateType = 'link'
          loginParams['state'] = userStore.officialState.state
        } else if (userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup) {
          loginParams.stateType = 'notVerify'
        }

        await randomSleep(100, 150)
        const resp = await getWXUserInfo(loginParams)
        await randomSleep(100, 150)
        await afterLogin(resp)

        if (options.userColumn === 'true') {
          await switchTab({ url: RouteName.User });
        } else {
          await handleAfterLogin()
        }
      } catch (e) {
        codeStorage.remove()
        uni.showToast({
          title: `err: ${extractErrorMsg(e)}`,
          icon: "none",
        });
        console.log(e, "登录失败");
        setError(`登录异常，请刷新小程序重试: ${extractErrorMsg(e)}`);
      }
    } else {
      setLoading(LoginStep.CHECK_MALL_AUTH)
      const result = await Promise.race([
        getIsOpenMallAuth(),
        new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: 'false' }), 10000))
      ]);

      if (result.value === 'false' || !result.value) {
        redirectToOfficialAuth();
      } else {
        isShowCourseDetailRef.value = false
        try {
          await sgLogin(userStore.miniProgramState);

          if (options.userColumn === 'true') {
            await switchTab({ url: RouteName.User });
            return
          } else {
            await handleAfterLogin()
            return
          }
        } catch (e) {
          setError(extractErrorMsg(e));
        }
      }
    }
  }

  // ========== 兜底逻辑 ==========
  const terminalStates = ['加载异常请点击右上角...重新进入小程序']
  const loadingKeywords = ['正在', '获取', '检查', '登录', '同步', '更新', '刷新', '跳转', '访问']
  const isTerminalState = terminalStates.some(s => errorInfoRef.value?.includes(s))
  const isLoadingState = loadingKeywords.some(kw => errorInfoRef.value?.includes(kw))

  if (!isTerminalState && (errorInfoRef.value === LoginStep.INIT || isLoadingState)) {
    userStore.clearLoginStatus()

    const officialStateStorage = createCacheStorage(SCacheConfig.State)
    const courseStateStorage = createCacheStorage(SCacheConfig.CourseState)
    const miniProgramStateStorage = createCacheStorage(SCacheConfig.MiniProgramState)
    officialStateStorage.remove()
    courseStateStorage.remove()
    miniProgramStateStorage.remove()

    storeUserInfo.$reset()
    const mallTokenStorage = createCacheStorage(MallCacheConfig.Token)
    const mallUserInfoStorage = createCacheStorage(MallCacheConfig.UserInfo)
    const unionIdStorage = createCacheStorage(MallCacheConfig.UnionId)
    const openIdStorage = createCacheStorage(MallCacheConfig.OpenId)
    const isPaidMemberStorage = createCacheStorage(MallCacheConfig.isPaidMember)
    mallTokenStorage.remove()
    mallUserInfoStorage.remove()
    unionIdStorage.remove()
    openIdStorage.remove()
    isPaidMemberStorage.remove()

    codeStorage.remove()
    authStorage.remove()

    setError('加载异常请点击重试')
  }
  } catch (e) {
  console.error('executeOnLoad 未捕获异常:', e);
  setError(`加载异常: ${extractErrorMsg(e)}`);
  } finally {
    // 流程结束（成功跳走 / 已进错误页）即撤销超时兜底
    clearFlowTimeout();
  }
}

// 生命周期入口：初始化并执行登录检查
onLoad(async (options) => {
  setLoading(LoginStep.INIT)
  await executeOnLoad(options)
})

// 页面销毁：清掉流程超时定时器，避免在已卸载页面上触发 setError；
// 同时收掉 429 倒计时，避免多分支 redirectTo 跳转后全局状态残留到下一个页面
onUnload(() => {
  clearFlowTimeout()
  stopRetryCountdown()
})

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

/* JLoadingWrapper 的 slot 内容：撑满并居中，保证 loading/错误态都保持原来的居中位置 */
.content-center {
  height: 100%;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.error-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60rpx 40rpx;
  width: 100%;

  .error-icon {
    margin-bottom: 32rpx;
    opacity: 0.8;
  }

  .error-message {
    font-size: 28rpx;
    color: #666666;
    text-align: center;
    line-height: 1.6;
    margin-bottom: 48rpx;
    word-break: break-all;
    max-width: 600rpx;
  }

  .retry-button {
    width: 400rpx !important;
    height: 88rpx !important;
    font-size: 32rpx !important;
  }
}

.blur-wrapper {
    width: 100%;
    height: 100%;
    // padding-top: 24%;
    background-color: rgba(153, 153, 153, 0.7);
    display: flex;
    justify-content: center;
    align-items: center;
    box-sizing: border-box;
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
}
</style>