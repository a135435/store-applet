/**
 * @module core/event
 * @description 事件系统模块统一导出
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 本模块是 JTLive Core 的事件系统，提供：
 * 1. 事件总线（EventBus）：基于 mitt 的轻量级事件总线
 * 2. 类型安全：支持类型安全的事件监听和触发
 * 3. 统一事件定义：所有模块的事件枚举（营销、直播、房间、商品等）
 * 4. 事件数据映射：LiveCoreEventMap 定义事件和数据的对应关系
 *
 * @exports
 * - createEventBus: 创建事件总线
 * - EventBus: 事件总线实例
 * - LiveCoreEvents: 统一事件枚举
 * - LiveCoreEventMap: 事件数据类型映射
 * - getEventKey: 获取事件键名（用于日志和调试）
 * - 各模块事件枚举: InteractionEvents, LiveEvents, RoomEvents, ProductEvents, TimerEvents, IMEvents, ErrorEvents
 *
 * @example
 * ```ts
 * import { createEventBus, LiveCoreEvents } from '@/subPackages/JTLive/core/event'
 *
 * // 创建事件总线
 * const bus = createEventBus()
 *
 * // 监听事件
 * bus.on(LiveCoreEvents.STREAM_START, () => {
 *   console.log('直播开始')
 * })
 *
 * // 触发事件
 * bus.emit(LiveCoreEvents.STREAM_START)
 * ```
 */

export * from './bus'
export * from './types'
