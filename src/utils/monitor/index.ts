/**
 * Aegis 监控工具导出接口
 * @description 提供简洁的 API 供外部使用
 */
export * from './types'
export { default as AegisMonitor } from './core'

// #ifdef MP-WEIXIN
import AegisMonitor from './core'
// #endif

import type { AegisConfig, ApiErrorInfo, ReportEventExt } from './types'

/** 初始化 Aegis */
export function initAegis(config?: AegisConfig): void {
  // #ifdef MP-WEIXIN
  AegisMonitor.getInstance().init(config)
  // #endif
}

/** 设置用户 ID */
export function setAegisUserId(userId: string): void {
  // #ifdef MP-WEIXIN
  AegisMonitor.getInstance().setUserId(userId)
  // #endif
}

/** 上报普通错误 */
export function reportAegisError(error: Error | string, msg?: string): void {
  // #ifdef MP-WEIXIN
  AegisMonitor.getInstance().reportError(error, msg)
  // #endif
}

/** 上报 API 错误 */
export function reportAegisApiError(params: ApiErrorInfo): void {
  // #ifdef MP-WEIXIN
  AegisMonitor.getInstance().reportApiError(params)
  // #endif
}

/** 上报自定义事件 */
export function reportAegisEvent(name: string, ext?: ReportEventExt): void {
  // #ifdef MP-WEIXIN
  AegisMonitor.getInstance().reportEvent(name, ext)
  // #endif
}

/** 上报自定义事件 */
export function reportAegisEventCustom(name: string, ext1: Record<string, unknown>, summary: string): void {
  reportAegisEvent(name, {
    ext1: JSON.stringify(ext1),
    ext2: summary,
  })
}
