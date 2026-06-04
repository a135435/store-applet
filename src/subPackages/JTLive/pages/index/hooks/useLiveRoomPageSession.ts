/**
 * @module pages/index/hooks/useLiveRoomPageSession
 * @description 直播页面会话管理 Hook - 页面级会话编排
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 页面级会话编排。只负责页面参数、初始化触发、卸载清理和分享参数，
 * 不参与房间业务模块装配。
 *
 * @features
 * - 参数解析：解析页面入口参数（liveId/state/courseTplId 等）
 * - 初始化触发：触发初始化流程
 * - 页面卸载：清理资源
 * - 分享配置：配置分享参数
 * - 页面生命周期：onLoad/onUnload/onShow/onHide
 * - 重试机制：handleRetry 支持重新初始化
 *
 * @interface UseLiveRoomPageSessionOptions
 * - liveInfo: 直播信息 Ref
 * - initialize: 初始化函数
 * - cleanup: 清理函数
 * - onPageHide: 页面隐藏回调（可选）
 * - onPageShow: 页面显示回调（可选）
 *
 * @returns
 * - handleRetry: 重试初始化
 *
 * @example
 * ```ts
 * import { useLiveRoomPageSession } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageSession'
 *
 * const session = useLiveRoomPageSession({
 *   liveInfo,
 *   initialize: async (liveId, extraParams) => { ... },
 *   cleanup: async () => { ... },
 *   onPageHide: () => progress.pauseForPageHide(),
 *   onPageShow: () => progress.resumeForPageShow()
 * })
 *
 * // 重试初始化
 * session.handleRetry()
 * ```
 */

