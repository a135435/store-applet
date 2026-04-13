/**
 * @module core/service-locator
 * @description 服务定位器模块 - 依赖注入容器统一导出
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 2.1.0
 *
 * @description
 * 本模块是 JTLive Core 的依赖注入容器，提供：
 * 1. 服务定位器（ServiceLocator）：统一管理所有核心服务的注册、获取、销毁
 * 2. 服务初始化（initServices）：一次性初始化所有核心服务
 * 3. 服务键（ServiceKeys）：服务标识符常量
 * 4. 便捷函数：registerService/getService 等快捷方法
 *
 * @features
 * - 单例管理：自动管理单例服务的创建和销毁
 * - 依赖注入：支持服务间依赖关系
 * - 类型安全：ServiceKeys 提供类型安全的标识符
 * - 生命周期：register/unregister/destroy 管理服务生命周期
 * - 延迟初始化：支持延迟初始化服务
 * - 调试支持：getServiceNames/getServiceDebugInfo 查询服务状态
 *
 * @exports
 * - ServiceLocator: 服务定位器类
 * - ServiceKeys: 服务标识符常量
 * - registerService: 注册服务便捷函数
 * - getService: 获取服务便捷函数
 * - initServices: 初始化所有核心服务
 *
 * @example
 * ```ts
 * import { ServiceLocator, ServiceKeys, initServices } from '@/subPackages/JTLive/core/service-locator'
 *
 * // 初始化所有服务（应用启动时）
 * initServices()
 *
 * // 获取服务实例
 * const dispatcher = ServiceLocator.get(ServiceKeys.MESSAGE_DISPATCHER)
 *
 * // 注册自定义服务
 * ServiceLocator.register('my-service', () => new MyService())
 *
 * // 获取服务调试信息
 * const debugInfo = ServiceLocator.getServiceDebugInfo()
 * ```
 */

// 导出服务定位器类和便捷函数
export * from './locator'

// 导出服务初始化函数
export * from './services'
