/**
 * JTLive / 社群直播入口 state 工具。
 *
 * @description
 * 这里放主包公共目录，避免 S 分包直接依赖 JTLive 分包内模块，
 * 导致微信小程序运行时出现跨分包 require 失败。
 */

const SHORT_LINK_PREFIXES = ['sg_', 'QrLink_'] as const

function normalizeState(state: unknown) {
  return state == null ? '' : String(state).trim()
}

export function isShortLinkState(state: unknown) {
  const normalizedState = normalizeState(state)
  if (!normalizedState) {
    return false
  }

  return SHORT_LINK_PREFIXES.some(prefix => normalizedState.startsWith(prefix))
}

export function isWebCourseState(state: unknown) {
  const normalizedState = normalizeState(state)
  return !!normalizedState && !isShortLinkState(normalizedState)
}
