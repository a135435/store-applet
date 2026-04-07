/**
 * 事件总线
 *
 * @description
 * 轻量级事件总线，基于 mitt 实现
 * 提供类型安全的事件监听和触发
 *
 * @module core/event/bus
 * @version 0.2.0
 */

import type { Emitter } from 'mitt'
import mitt from 'mitt'
import { onUnmounted } from 'vue'

/**
 * 事件类型定义
 * 所有事件都应该是 Record<string, unknown> 类型
 */
export type Events = Record<string, unknown>

/**
 * 创建事件总线
 *
 * @typeParam T - 事件类型映射
 * @returns mitt Emitter 实例
 *
 * @example
 * ```ts
 * // 定义事件类型
 * interface MyEvents {
 *   'user:login': { userId: string }
 *   'user:logout': void
 *   'message:received': Message
 * }
 *
 * // 创建事件总线
 * const bus = createEventBus<MyEvents>()
 *
 * // 监听事件
 * bus.on('user:login', (data) => {
 *   console.log('用户登录:', data.userId)
 * })
 *
 * // 触发事件
 * bus.emit('user:login', { userId: '123' })
 *
 * // 移除监听
 * bus.off('user:login')
 * ```
 */
export function createEventBus<T extends Events>(): Emitter<T> {
  return mitt<T>()
}

/**
 * 全局事件总线
 * 用于跨模块通信
 */
export const globalBus = createEventBus()

/**
 * 事件处理器类型（类型安全）
 */
type EventHandler<T = unknown> = (data: T) => void

/**
 * 事件总线 Hook
 * 自动管理事件监听器的生命周期（组件卸载时自动清理）
 *
 * @returns 事件总线实例
 */
export function useEventBus<T extends Events = Events>() {
  const listeners: Array<{ event: string, handler: EventHandler }> = []

  /**
   * 监听事件
   */
  const on = <K extends string>(event: K, handler: EventHandler<T[K]>) => {
    globalBus.on(event, handler as EventHandler)
    listeners.push({ event, handler: handler as EventHandler })
  }

  /**
   * 移除事件监听
   */
  const off = <K extends string>(event: K, handler?: EventHandler<T[K]>) => {
    if (handler) {
      globalBus.off(event, handler as EventHandler)
      const index = listeners.findIndex(l => l.event === event && l.handler === handler)
      if (index !== -1)
        listeners.splice(index, 1)
    }
    else {
      const toRemove = listeners.filter(l => l.event === event)
      toRemove.forEach(l => globalBus.off(l.event, l.handler))
      for (let i = listeners.length - 1; i >= 0; i--) {
        if (listeners[i].event === event) {
          listeners.splice(i, 1)
        }
      }
    }
  }

  /**
   * 触发事件
   */
  const emit = <K extends string>(event: K, eventData?: T[K]) => {
    globalBus.emit(event, eventData)
  }

  /**
   * 清理所有监听器
   */
  const cleanup = () => {
    listeners.forEach(({ event, handler }) => {
      globalBus.off(event, handler)
    })
    listeners.length = 0
  }

  // 组件卸载时自动清理
  onUnmounted(() => {
    cleanup()
  })

  return {
    on,
    off,
    emit,
    cleanup,
    bus: globalBus,
  }
}
