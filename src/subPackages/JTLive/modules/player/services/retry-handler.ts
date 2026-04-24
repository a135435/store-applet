/**
 * @module modules/player/services/retry-handler
 * @description 播放器重试处理器（借鉴 livecore-lite v4.0.0）
 * @author LiveCore Team
 * @date 2026-04-18
 * @version 4.0.0
 *
 * @description
 * 借鉴 livecore-lite 的重试机制设计：
 * - 支持 retryAction（自定义重试动作，Video模式强制刷新）
 * - 支持 validator（验证播放是否真正成功）
 * - 延迟策略：2s, 4s, 6s, 8s, 10s
 * - executeRefreshAndRetry：强制刷新 + 超时控制 + 验证
 *
 * @changes v4.0.0
 *   - ✅ 新增：retryAction 参数支持
 *   - ✅ 新增：executeRefreshAndRetry 方法
 *   - ✅ 新增：延迟策略（2s递增）
 *   - ✅ 新增：setSafeTimer/clearSafeTimer 方法
 *   - ✅ 保持：RetryHandlerCallbacks 接口
 */

import type { Ref } from 'vue'
import { ref } from 'vue'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'
import { isFatalError } from '../fatal-error'

// ============================================
// 类型定义
// ============================================

/**
 * 重试配置
 */
export interface RetryConfig {
  /** 最大重试次数 */
  maxRetries: number
  /** 基础重试间隔（毫秒） */
  retryInterval: number
  /** 退避倍数 */
  backoffMultiplier: number
}

/**
 * 重试处理器回调接口
 *
 * @description
 * 用于通知 UI 层重试状态变化，支持 loading 显示/隐藏
 */
export interface RetryHandlerCallbacks {
  /** 重试开始回调（显示 loading） */
  onRetryStart?: () => void
  /** 重试成功回调（隐藏 loading） */
  onRetrySuccess?: () => void
  /** 重试失败回调（隐藏 loading，可能显示错误提示） */
  onRetryError?: (error: any, isMax: boolean) => void
  /** 重试结束回调（成功或达到最大次数） */
  onRetryEnd?: () => void
  /** 强制刷新播放器回调（销毁重建） */
  onReload?: () => Promise<void>
  /** 自定义重试动作（替代默认的 play()） */
  retryAction?: (error?: any) => Promise<void>
  /** 播放验证器（验证播放是否真正成功） */
  validator?: () => Promise<void>
}

/**
 * 重试结果
 */
export interface RetryResult {
  success: boolean
  attempts: number
  lastError?: Error
}

// ============================================
// 常量配置
// ============================================

/** 常规重试超时（15秒）- 借鉴 livecore-lite */
const REGULAR_RETRY_TIMEOUT = 15000

/** 快速重试超时（10秒） */
const QUICK_RETRY_TIMEOUT = 10000

/** 验证器超时（8秒） */
const VALIDATOR_TIMEOUT = 8000

// ============================================
// PlayerRetryHandler 类
// ============================================

/**
 * 播放器重试处理器（借鉴 livecore-lite v4.0.0）
 *
 * @example
 * ```ts
 * const handler = new PlayerRetryHandler({
 *   onRetryStart: () => PlatformAdapter.showLoading('正在重试...'),
 *   onRetrySuccess: () => PlatformAdapter.hideLoading(),
 *   onRetryError: (error) => PlatformAdapter.hideLoading(),
 *   onReload: async () => { playerKey.value++ },
 *   retryAction: async (error) => {
 *     // Video模式强制刷新
 *     if (playerType === 'video') {
 *       await handleReload()
 *     } else {
 *       await player.play()
 *     }
 *   },
 *   validator: waitForPlayback,
 * })
 *
 * // 安排重试（带延迟）
 * handler.scheduleRetry(error)
 * ```
 */
export class PlayerRetryHandler {
  // ============================================
  // 公共属性（供外部访问）
  // ============================================

  /** 重试计数器（公开访问） */
  public readonly retryCount: Ref<number>
  /** 最大重试次数 */
  public readonly MAX_RETRY_COUNT = 3
  /** 重试状态（公开访问） */
  public readonly isRetrying: Ref<boolean>

  // ============================================
  // 私有属性
  // ============================================

  /** 配置 */
  private config: RetryConfig
  /** 回调 */
  private callbacks: RetryHandlerCallbacks
  /** 当前重试定时器 ID */
  private currentRetryTimer: ReturnType<typeof setTimeout> | null = null

  // ============================================
  // 构造函数
  // ============================================

