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
import { RoomStyleEnum } from '@/subPackages/JTLive/types/course'

export type LiveRoomPageContext = ReturnType<typeof useLiveRoomPage>

// 顶部侧边入口索引（积分、红包保留在顶部；订单/优惠券/反馈已下移至底部，见 JT_LIVE_BOTTOM_ENTRY_INDEX）
export const JT_LIVE_SIDE_ENTRY_INDEX = {
  point: 0,
  redPacket: 1,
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

// ─── 底部侧边入口定位（优惠券/订单/反馈，位于讲解商品浮窗上方）───
// 与顶部 hook 镜像对称：index 越小越靠下（越贴近讲解商品浮窗）
export const JT_LIVE_BOTTOM_ENTRY_INDEX = {
  feedback: 0,
  order: 1,
  coupon: 2,
} as const

// 按钮自身尺寸（px，与顶部 hook 保持一致）
const JT_LIVE_BOTTOM_ENTRY_ICON_SIZE = 44
// 按钮之间的垂直间距（px）：图标 44px 固定，此值为按钮间空白
const JT_LIVE_BOTTOM_ENTRY_GAP = 6
// 按钮组与讲解商品浮窗顶部的间距（px）
const JT_LIVE_BOTTOM_ENTRY_OFFSET = 42

// 讲解商品浮窗与底部操作栏的 rpx 尺寸（取自 RecommendGoodsCard / footer-wrapper 样式）
// 浮窗整体高度：padding 8rpx×2 + 图片 194rpx + 标题(margin 8rpx×2 + 文字 26rpx×1.3) + 价格条 48rpx ≈ 308rpx
const JT_LIVE_RECOMMEND_CARD_HEIGHT_RPX = 308
// 浮窗与 footer 顶部间距（recommend-goods-card-float bottom: calc(100% + 10rpx)）
const JT_LIVE_RECOMMEND_CARD_GAP_RPX = 10
// 底部输入区 min-height（input-area.stream）
const JT_LIVE_FOOTER_INPUT_RPX = 72
// 商品入口按钮高度（feature-entry__product-button）
const JT_LIVE_FOOTER_PRODUCT_BTN_RPX = 100
// 问答入口高度（feature-entry__bubble 36px + label margin 6px + line-height 16px ≈ 58px）
const JT_LIVE_FOOTER_ANSWER_ENTRY_PX = 58
// content-wrapper 距屏幕底部固定偏移
const JT_LIVE_CONTENT_WRAPPER_BOTTOM = 22

// rpx → px：按实际屏宽换算（750rpx = 屏幕宽度），消除不同设备 rpx 缩放差异
function rpxToPx(rpx: number): number {
  try {
    const screenWidth = Number(uni.getSystemInfoSync().screenWidth) || 375
    return (rpx / 750) * screenWidth
  }
  catch {
    return rpx / 2 // 兜底 iPhone6 基准
  }
}

// 底部安全区（iPhone X 等机型 Home Indicator）
function getSafeAreaBottom(): number {
  try {
    return Number(uni.getSystemInfoSync().safeAreaInsets?.bottom || 0)
  }
  catch {
    return 0
  }
}

// footer-actions 区域高度（px）：取各 feature-entry 高度的最大值
function resolveFooterActionsHeight(): number {
  return Math.max(
    rpxToPx(JT_LIVE_FOOTER_PRODUCT_BTN_RPX),
    JT_LIVE_FOOTER_ANSWER_ENTRY_PX,
  )
}

export function useLiveBottomEntryStyle(index: number) {
  // 讲解商品浮窗的屏幕位置取决于底部操作栏高度，需按房间样式区分，否则一种模式必重叠或偏远
  const { liveRoomConfigReactive } = useLiveRoomPageContext()
  return computed(() => {
    const isCourse = liveRoomConfigReactive.roomStyle === RoomStyleEnum.course
    const safeArea = getSafeAreaBottom()
    const inputHeight = rpxToPx(JT_LIVE_FOOTER_INPUT_RPX)
    const actionsHeight = resolveFooterActionsHeight()

    // footer 内容高度：stream 单行取最大值；course 上下双行(input + gap12 + actions)
    const footerContentHeight = isCourse
      ? inputHeight + 12 + actionsHeight
      : Math.max(inputHeight, actionsHeight)
    // footer-wrapper 高度 = padding-top(8/12) + 内容 + padding-bottom(safe + 12)
    const footerHeight = (isCourse ? 12 : 8) + footerContentHeight + safeArea + 12

    // 讲解商品浮窗顶边距屏幕底部 = content-wrapper bottom + footer 高度 + 浮窗间距 + 浮窗高度
    const recommendCardTop = JT_LIVE_CONTENT_WRAPPER_BOTTOM
      + footerHeight
      + rpxToPx(JT_LIVE_RECOMMEND_CARD_GAP_RPX)
      + rpxToPx(JT_LIVE_RECOMMEND_CARD_HEIGHT_RPX)

    const bottom = recommendCardTop
      + JT_LIVE_BOTTOM_ENTRY_OFFSET
      + index * (JT_LIVE_BOTTOM_ENTRY_ICON_SIZE + JT_LIVE_BOTTOM_ENTRY_GAP)

    return { bottom: `${bottom}px` }
  })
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
