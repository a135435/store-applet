/**
 * @module core/utils/timers
 * @description 定时器工具模块 - 导出全局定时器注册中心
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 本模块导出全局定时器注册中心（GlobalTimerRegistry），
 * 提供统一的定时器管理机制。
 *
 * @exports
 * - GlobalTimerRegistry: 全局定时器注册中心类
 * - globalTimerRegistry: 全局单例实例
 * - TimerNamespace: 定时器命名空间枚举
 * - RegistryTimerType: 定时器类型枚举
 * - TimerMetadata: 定时器元数据接口
 * - TimerStats: 定时器统计信息接口
 * - ClearOptions: 清除选项接口
 *
 * @example
 * ```ts
 * import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers'
 *
 * // 创建定时器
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

export * from './registry'