  constructor(
    config?: Partial<RetryConfig>,
    callbacks?: RetryHandlerCallbacks,
  ) {
    this.retryCount = ref(0)
    this.isRetrying = ref(false)

    this.config = {
      maxRetries: config?.maxRetries ?? 3,
      retryInterval: config?.retryInterval ?? 2000,
      backoffMultiplier: config?.backoffMultiplier ?? 2,
    }

    this.callbacks = callbacks || {}
  }

  // ============================================
  // 统一重试逻辑（借鉴 livecore-lite）
  // ============================================

  /**
   * 安排常规重试（带延迟策略）
   *
   * @param error 错误对象
   *
   * @description
   * 重试策略（借鉴 livecore-lite）：
   * - 第 1 次重试：2 秒延迟
   * - 第 2 次重试：4 秒延迟
   * - 第 3 次重试：6 秒延迟
   * - 超时时间：15 秒
   * - 致命错误也继续尝试重试（记录警告）
   */
  scheduleRetry(error: any): void {
    // 避免重复调度
    if (this.isRetrying.value) {
      return
    }

    // 使用统一的致命错误判断工具
    if (isFatalError(error)) {
      const errorMsg = String(error?.errMsg || error?.message || '')
      // ⭐ 借鉴 livecore-lite：致命错误不再停止重试，改为记录警告并继续
      console.warn('[PlayerRetryHandler] 检测到致命错误，但继续尝试重试:', errorMsg)
    }

    // 增加重试计数
    this.retryCount.value += 1

    // ⭐ 开始重试
    this.isRetrying.value = true

    // ⭐ 调用开始回调（显示 loading）
    this.callbacks.onRetryStart?.()

    // ⭐ 计算延迟（2s, 4s, 6s - 借鉴 livecore-lite）
    const delay = this.retryCount.value * 2000

    // 设置定时器执行重试
    this.currentRetryTimer = this.setSafeTimer(async () => {
      try {
        // ⭐ 使用 retryAction（如果提供了）
        const retryFn = () =>
          this.callbacks.retryAction
            ? this.callbacks.retryAction(error)
            : this.callbacks.onReload
              ? this.callbacks.onReload()
              : Promise.resolve()

        // ⭐ 借鉴 livecore-lite：executeRefreshAndRetry
        await this.executeRefreshAndRetry(
          retryFn,
          REGULAR_RETRY_TIMEOUT,
          '重试',
          this.callbacks.validator,
        )

        // ⭐ 成功：重置状态
        this.isRetrying.value = false
        this.retryCount.value = 0
        this.callbacks.onRetrySuccess?.()
        this.callbacks.onRetryEnd?.()
      }
      catch (e: any) {
        console.error('[PlayerRetryHandler] 重试失败:', e)

        // ⭐ 失败：检查是否达到最大次数
        if (this.retryCount.value >= this.MAX_RETRY_COUNT) {
          this.isRetrying.value = false
          this.callbacks.onRetryError?.(e, true)
          this.callbacks.onRetryEnd?.()
        } else {
          // 未达最大次数，继续下一次重试
          this.isRetrying.value = false
          this.scheduleRetry(e) // ⭐ 递归调度下一次
        }
      }
    }, delay)
  }

  /**
   * 执行刷新和重试的通用逻辑（借鉴 livecore-lite）
   *
   * @param playFn 播放函数
   * @param timeout 超时时间
   * @param operationName 操作名称
   * @param validator 验证函数（可选）
   */
  async executeRefreshAndRetry<T>(
    playFn: () => Promise<T>,
    timeout: number,
    operationName: string,
    validator?: () => Promise<void>,
  ): Promise<void> {
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    // 创建超时 Promise
    const timeoutPromise = new Promise<void>((_, reject) => {
      timeoutId = globalTimerRegistry.setTimeout(
        TimerNamespace.PLAYER,
        () => reject(new Error(`${operationName}超时`)),
        timeout,
      )
    })

    try {
      // 1. 带超时的重试 - 播放阶段
      await Promise.race([
        playFn(),
        timeoutPromise,
      ])

      // 检查是否已被取消
      if (!this.isRetrying.value) {
        return
      }

      // 2. 验证阶段（如果提供了验证器）
      if (validator) {

        // 重新创建超时 Promise（验证阶段独立超时）
        if (timeoutId) {
          globalTimerRegistry.clearTimeout(timeoutId)
        }

        const validatorTimeoutPromise = new Promise<void>((_, reject) => {
          timeoutId = globalTimerRegistry.setTimeout(
            TimerNamespace.PLAYER,
            () => reject(new Error(`${operationName}验证超时`)),
            VALIDATOR_TIMEOUT,
          )
        })

        await Promise.race([
          validator(),
          validatorTimeoutPromise,
        ])

      }
    }
    finally {
      // 确保清理超时定时器
      if (timeoutId) {
        globalTimerRegistry.clearTimeout(timeoutId)
      }
    }
  }

