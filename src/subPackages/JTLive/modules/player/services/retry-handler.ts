/**
 * 重试处理器
 *
 * @description
 * 处理播放器重试逻辑
 *
 * @version 1.0.0
 * @date 2026-04-02
 */

import type { Ref } from 'vue'
import { ref } from 'vue'

/**
 * 重试配置
 */
export interface RetryConfig {
  maxRetries: number
  retryInterval: number
  backoffMultiplier: number
}

/**
 * 重试结果
 */
export interface RetryResult {
  success: boolean
  attempts: number
  lastError?: Error
}

/**
 * 降级判断结果
 */
export interface DowngradeResult {
  shouldDowngrade: boolean
  newPlayerType?: 'live-player' | 'video'
  reason?: string
}

/**
 * 重试处理器
 */
export class PlayerRetryHandler {
  private retryCount: Ref<number>
  private config: RetryConfig

  constructor(config?: Partial<RetryConfig>) {
    this.retryCount = ref(0)
    this.config = {
      maxRetries: config?.maxRetries ?? 3,
      retryInterval: config?.retryInterval ?? 1000,
      backoffMultiplier: config?.backoffMultiplier ?? 1.5,
    }
  }

  /**
   * 执行重试
   */
  async retry(operation: () => Promise<void>): Promise<RetryResult> {
    let attempts = 0
    let lastError: Error | undefined

    while (attempts < this.config.maxRetries) {
      try {
        await operation()
        this.retryCount.value = attempts
        return { success: true, attempts: attempts + 1 }
      }
      catch (error) {
        attempts++
        lastError = error instanceof Error ? error : new Error(String(error))

        if (attempts < this.config.maxRetries) {
          const delay = this.calculateDelay(attempts)
          await this.sleep(delay)
        }
      }
    }

    this.retryCount.value = attempts
    return { success: false, attempts, lastError }
  }

  /**
   * 计算延迟时间（指数退避）
   */
  private calculateDelay(attempt: number): number {
    const baseDelay = this.config.retryInterval
    const backoff = Math.pow(this.config.backoffMultiplier, attempt - 1)
    return Math.min(baseDelay * backoff, 10000) // 最大 10 秒
  }

  /**
   * 判断是否应该尝试降级
   */
  shouldAttemptDowngrade(options: {
    playSrc: string
    error: { code: number; message: string }
    currentPlayerType: 'live-player' | 'video'
  }): DowngradeResult {
    const { error, currentPlayerType } = options

    // 错误代码列表：需要降级
    const downgradeErrorCodes = [
      -2301, // FLV 解析错误
      2101,  // 播放错误
      2102,  // 网络错误
    ]

    if (downgradeErrorCodes.includes(error.code)) {
      // 如果是 live-player，降级到 video
      if (currentPlayerType === 'live-player') {
        return {
          shouldDowngrade: true,
          newPlayerType: 'video',
          reason: `检测到错误 ${error.code}，建议降级到 video 播放器`,
        }
      }
    }

    return { shouldDowngrade: false }
  }

  /**
   * 重置重试计数
   */
  reset(): void {
    this.retryCount.value = 0
  }

  /**
   * 获取当前重试次数
   */
  getRetryCount(): number {
    return this.retryCount.value
  }

  /**
   * 延迟函数
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}
