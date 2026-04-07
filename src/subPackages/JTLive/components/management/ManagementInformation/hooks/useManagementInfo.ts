/**
 * @copyFrom src/subPackages/S/Demo/components/ManagementInformation/hooks/useManagementInfo.ts
 * @description 基于 JTLive 页面上下文做经营信息薄适配。
 */

import { computed, ref } from 'vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import type { JTLiveManagementInfo } from '@/subPackages/JTLive/types/room'

export function useManagementInfo() {
  const { liveCourseDetailReactive } = useLiveRoomPageContext()

  const isManagementInfoShow = ref(false)
  const isLoading = ref(false)
  const statusBarHeight = (() => {
    try {
      const systemInfo = uni.getSystemInfoSync()
      return Number(systemInfo.statusBarHeight || systemInfo.safeAreaInsets?.top || 0)
    }
    catch (error) {
      console.error('[useManagementInfo] 获取状态栏高度失败:', error)
      return 0
    }
  })()

  const managementInfo = computed<JTLiveManagementInfo | null>(() => {
    return liveCourseDetailReactive.studioOperateInfoDTO || null
  })

  const showManagementInfoEntry = computed(() => {
    return !!(liveCourseDetailReactive.studioOperateInfoId || liveCourseDetailReactive.studioOperateInfoDTO)
  })

  const managementInfoIconStyle = computed(() => {
    return {
      top: `${statusBarHeight}px`,
    }
  })

  function handleOpenManagementInfo() {
    if (!showManagementInfoEntry.value) {
      return
    }

    isManagementInfoShow.value = true
  }

  function handleBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      uni.navigateBack({ delta: 1 })
      return
    }

    uni.switchTab({
      url: '/pages/Home/index',
      fail: () => {
        uni.reLaunch({ url: '/pages/Home/index' })
      },
    })
  }

  return {
    showManagementInfoEntry,
    isManagementInfoShow,
    managementInfoIconStyle,
    managementInfo,
    isLoading,
    handleOpenManagementInfo,
    handleBack,
  }
}
