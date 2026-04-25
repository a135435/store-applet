/**
 * @module core/utils
 * @description 核心工具函数模块统一导出
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 本模块是 JTLive Core 的工具函数集合，提供：
 * 1. 环境检测（env）：检测运行环境（微信小程序、APP、H5等）
 * 2. 错误处理（error）：统一的错误处理和上报机制
 * 3. 定时器管理（timers/registry）：统一的定时器注册和管理
 *
 * @exports
 * - 环境检测: isWechat, isAPP, isIOS, isAndroid, getPlatform
 * - 错误处理: LiveCoreError, createError, reportError
 * - 定时器: globalTimerRegistry, TimerNamespace, registerTimer, clearTimer
 *
 * @example
 * ```ts
 * import { isWechat, globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils'
 *
 * // 环境检测
 * if (isWechat()) {
 *   console.log('当前是微信小程序环境')
 * }
 *
 * // 使用注册式定时器
 * const timerId = globalTimerRegistry.setTimeout(
 *   TimerNamespace.CORE,
 *   () => console.log('定时器触发'),
 *   1000,
 *   'my-timer'
 * )
 *
 * // 清除定时器
 * globalTimerRegistry.clearTimeout(timerId)
 * ```
 */

// 环境检测
export * from './env'

// 错误处理
export * from './error'

// 定时器
export * from './timers/registry'

// 时间格式化
export * from './time'
