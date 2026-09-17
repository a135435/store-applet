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

/** 模板字符串把 null / undefined 拼进 path 时产生的字面量占位值 */
const INVALID_STATE_LITERALS: readonly string[] = ['null', 'undefined', 'NaN']

/**
 * state 是否可用于分享 / 登录链路
 *
 * 仅判空不够：`userStore.miniProgramState` 在缓存缺失时返回 null，
 * 被模板字符串拼进分享 path 会成为字面量 "null"（接收端拿到 state=null 后必挂）。
 */
export function isUsableState(state: unknown) {
  const normalizedState = normalizeState(state)
  if (!normalizedState) {
    return false
  }

  return !INVALID_STATE_LITERALS.includes(normalizedState)
}
