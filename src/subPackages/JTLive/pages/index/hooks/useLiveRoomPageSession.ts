/**
 * 直播页面会话管理 Hook
 *
 * @description
 * 页面级会话编排。只负责页面参数、初始化触发、卸载清理和分享参数，
 * 不参与房间业务模块装配。
 *
 * 职责：
 * - 解析页面入口参数（liveId/state/courseTplId 等）
 * - 触发初始化流程
 * - 页面卸载时清理资源
 * - 配置分享参数
 */

import type { Ref } from 'vue'
import { ref } from 'vue'
import { onHide, onLoad, onShareAppMessage, onShow, onUnload } from '@dcloudio/uni-app'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import type { LiveInfo } from '@/subPackages/JTLive/services/api/live'
import { isWebCourseState } from '@/subPackages/JTLive/utils/state'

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
  onPageHide?: () => void
  /** 页面显示时恢复（如观看进度计时） */
  onPageShow?: () => void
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
  } = options

  const userStore = useUserStoreWithoutSetup()
  const initialParams = ref<InitialParams>({ liveId: '' })

  async function runInitialize() {
    try {
      await initialize(initialParams.value.liveId, {
        courseTplId: initialParams.value.courseTplId,
        imGroupId: initialParams.value.imGroupId,
        endTime: initialParams.value.endTime,
        state: initialParams.value.state,
      })
      console.log('[useLiveRoomPageSession] 初始化成功')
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

    await cleanup()
    await runInitialize()
  }

  onLoad((options: any) => {
    console.log('[useLiveRoomPageSession] 页面加载，参数:', options)

    const liveId = options?.liveId || options?.id
    initialParams.value = {
      liveId: liveId || '',
      courseTplId: options?.courseTplId,
      imGroupId: options?.imGroupId,
      endTime: options?.endTime,
      state: options?.state,
    }

    if (!initialParams.value.liveId && !initialParams.value.state) {
      uni.showToast({ title: '缺少必要参数', icon: 'none' })
      return
    }

    void runInitialize()
  })

  onUnload(() => {
    console.log('[useLiveRoomPageSession] 页面卸载')
    void cleanup()
  })

  onShow(() => {
    console.log('[useLiveRoomPageSession] 页面显示')
    onPageShow?.()
  })

  onHide(() => {
    console.log('[useLiveRoomPageSession] 页面隐藏')
    onPageHide?.()
  })

  onShareAppMessage(() => {
    const courseDto = userStore.officialState?.courseDto
    const actualState = userStore.officialState?.state
    const entryState = isWebCourseState(actualState)
      ? actualState
      : userStore.miniProgramState || initialParams.value.state
    const sharePath = entryState
      ? `/subPackages/JTLive/pages/check/index?state=${entryState}`
      : `/subPackages/JTLive/pages/index/index?liveId=${liveInfo.value?.liveId || initialParams.value.liveId}`

    return {
      title: courseDto?.title || liveInfo.value?.title || '直播课程',
      path: sharePath,
      imageUrl: courseDto?.img || liveInfo.value?.cover || '',
    }
  })

  return {
    handleRetry,
  }
}
