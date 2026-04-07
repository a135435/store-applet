/**
 * ControlMessageQueue - 控制消息队列
 *
 * @description
 * 独立的控制消息处理队列，确保控制消息不丢失。
 *
 * 特性：
 * 1. 队列缓存：高频消息时缓存，确保不丢失
 * 2. 异步处理：使用 nextTick 调度，不阻塞当前执行
 * 3. 错误隔离：单条消息失败不影响其他消息
 * 4. 状态监控：提供队列状态查询
 *
 * @module core/queue
 * @version 1.0.0
 * @author LiveCore Team
 */

import { nextTick } from 'vue'
import type { IMMessagePayload } from '../../modules/im/types'

/**
 * 消息处理器接口
 */
export type ControlMessageHandler = (payload: IMMessagePayload) => void

/**
 * 队列状态接口
 */
export interface QueueStats {
  /** 队列中待处理消息数量 */
  queueLength: number
  /** 是否正在处理 */
  processing: boolean
}

/**
 * 控制消息队列类
 *
 * @example
 * ```ts
 * const queue = new ControlMessageQueue((payload) => {
 *   controlHandler.handle(payload);
 * });
 *
 * // 入队单条消息
 * queue.enqueue(payload);
 *
 * // 批量入队
 * queue.enqueueBatch([payload1, payload2]);
 *
 * // 获取队列状态
 * const stats = queue.getStats();
 * console.log('待处理:', stats.queueLength);
 *
 * // 清空队列
 * queue.clear();
 * ```
 */
export class ControlMessageQueue {
  /** 消息队列 */
  private queue: IMMessagePayload[] = []

  /** 是否正在处理 */
  private processing = false

  /** 消息处理器 */
  private handler: ControlMessageHandler

  /** 调度标记（防止重复调度） */
  private scheduled = false

  /**
   * 构造函数
   * @param handler - 消息处理函数
   */
  constructor(handler: ControlMessageHandler) {
    this.handler = handler
  }

  /**
   * 入队单条消息
   *
   * @description
   * 立即返回，不阻塞。消息会在下一个 tick 中处理。
   *
   * @param payload - 消息载荷
   */
  enqueue(payload: IMMessagePayload): void {
    this.queue.push(payload)
    this.scheduleProcess()
  }

  /**
   * 批量入队
   *
   * @description
   * 批量添加消息到队列，立即返回。
   *
   * @param payloads - 消息载荷数组
   */
  enqueueBatch(payloads: IMMessagePayload[]): void {
    if (payloads.length === 0)
      return

    this.queue.push(...payloads)
    this.scheduleProcess()

    console.debug('[ControlMessageQueue] 批量入队:', {
      count: payloads.length,
      queueLength: this.queue.length,
    })
  }

  /**
   * 调度处理
   *
   * @description
   * 使用 nextTick 调度，确保不阻塞当前执行。
   * 使用 scheduled 标记防止重复调度。
   *
   * @private
   */
  private scheduleProcess(): void {
    if (this.processing || this.scheduled)
      return

    this.scheduled = true

    // 使用 nextTick 调度，不阻塞当前执行
    nextTick(() => {
      this.scheduled = false
      this.processQueue()
    })
  }

  /**
   * 处理队列
   *
   * @description
   * 取出当前所有待处理消息，逐条处理。
   * 单条消息失败不影响其他消息。
   *
   * @private
   */
  private processQueue(): void {
    if (this.queue.length === 0) {
      this.processing = false
      return
    }

    this.processing = true

    // 取出当前所有待处理消息（避免处理期间新消息被遗漏）
    const batch = this.queue.splice(0, this.queue.length)

    console.debug('[ControlMessageQueue] 开始处理:', {
      count: batch.length,
      remaining: this.queue.length,
    })

    // 逐条处理
    let successCount = 0
    let failCount = 0

    batch.forEach((payload) => {
      try {
        this.handler(payload)
        successCount++
      }
      catch (error) {
        failCount++
        console.error('[ControlMessageQueue] 处理失败:', {
          error,
          type: payload.type,
          id: payload.id,
        })
      }
    })

    console.debug('[ControlMessageQueue] 处理完成:', {
      total: batch.length,
      success: successCount,
      fail: failCount,
    })

    this.processing = false

    // 如果处理期间有新消息入队，继续处理
    if (this.queue.length > 0) {
      this.scheduleProcess()
    }
  }

  /**
   * 清空队列
   *
   * @description
   * 清空队列并重置处理状态。
   * 已在处理中的消息会继续处理完成。
   */
  clear(): void {
    const clearedCount = this.queue.length
    this.queue = []
    this.scheduled = false

    console.debug('[ControlMessageQueue] 队列已清空:', {
      clearedCount,
    })
  }

  /**
   * 获取队列状态
   *
   * @returns 队列状态信息
   */
  getStats(): QueueStats {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
    }
  }

  /**
   * 更新处理器
   *
   * @description
   * 用于运行时更新处理器（如重新进入直播间时）
   *
   * @param handler - 新的消息处理函数
   */
  setHandler(handler: ControlMessageHandler): void {
    this.handler = handler
    console.debug('[ControlMessageQueue] 处理器已更新')
  }
}
