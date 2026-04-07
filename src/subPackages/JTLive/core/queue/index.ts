/**
 * @module core/queue
 * @description 队列模块统一导出
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 本模块是 JTLive Core 的队列系统，提供：
 * 1. 控制消息队列（ControlMessageQueue）：用于处理直播间的控制消息
 * 2. 队列管理：消息入队、出队、批量处理
 * 3. 性能统计：队列长度、处理时间、成功率等
 *
 * @exports
 * - ControlMessageQueue: 控制消息队列类
 * - ControlMessageHandler: 消息处理器类型
 * - QueueStats: 队列统计信息类型
 *
 * @example
 * ```ts
 * import { ControlMessageQueue } from '@/subPackages/JTLive/core/queue'
 *
 * // 创建消息队列
 * const queue = new ControlMessageQueue()
 *
 * // 注册消息处理器
 * queue.registerHandler('custom-message', async (message) => {
 *   console.log('处理消息:', message)
 * })
 *
 * // 入队消息
 * queue.enqueue({ type: 'custom-message', data: {} })
 *
 * // 获取统计信息
 * const stats = queue.getStats()
 * console.log('队列统计:', stats)
 * ```
 */

export {
  type ControlMessageHandler,
  ControlMessageQueue,
  type QueueStats,
} from './ControlMessageQueue'
