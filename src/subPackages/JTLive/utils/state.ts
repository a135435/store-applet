/**
 * @module utils/state
 * @description state 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * state 相关功能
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
