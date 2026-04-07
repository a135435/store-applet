/**
 * JTLive 专用登录 Hook
 *
 * @description
 * 基于 useSgLogin 扩展，专门服务于 JTLive 原生直播
 *
 * @features
 * - ✅ 复用原有的登录流程
 * - ✅ 修改跳转逻辑为原生直播（RouteName.JTLive）
 * - ✅ 传递完整的直播参数
 * - ✅ 不影响原有 useSgLogin 的逻辑
 *
 * @usage
 * ```typescript
 * import { useJTLiveLogin } from '@/subPackages/JTLive/hooks/useJTLiveLogin'
 *
 * const { sgLogin, handleAfterLogin } = useJTLiveLogin()
 * await sgLogin(miniProgramState)
 * await handleAfterLogin()
 * ```
 *
 * @version 1.0.0
 * @date 2026-04-02
 */

import { createCacheStorage } from "@/utils/cache/storage"
import { CacheConfig } from "@/utils/S/cache/config"
import { navigateTo, switchTab } from "@/routes/utils/navigateUtils"
import { RouteName } from "@/routes/enums/routeNameEnum"
import {
  getActualState,
  getIsOpenMallAuth,
  getMallUserInfo,
  getOfficialState,
  type GetUserInfoParams,
  getWXUserInfo,
  isAllowDrainage
} from "@/services/api/S"
import { DPScene, getDPStateDetail } from "@/services/api/S/dp"
import { isNullStringOrNullOrUnDef, isObject } from "@/utils/isUtils"
import { useUserStoreWithoutSetup } from "@/stores/S/user"
import { getLoginCode } from "@/utils/wxSdkUtils/account"
import { accountLogin } from '@/services/api/account'
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user"
import { randomSleep } from "@/utils/S/commonUtils"
import { afterLogin } from "@/utils/S/accountUtils"
import { ref } from "vue"
import { isWebCourseState } from "@/subPackages/JTLive/utils/state"

const isShowCourseDetailRef = ref(false)

/**
 * JTLive 专用登录 Hook
 */
