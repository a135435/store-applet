/**
 * @module core/service-locator/services
 * @description 服务初始化配置 - 注册所有核心单例服务
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 2.0.0
 *
 * @description
 * 注册所有核心单例服务到 ServiceLocator，统一管理服务生命周期。
 * 应在应用启动时调用 initServices() 一次。
 *
 * @features
 * - IM服务：MessageDispatcher（消息分发器）、CommentManager（评论管理器）
 * - Room服务：TimerManager（定时器管理器）
 * - 自动初始化：CommentManager 自动调用 initService
 * - 销毁函数：每个服务注册对应的销毁回调
 *
 * @registered-services
 * - MESSAGE_DISPATCHER: MessageDispatcher.getInstance()
 * - COMMENT_MANAGER: new CommentManager() + 自动初始化
 * - TIMER_MANAGER: TimerManager.getInstance()
 *
 * @function initServices
 * - 初始化所有核心服务
 * - 注册到 ServiceLocator
 * - 设置销毁回调
 * - 应用启动时调用一次
 *
 * @example
 * ```ts
 * import { initServices } from '@/subPackages/JTLive/core/service-locator/services'
 *
 * // 在应用启动时初始化服务
 * initServices()
 *
 * // 之后可以通过 ServiceLocator 获取服务
 * const dispatcher = ServiceLocator.get(ServiceKeys.MESSAGE_DISPATCHER)
 * ```
 */

import { MessageDispatcher } from '../../modules/im/core/message-dispatcher'
import { CommentManager } from '../../modules/im/core/service'
import { TimerManager } from '../../modules/room/timer'
import { ServiceKeys, ServiceLocator } from './locator'

/**
 * 初始化所有核心服务
 *
 * @description
 * 注册所有单例服务到 ServiceLocator。
 * 应在应用启动时调用一次。
 *
 * @example
 * ```ts
 * import { initServices } from '@jiuwei/livecore-core'
 *
 * // 在应用启动时初始化服务
 * initServices()
 * ```
 */
export function initServices(): void {
  console.debug('开始初始化核心服务...')

  // ============================================
  // IM 服务
  // ============================================

  // 注册 MessageDispatcher
  ServiceLocator.register(
    ServiceKeys.MESSAGE_DISPATCHER,
    () => MessageDispatcher.getInstance(),
    (instance) => {
      instance.destroy()
    },
  )

  // 注册 CommentManager
  ServiceLocator.register(
    ServiceKeys.COMMENT_MANAGER,
    () => {
      const manager = new CommentManager()
      // 自动初始化
      manager.initService({ sendInterval: 0 }).catch((error) => {
        console.error('初始化失败:', error)
      })
      return manager
    },
    (instance) => {
      instance.destroy()
    },
  )

  // ============================================
  // Room 服务
  // ============================================

  // 注册 TimerManager
  ServiceLocator.register(
    ServiceKeys.TIMER_MANAGER,
    () => TimerManager.getInstance(),
    (instance) => {
      // TimerManager 没有销毁方法，但可以停止所有定时器
      instance.stopAll()
    },
  )

  console.debug('核心服务初始化完成')
}

