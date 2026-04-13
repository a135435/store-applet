/**
 * @module pages/index/hooks/useLiveRoomPageContext
 * @description 直播页上下文管理 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 提供直播页面的上下文注入/提取机制，供页面内组件直接消费，
 * 避免 props 层层透传。同时提供侧边入口定位工具。
 *
 * @features
 * - 上下文注入：页面根节点调用 provide 注入上下文
 * - 上下文提取：子组件通过 inject 获取上下文
 * - 侧边入口定位：计算侧边按钮（积分、红包、订单等）的 top 位置
 * - 导航高度计算：自动适配不同设备的状态栏和导航栏高度
 *
 * @example
 * ```typescript
 * // 页面根节点
 * const page = useLiveRoomPage()
 * provideLiveRoomPageContext(page)
 *
 * // 子组件
 * const context = useLiveRoomPageContext()
 * context.openStorePopup()
 *
 * // 侧边入口样式
 * const style = useLiveSideEntryStyle(JT_LIVE_SIDE_ENTRY_INDEX.point)
 * ```
 */

import type { InjectionKey } from 'vue'
import type { useLiveRoomPage } from './useLiveRoomPage'
import { computed, inject, provide } from 'vue'

export type LiveRoomPageContext = ReturnType<typeof useLiveRoomPage>

export const JT_LIVE_SIDE_ENTRY_INDEX = {
  point: 0,
  redPacket: 1,
  order: 2,
  coupon: 3,
  feedback: 4,
} as const

const JT_LIVE_SIDE_ENTRY_ICON_SIZE = 44
const JT_LIVE_SIDE_ENTRY_GAP = 12
const JT_LIVE_SIDE_ENTRY_BASE_TOP = 20

const LiveRoomPageContextKey: InjectionKey<LiveRoomPageContext> = 'jt-live-room-page-context' as any

function getNavigationOverallHeight() {
  try {
    const systemInfo = uni.getSystemInfoSync()
    const statusBarHeight = Number(systemInfo.statusBarHeight || systemInfo.safeAreaInsets?.top || 0)

    if (typeof uni.getMenuButtonBoundingClientRect === 'function') {
      const menuRect = uni.getMenuButtonBoundingClientRect()
      const menuHeight = Number(menuRect?.height || 0)
      const menuTop = Number(menuRect?.top || 0)
      const menuGap = Math.max(0, menuTop - statusBarHeight)

      if (menuHeight > 0) {
        return statusBarHeight + menuHeight + menuGap * 2
      }
    }

    return statusBarHeight + 44
  }
  catch {
    return 44
  }
}

function resolveSideEntryTop(index: number) {
  return getNavigationOverallHeight()
    + JT_LIVE_SIDE_ENTRY_BASE_TOP
    + index * (JT_LIVE_SIDE_ENTRY_ICON_SIZE + JT_LIVE_SIDE_ENTRY_GAP)
}

export function useLiveSideEntryStyle(index: number) {
  return computed(() => ({
    top: `${resolveSideEntryTop(index)}px`,
  }))
}

/**
 * 提供直播页上下文，供页面内组件直接消费，避免层层透传。
 */
export function provideLiveRoomPageContext(context: LiveRoomPageContext) {
  provide(LiveRoomPageContextKey, context)
}

/**
 * 注入直播页上下文。
 */
export function useLiveRoomPageContext() {
  const context = inject(LiveRoomPageContextKey)
  if (!context) {
    throw new Error('[useLiveRoomPageContext] 未找到直播页上下文，请确认已在页面根节点调用 provideLiveRoomPageContext')
  }

  return context
}
