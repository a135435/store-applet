/**
 * @module modules/room/timer
 * @description 房间定时器管理器
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 本模块是 JTLive 房间模块的定时器管理器，提供：
 * 1. 统一管理房间内的所有定时器
 * 2. 批量停止定时器（全部/超时/间隔）
 * 3. 单例模式：全局唯一实例
 *
 * @class TimerManager
 * @method getInstance - 获取单例实例
 * @method stopAll - 停止所有定时器
 * @method stopTimeouts - 停止所有 setTimeout
 * @method stopIntervals - 停止所有 setInterval
 *
 * @example
 * ```ts
 * import { TimerManager } from '@/subPackages/JTLive/modules/room/timer'
 *
 * // 获取实例
 * const timerManager = TimerManager.getInstance()
 *
 * // 停止所有定时器
 * timerManager.stopAll()
 *
 * // 仅停止 setTimeout
 * timerManager.stopTimeouts()
 *
 * // 仅停止 setInterval
 * timerManager.stopIntervals()
 * ```
 */

import { RegistryTimerType, TimerNamespace, globalTimerRegistry } from '../../core/utils/timers/registry'

/**
 * 定时器管理器类
 *
 * @description
 * 管理房间模块的所有定时器，基于全局定时器注册表实现
 */
export class TimerManager {
  private static instance: TimerManager | null = null

  /**
   * 获取单例实例
   *
   * @returns TimerManager 实例
   */
  static getInstance(): TimerManager {
    if (!TimerManager.instance) {
      TimerManager.instance = new TimerManager()
    }
    return TimerManager.instance
  }

  /**
   * 停止所有定时器
   *
   * @description
   * 清除房间命名空间下的所有定时器（包括 setTimeout 和 setInterval）
   */
  stopAll(): void {
    globalTimerRegistry.clearAll({
      namespace: TimerNamespace.ROOM,
    })
  }

  /**
   * 停止所有 setTimeout 定时器
   *
   * @description
   * 仅清除房间命名空间下的 setTimeout 定时器
   */
  stopTimeouts(): void {
    globalTimerRegistry.clearAll({
      namespace: TimerNamespace.ROOM,
      type: RegistryTimerType.TIMEOUT,
    })
  }

  /**
   * 停止所有 setInterval 定时器
   *
   * @description
   * 仅清除房间命名空间下的 setInterval 定时器
   */
  stopIntervals(): void {
    globalTimerRegistry.clearAll({
      namespace: TimerNamespace.ROOM,
      type: RegistryTimerType.INTERVAL,
    })
  }
}
