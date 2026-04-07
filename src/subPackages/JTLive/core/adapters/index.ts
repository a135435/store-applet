/**
 * @module core/adapters
 * @description 适配器模块统一导出
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 本模块是 JTLive Core 的适配器层，提供：
 * 1. 平台适配器（PlatformAdapter）：统一处理 uni-app 和微信小程序的跨平台 API 差异
 * 2. 类型定义（types）：定义所有适配器的接口和元数据类型
 *
 * @exports
 * - PlatformAdapter: 平台适配器类，提供统一的跨平台 API
 * - PLATFORM_RUNTIME: 平台运行时常量（便捷访问）
 * - IHttpAdapter: HTTP 适配器接口
 * - IIMAdapter: IM 适配器接口
 * - IUserStoreAdapter: 用户存储适配器接口
 * - AdapterValidationRules: 适配器验证规则
 *
 * @example
 * ```ts
 * import { PlatformAdapter, PLATFORM_RUNTIME } from '@/subPackages/JTLive/core/adapters'
 *
 * // 获取平台信息
 * const platform = PlatformAdapter.getPlatform()
 * if (platform.isIOS) {
 *   // iOS 特定逻辑
 * }
 *
 * // 使用便捷常量
 * if (PLATFORM_RUNTIME.isWechat) {
 *   // 微信小程序特定逻辑
 * }
 * ```
 */

export * from './types'
export { PLATFORM_RUNTIME, PlatformAdapter } from './platform-adapter'