/**
 * 服务初始化 - Service Locator 配置
 *
 * @description
 * 注册所有核心单例服务到 ServiceLocator。
 * 统一管理服务生命周期。
 *
 * @author LiveCore Team
 * @version 2.0.0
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