import type { Ref } from 'vue'
import { ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import type { LiveInfo } from '@/subPackages/JTLive/services/api/live'

interface InitialParams {
  liveId: string
  courseTplId?: string
  imGroupId?: string
  endTime?: string
  state?: string
}

interface UseLiveRoomPageSessionOptions {
  liveInfo: Ref<LiveInfo | null>
  initialize: (
    liveId: string,
    extraParams?: Omit<InitialParams, 'liveId'>,
  ) => Promise<LiveInfo>
  cleanup: () => Promise<void>
  /** 页面隐藏时暂停（如观看进度计时） */
  onPageHide?: () => void | Promise<void>
  /** 页面显示时恢复（如观看进度计时） */
  onPageShow?: () => void | Promise<void>
  /** 小程序进入后台/被直接关闭时的兜底回调（仅 MP-WEIXIN） */
  onMiniProgramHide?: () => void | Promise<void>
  /** 音频中断开始回调（电话、闹钟等），小程序专用 */
  onAudioInterruptionBegin?: () => void
  /** 音频中断结束回调，小程序专用 */
  onAudioInterruptionEnd?: () => void | Promise<void>
}

/**
 * 页面级会话编排。
 *
 * @description
 * 只负责页面参数、初始化触发、卸载清理和分享参数，
 * 不参与房间业务模块装配。
 */
export function useLiveRoomPageSession(options: UseLiveRoomPageSessionOptions) {
  const {
    liveInfo,
    initialize,
    cleanup,
    onPageHide,
    onPageShow,
    onMiniProgramHide,
    onAudioInterruptionBegin,
    onAudioInterruptionEnd,
  } = options

  const initialParams = ref<InitialParams>({ liveId: '' })
  let pageHideTask: Promise<void> | null = null

  async function runInitialize() {
    try {
      console.log('[useLiveRoomPageSession] 触发页面初始化', {
        liveId: initialParams.value.liveId,
        courseTplId: initialParams.value.courseTplId,
        imGroupId: initialParams.value.imGroupId,
        state: initialParams.value.state,
      })
      await initialize(initialParams.value.liveId, {
        courseTplId: initialParams.value.courseTplId,
        imGroupId: initialParams.value.imGroupId,
        endTime: initialParams.value.endTime,
        state: initialParams.value.state,
      })
    }
    catch (error) {
      console.error('[useLiveRoomPageSession] 初始化失败:', error)
      uni.showToast({
        title: error instanceof Error ? error.message : '初始化失败',
        icon: 'none',
      })
    }
  }

  async function handleRetry() {
    if (!initialParams.value.liveId && !initialParams.value.state) {
      uni.showToast({ title: '无法重试', icon: 'none' })
      return
    }

    console.warn('[useLiveRoomPageSession] 用户触发重试', {
      liveId: initialParams.value.liveId,
      courseTplId: initialParams.value.courseTplId,
      imGroupId: initialParams.value.imGroupId,
      state: initialParams.value.state,
    })
    await cleanup()
    await runInitialize()
  }

  onLoad((options: any) => {
    const liveId = options?.liveId || options?.id
    initialParams.value = {
      liveId: liveId || '',
      courseTplId: options?.courseTplId,
      imGroupId: options?.imGroupId,
      endTime: options?.endTime,
      state: options?.state,
    }

    console.log('[useLiveRoomPageSession] 页面 onLoad', {
      liveId: initialParams.value.liveId,
      courseTplId: initialParams.value.courseTplId,
      imGroupId: initialParams.value.imGroupId,
      state: initialParams.value.state,
      rawOptions: options,
    })

    if (!initialParams.value.liveId && !initialParams.value.state) {
      uni.showToast({ title: '缺少必要参数', icon: 'none' })
      return
    }

    void runInitialize()
  })

  onUnload(() => {
    console.log('[useLiveRoomPageSession] 页面 onUnload，开始清理资源', {
      liveId: initialParams.value.liveId,
      state: initialParams.value.state,
    })
    // 页面卸载时取消常亮并清理资源
    uni.setKeepScreenOn({ keepScreenOn: false })
    // 移除音频中断监听
    // #ifdef MP-WEIXIN
    uni.offAudioInterruptionBegin(handleAudioInterruptionBegin)
    uni.offAudioInterruptionEnd(handleAudioInterruptionEnd)
    uni.offAppHide?.(handleMiniProgramHide)
    // #endif
    void cleanup()
  })

  onShow(async () => {
    console.log('[useLiveRoomPageSession] 页面 onShow', {
      liveId: initialParams.value.liveId,
      state: initialParams.value.state,
    })
    // #ifdef MP-WEIXIN
    hasHandledMiniProgramHide = false
    // #endif
    // 直播页面可见时保持屏幕常亮，防止观看期间息屏
    uni.setKeepScreenOn({ keepScreenOn: true })
    if (pageHideTask) {
      try {
        await pageHideTask
      }
      catch (error) {
        console.warn('[useLiveRoomPageSession] 等待页面隐藏收尾失败，继续执行恢复:', error)
      }
    }
    await onPageShow?.()
  })

  onHide(() => {
    console.log('[useLiveRoomPageSession] 页面 onHide', {
      liveId: initialParams.value.liveId,
      state: initialParams.value.state,
    })
    // 页面隐藏时取消常亮，避免影响其他页面
    uni.setKeepScreenOn({ keepScreenOn: false })
    let task: Promise<void>
    task = Promise.resolve(onPageHide?.())
      .catch((error) => {
        console.warn('[useLiveRoomPageSession] 页面隐藏收尾失败:', error)
      })
      .finally(() => {
        if (pageHideTask === task) {
          pageHideTask = null
        }
      })
    pageHideTask = task
    void pageHideTask
  })

  // ==================== 音频中断监听（小程序专用） ====================
  // #ifdef MP-WEIXIN
  /** 标记是否处于音频中断状态（防重入：避免 onShow 和 onAudioInterruptionEnd 同时触发） */
  let isAudioInterrupted = false
  /**
   * 一次前后台切换周期内，AppHide 兜底只执行一次。
   *
   * 原因：
   * 1. onAppHide 可能与 onHide / onUnload 相邻触发；
   * 2. 兜底上报只需要调度一次，避免同一轮后台切换重复触发 flush。
   */
  let hasHandledMiniProgramHide = false

  const handleAudioInterruptionBegin = () => {
    if (isAudioInterrupted) return
    isAudioInterrupted = true
    console.log('[PageSession] 音频中断开始（电话/闹钟等）')
    onAudioInterruptionBegin?.()
  }

  const handleAudioInterruptionEnd = () => {
    if (!isAudioInterrupted) return
    isAudioInterrupted = false
    console.log('[PageSession] 音频中断结束，恢复播放状态')
    onAudioInterruptionEnd?.()
  }

  const handleMiniProgramHide = () => {
    if (hasHandledMiniProgramHide) return
    hasHandledMiniProgramHide = true
    console.log('[PageSession] 小程序进入后台，触发观看埋点兜底上报')
    const previousTask = pageHideTask
    let task: Promise<void>
    task = Promise.resolve(previousTask)
      .catch((error) => {
        console.warn('[PageSession] 等待页面隐藏收尾失败，继续执行后台兜底:', error)
      })
      .then(() => onMiniProgramHide?.())
      .catch((error) => {
        console.warn('[PageSession] 小程序后台兜底上报失败:', error)
      })
      .finally(() => {
        if (pageHideTask === task) {
          pageHideTask = null
        }
      })
    pageHideTask = task
    void pageHideTask
  }

  uni.onAudioInterruptionBegin(handleAudioInterruptionBegin)
  uni.onAudioInterruptionEnd(handleAudioInterruptionEnd)
  uni.onAppHide(handleMiniProgramHide)
  // #endif

  // onShareAppMessage 已移至 pages/index/index.vue 页面文件中直接注册
  // 原因：uni-app 页面生命周期钩子在深层 composable 中无法被框架正确识别

  return {
    handleRetry,
  }
}