export function useJTLiveLogin() {
  const userStore = useUserStoreWithoutSetup()
  const codeStorage = createCacheStorage(CacheConfig.Code)
  // 商城用户信息
  const storeUserInfo = useUserInfoStoreWithoutSetup()
  const errorInfoRef = ref<string | null>('正在加载中...')

  /**
   * 短链登录（复用原有逻辑）
   */
  const sgLogin = async (miniProgramState: string) => {
    console.log('[useJTLiveLogin] sgLogin', miniProgramState)
    try {
      if (!miniProgramState) {
        throw new Error('state参数为空')
      }
      else {
        userStore.setMiniProgramState(miniProgramState)
        const SaStorage = createCacheStorage(CacheConfig.SApi)
        const splitArray = miniProgramState.split('_')
        if (miniProgramState.startsWith('QrLink_')) {
          try {
            let dpStateDetail
            try {
              dpStateDetail = await getDPStateDetail(miniProgramState)
            } catch (e) {
              throw new Error(`接口 [getDPStateDetail] 报错: ${e instanceof Error ? e.message : String(e)}`)
            }

            const { scene, state, settingJson: { api, m, subDomain, ...officalAuthMap }, qwCode, relationJumpAppletJson, csNo } = dpStateDetail
            const dpStorage = createCacheStorage(CacheConfig.DPConfig)
            console.log('[useJTLiveLogin] data===>', {
              state,
              miniProgramState,
              api,
              m,
              qwCode,
              scene,
              officalAuthMap,
              subDomain,
              relationJumpAppletJson,
              csNo
            })

            dpStorage.set({
              state,
              miniProgramState,
              api,
              m,
              qwCode,
              scene,
              officalAuthMap,
              subDomain,
              relationJumpAppletJson,
              csNo
            })
            SaStorage.set('dp')
          } catch (e) {
            throw e
          }
        }
        else {
          if (splitArray[1]) {
            SaStorage.set(splitArray[1])
          }
        }
      }
      try {
        await convertActualState(miniProgramState)
        const authStorage = createCacheStorage(CacheConfig.Token)
        const _token = authStorage.get("value")
        if (_token && userStore.token && userStore.userInfo) {
          console.log('[useJTLiveLogin] 存在社群用户信息，直接走后续流程')
          isShowCourseDetailRef.value = true
          return
        }
        try {
          if (!storeUserInfo.token) {
            console.log('[useJTLiveLogin] 商城token为空，需要重新获取')
            await getStoreToken()
          }
          const result = await getIsOpenMallAuth()
          if (result.value === 'false' || !result.value) {
            isShowCourseDetailRef.value = true
            return
          }
          const loginParams: GetUserInfoParams = {
            type: 'wx',
            appId: userStore.officialState.appId,
            token: storeUserInfo.token,
          }
          if (userStore.officialState.scene == DPScene.Course) {
            loginParams.stateType = 'course'
            loginParams['state'] = userStore.officialState.state
          }
          else if (userStore.officialState.scene == DPScene.MemberSignup) {
            loginParams.stateType = 'link'
            loginParams['state'] = userStore.officialState.state
          }
          else if (userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup) {
            loginParams.stateType = 'notVerify'
          }
          let resp
          try {
            resp = await getMallUserInfo(loginParams)
          } catch (e) {
            const errorMessage = e instanceof Error ? e.message : String(e)
            if (errorMessage.includes('令牌') || errorMessage.includes('token') || errorMessage.includes('Token') || errorMessage.includes('失效') || errorMessage.includes('过期')) {
              console.log('[useJTLiveLogin] 商城token已过期，重新获取token')
              storeUserInfo.setToken(null)
              await getStoreToken()
              loginParams.token = storeUserInfo.token
              resp = await getMallUserInfo(loginParams)
            } else {
              throw e
            }
          }
          await randomSleep(100, 150)
          await afterLogin(resp)
          await randomSleep(100, 150)
          isShowCourseDetailRef.value = true
        } catch (e) {
          console.log("[useJTLiveLogin] ====静默登录异常前往授权===")
          console.log(e)
          throw new Error(`接口 [getMallUserInfo] 异常: ${e instanceof Error ? e.message : String(e)}`)
        }
      }
      catch (e) {
        console.log('[useJTLiveLogin] e=================', e)
        return Promise.reject(e)
      }

    }
    catch (e) {
      console.log('[useJTLiveLogin] e2=================', e)
      return Promise.reject(e)
    }
  }

  /**
   * 🔥 JTLive 专用：登录后处理（核心修改）
   *
   * @description
   * - 专门服务于 JTLive 原生直播
   * - 不考虑 WebView，直接跳转到原生直播页面
   * - 不判断 playType，统一走原生直播
   */
  async function handleAfterLogin() {
    try {
      const userStore = useUserStoreWithoutSetup()
      let isAllowDrainageFlag = true
      let isDPMode = false
      try {
        isDPMode = userStore.officialState.isDPMode
      }
      catch (e) {
        isDPMode = false
      }
      if (!isDPMode) {
        try {
          const resp = await isAllowDrainage()
          isAllowDrainageFlag = resp === 'true' ? true : false
        }
        catch (e) {
          isAllowDrainageFlag = true
        }
      }
      else {
        isAllowDrainageFlag = true
      }
      const isMessage = userStore.officialState.officalAuthMap.config?.isMessage || userStore.officialState?.isMessage || false

      // 课程场景
      if (userStore.officialState.scene == DPScene.Course) {
        // 检查是否需要补充信息
        if (!isMessage && userStore.userInfo.avatarImg && userStore.userInfo.avatarImg == 'https://thirdwx.qlogo.cn/mmopen/vi_32/5VyzJw8GtQycSjzaMvGeb1wELy5z260OYl8kXa7Mq9PicQ9gAybibFUFUAiafUDjEYiciaK8Dr2M7r6MibafZPAVbrmA/132') {
          navigateTo({
            url: RouteName.SupplementaryInfo,
            props: {
              isStoreLive: 0,  // 原生直播
              isDemo: (userStore.userInfo.dealerId && userStore.userInfo.groupMgrId && userStore.userInfo.groupMgrId !== '1000') || isAllowDrainageFlag ? 1 : 0,
            },
          })
          return
        }

        // 🔥 核心变更：直接跳转到原生直播，不判断 playType
        if ((userStore.userInfo.dealerId && userStore.userInfo.groupMgrId && userStore.userInfo.groupMgrId !== '1000') || isAllowDrainageFlag) {
          console.log('[useJTLiveLogin] 跳转到原生直播 JTLive')
          console.log('[useJTLiveLogin] courseDto:', userStore.officialState.courseDto)

          // 统一使用 state 作为直播间初始化主入口，避免 liveId / courseTplId 多协议并存
          const courseDto = userStore.officialState.courseDto || {}
          const liveId = courseDto.id
          const actualState = userStore.officialState.state
          const state = isWebCourseState(actualState)
            ? actualState
            : userStore.miniProgramState

          // 参数验证
          if (!state && !liveId) {
            console.error('[useJTLiveLogin] 缺少 liveId 参数')
            uni.showToast({
              title: '直播参数缺失，请重试',
              icon: 'none',
            })
            return
          }

          // 跳转到原生直播页面
          navigateTo({
            url: RouteName.JTLive,
            props: state
              ? { state }
              : { liveId }
          })
        }
        else {
          // 无权限
          uni.showToast({
            title: `您当前无权限观看该内容`,
            icon: "none",
          })
          codeStorage.remove()
          errorInfoRef.value = '您当前无权限观看该内容'
        }
      }
      else if (userStore.officialState.scene == DPScene.MemberSignup || userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup) {
        navigateTo({
          url: RouteName.Signup,
        })
        return
      }
    }
    catch (e) {
      console.error('[useJTLiveLogin] handleAfterLogin error:', e)
    }
  }

  /**
   * 获取商城 Token（复用原有逻辑）
   */
  async function getStoreToken() {
    try {
      const _loginCode = await getLoginCode()
      const userInfo: any = await accountLogin({
        code: _loginCode,
        sharingType: 1
      })
      storeUserInfo.setUserInfo(userInfo)
      storeUserInfo.setUnionId(userInfo.encryptUnionId)
      storeUserInfo.setToken(userInfo.token)
    } catch (error) {
      throw new Error(`获取商城token失败: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  /**
   * 转换实际 State（复用原有逻辑）
   */
  async function convertActualState(miniProgramState: string) {
    try {
      let actualStateResp
      const dpStorage = createCacheStorage(CacheConfig.DPConfig)
      const dpStorageCache = dpStorage.get() || {}
      const apiInfo = dpStorageCache.api || '未知API'

      if (miniProgramState.startsWith('QrLink_')) {
        actualStateResp = {
          isDPMode: true,
          state: dpStorageCache.state,
          domain: dpStorageCache.m,
          mixLogin: true,
          qwCode: dpStorageCache.qwCode,
          createType: isNullStringOrNullOrUnDef(dpStorageCache.qwCode) ? 'wx' : 'qw',
          scene: dpStorageCache.scene,
          officalAuthMap: dpStorageCache.officalAuthMap || {},
          subDomain: dpStorageCache.subDomain
        }
      }
      else if (miniProgramState.startsWith('sg_')) {
        try {
          actualStateResp = await getActualState(miniProgramState)
        } catch (e) {
          throw new Error(`接口 [getActualState] 报错: ${e instanceof Error ? e.message : String(e)}，API: ${apiInfo}`)
        }

      }
      else {
        throw new Error(`无效的state格式，API: ${apiInfo}`)
      }

      if (!actualStateResp) {
        throw new Error(`获取actualState失败，API: ${apiInfo}`)
      }

      if (actualStateResp.state == 'null' || !actualStateResp.state) {
        throw new Error(`state值为空，API: ${apiInfo}`)
      }

      try {
        let stateResp
        try {
          stateResp = await getOfficialState(actualStateResp.state)
        } catch (e) {
          throw new Error(`接口 [getOfficialState] 报错: ${e instanceof Error ? e.message : String(e)}，API: ${apiInfo}`)
        }

        if (!isObject(stateResp)) {
          uni.showToast({
            title: "课程已过期，请重新生成",
            icon: "none",
          })
          return Promise.reject(`课程已过期，请重新生成，API: ${apiInfo}`)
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
        } = stateResp
        const totalState = {
          id,
          appId: wxappid.trim(),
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
          listColumnName: userStore.officialState.listColumnName,
          domain: userStore.officialState.domain,
          isMessage: dpStorageCache?.officalAuthMap?.config?.isMessage || false,
          ...actualStateResp
        }
        userStore.setOfficialState(totalState)
        userStore.setCourseState(actualStateResp.state)
        return totalState
      }
      catch (e) {
        uni.showToast({
          title: e || "转换实际state失败",
          icon: "none",
        })
        throw e
      }
    }
    catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e)
      uni.showToast({
        title: errorMessage || "获取state失败",
        icon: "none",
      })
      throw new Error(`获取state失败: ${errorMessage}`)
    }
  }

  return {
    sgLogin,
    getStoreToken,
    handleAfterLogin,
    isShowCourseDetailRef
  }
}