  // ============================================
  // 定时器管理（借鉴 livecore-lite）
  // ============================================

  /**
   * 安全设置定时器（借鉴 livecore-lite）
   *
   * @param callback 回调函数
   * @param delay 延迟时间
   * @param description 描述信息
   * @returns 定时器 ID
   */
  setSafeTimer(callback: () => void, delay: number, description?: string): ReturnType<typeof setTimeout> {
    return globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      callback,
      delay,
      description || 'PlayerRetryHandler',
    )
  }

  /**
   * 安全清理定时器
   *
   * @param timerId 定时器 ID
   */
  clearSafeTimer(timerId: ReturnType<typeof setTimeout> | null): void {
    if (timerId) {
      globalTimerRegistry.clearTimeout(timerId)
    }
  }

  // ============================================
  // 降级判断（保留原有功能）
  // ============================================

  /**
   * 判断是否需要降级
   *
   * @param options 降级选项
   * @returns 是否需要降级
   *
   * @description
   * 只有在 live-player 出错时才降级到 video
   */
  shouldAttemptDowngrade(options: {
    playSrc: string
    error: { code: number, message: string }
    currentPlayerType: 'live-player' | 'video'
  }): {
    shouldDowngrade: boolean
    newPlayerType?: 'live-player' | 'video'
    reason?: string
  } {
    const { currentPlayerType, error } = options

    // 早期返回：不符合降级条件
    if (currentPlayerType !== 'live-player' || error.code === 0) {
      return { shouldDowngrade: false }
    }

    // 错误代码列表：需要降级
    const downgradeErrorCodes = [-2301, 2101, 2102]

    if (downgradeErrorCodes.includes(error.code)) {
      return {
        shouldDowngrade: true,
        newPlayerType: 'video',
        reason: `检测到错误 ${error.code}，建议降级到 video 播放器`,
      }
    }

    return { shouldDowngrade: false }
  }

  // ============================================
  // 状态管理
  // ============================================

  /**
   * 执行带重试的异步操作
   *
   * @description
   * 接收一个 async fn，立即执行。如果失败，
   * 按 retryInterval 延迟重试，最多 maxRetries 次。
   *
   * @param fn - 需要执行的异步操作
   * @returns Promise<void>
   * @throws 重试耗尽后抛出最后一次错误
   */
  async retry(fn: () => Promise<void>): Promise<void> {
    let lastError: any = null
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        this.isRetrying.value = attempt > 0
        this.retryCount.value = attempt
        await fn()
        this.isRetrying.value = false
        this.retryCount.value = 0
        return
      }
      catch (err) {
        lastError = err
        if (attempt < this.config.maxRetries) {
          const delay = this.config.retryInterval * Math.pow(this.config.backoffMultiplier, attempt)
          await new Promise<void>(resolve => {
            this.currentRetryTimer = globalTimerRegistry.setTimeout(
              TimerNamespace.PLAYER,
              () => { this.currentRetryTimer = null; resolve() },
              delay,
              'PlayerRetryHandler-RetryDelay',
            )
          })
        }
      }
    }
    this.isRetrying.value = false
    throw lastError
  }

  /**
   * 重置重试状态
   */
  reset(): void {
    this.isRetrying.value = false
    this.retryCount.value = 0
    this.clearSafeTimer(this.currentRetryTimer)
    this.currentRetryTimer = null
  }

  /**
   * 取消所有重试任务
   *
   * @description
   * 【修复】只清理自身持有的定时器，不清理整个 PLAYER namespace
   * 避免影响同页面/同进程中的其他播放器实例
   */
  cancelAll(): void {
    this.reset()
    // ✅ 不再清理整个 namespace，只清理自身持有的定时器（由 reset() 处理）
    // globalTimerRegistry.clearAll({ namespace: TimerNamespace.PLAYER })
  }

  /**
   * 获取重试次数
   */
  getRetryCount(): number {
    return this.retryCount.value
  }

  /**
   * 销毁处理器
   */
  destroy(): void {
    this.cancelAll()
  }
}

// ============================================
// 工厂函数
// ============================================

/**
 * 创建播放器重试处理器
 *
 * @param config 配置选项
 * @param callbacks 回调选项
 * @returns 重试处理器实例
 */
export function createPlayerRetryHandler(
  config?: Partial<RetryConfig>,
  callbacks?: RetryHandlerCallbacks,
): PlayerRetryHandler {
  return new PlayerRetryHandler(config, callbacks)
}