/**
 * @module modules/player/services/retry-handler
 * @description 播放器重试处理器
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 处理播放器重试逻辑，支持指数退避策略和自动降级判断。
 * 用于播放失败时的自动重试和播放器类型降级决策。
 *
 * @features
 * - 重试执行：retry 方法支持最多 N 次重试
 * - 指数退避：calculateDelay 计算递增延迟时间
 * - 降级判断：shouldAttemptDowngrade 判断是否需要降级
 * - 配置管理：RetryConfig 支持自定义重试参数
 * - 结果追踪：RetryResult 记录重试结果和错误信息
 * - 计数管理：retryCount/getRetryCount/reset 方法
 *
 * @class PlayerRetryHandler
 * - constructor: 构造函数（可选 RetryConfig）
 * - retry: 执行重试（operation 函数）
 * - calculateDelay: 计算延迟时间（指数退避）
 * - shouldAttemptDowngrade: 判断是否应该降级
 * - reset: 重置重试计数
 * - getRetryCount: 获取当前重试次数
 *
 * @config RetryConfig
 * - maxRetries: 最大重试次数（默认 3）
 * - retryInterval: 重试间隔（默认 1000ms）
 * - backoffMultiplier: 退避倍数（默认 1.5）
 *
 * @result RetryResult
 * - success: 是否成功
 * - attempts: 重试次数
 * - lastError: 最后的错误
 *
 * @result DowngradeResult
 * - shouldDowngrade: 是否应该降级
 * - newPlayerType: 新播放器类型
 * - reason: 降级原因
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
