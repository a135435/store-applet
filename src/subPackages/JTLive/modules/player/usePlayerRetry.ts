/**
 * @module modules/player/usePlayerRetry
 * @description 播放器错误辅助 Hook（借鉴 livecore-lite v4.0.0）
 * @author LiveCore Team
 * @date 2026-04-18
 * @version 4.0.0
 *
 * @description
 * 借鉴 livecore-lite 的重试机制设计：
 * - 支持 retryAction（自定义重试动作）
 * - 支持 validator（验证播放是否真正成功）
 * - 完整回调链：onRetryStart → onRetrySuccess/onRetryError → onRetryEnd
 * - ErrorDebouncer：错误去抖
 * - FatalErrorTracker：连续致命错误追踪
 *
 * @changes v4.0.0
 *   - ✅ 借鉴：livecore-lite 的 scheduleRetry 延迟策略
 *   - ✅ 借鉴：livecore-lite 的 retryAction 支持
 *   - ✅ 借鉴：livecore-lite 的 validator 支持
 *   - ✅ 保持：ErrorDebouncer、FatalErrorTracker、isPlayerStopped
 */

import type { Ref } from 'vue'
import type { PlayerError } from './types'
import type { PlayerRetryHandler, RetryHandlerCallbacks } from './services/retry-handler'
import { onMounted, onUnmounted, ref } from 'vue'
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'
import { createPlayerRetryHandler } from './services/retry-handler'

// ============================================
// 错误去抖动管理器
// ============================================

/**
 * 错误去抖动管理器
 *
 * @description
 * 防止相同的错误在短时间内重复显示 Toast
 */
export class ErrorDebouncer {
  private lastErrorTime = 0
  private lastErrorMessage = ''
  private readonly debounceTime = 3000 // 3 秒内相同错误不重复显示

  /**
   * 检查是否应该显示错误
   */
  shouldShowError(error: PlayerError): boolean {
    const now = Date.now()
    const errorMsg = error.errMsg || error.message || ''

    if (now - this.lastErrorTime < this.debounceTime) {
      if (errorMsg === this.lastErrorMessage) {
        return false
      }
    }

    this.lastErrorTime = now
    this.lastErrorMessage = `${errorMsg}`
    return true
  }

  /**
   * 重置去抖动器
   */
  reset(): void {
    this.lastErrorTime = 0
    this.lastErrorMessage = ''
  }
}

// ============================================
// 连续致命错误追踪器
// ============================================

/**
 * 连续致命错误跟踪器
 *
 * @description
 * 跟踪连续致命错误次数，当达到阈值时主动停止播放器
 */
export class FatalErrorTracker {
  private consecutiveFatalErrors = 0
  private lastFatalErrorTime = 0
  private readonly resetTimeout = 10000 // 10 秒内无致命错误则重置计数
  private readonly maxFatalErrors = 3
  private isStopped = false
  private resetTimerId: ReturnType<typeof setTimeout> | null = null

  /**
   * 记录致命错误
   * @returns 是否应该停止播放器（达到阈值）
   */
  recordFatalError(): boolean {
    if (this.isStopped) {
      return false
    }

    const now = Date.now()

    if (now - this.lastFatalErrorTime > this.resetTimeout) {
      this.consecutiveFatalErrors = 0
    }

    this.lastFatalErrorTime = now
    this.consecutiveFatalErrors++

    console.warn('[FatalErrorTracker] 记录致命错误:', {
      count: this.consecutiveFatalErrors,
      max: this.maxFatalErrors,
    })

    if (this.consecutiveFatalErrors >= this.maxFatalErrors) {
      console.error('[FatalErrorTracker] 达到最大致命错误次数，停止播放器')
      this.isStopped = true
      return true
    }

    this.scheduleReset()
    return false
  }

  /**
   * 重置计数器
   */
  reset(): void {
    this.consecutiveFatalErrors = 0
    this.lastFatalErrorTime = 0
    this.isStopped = false
    if (this.resetTimerId) {
      globalTimerRegistry.clearTimeout(this.resetTimerId)
      this.resetTimerId = null
    }
    console.debug('[FatalErrorTracker] 重置计数器')
  }

  /**
   * 获取当前计数
   */
  getCount(): number {
    return this.consecutiveFatalErrors
  }

  /**
   * 是否已停止
   */
  getIsStopped(): boolean {
    return this.isStopped
  }

  /**
   * 强制停止
   */
  forceStop(): void {
    this.isStopped = true
  }

  /**
   * 调度重置定时器
   */
  private scheduleReset(): void {
    if (this.resetTimerId) {
      globalTimerRegistry.clearTimeout(this.resetTimerId)
    }

    this.resetTimerId = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        this.reset()
        console.debug('[FatalErrorTracker] 自动重置计数器（超时）')
      },
      this.resetTimeout,
      'FatalErrorTracker-Reset',
    )
  }
}

// ============================================
// Hook 接口定义
// ============================================

/**
 * Hook 配置选项（借鉴 livecore-lite）
 */
export interface UsePlayerRetryOptions {
  /** 强制刷新播放器回调（销毁重建） */
  onReload?: () => Promise<void>
  /** 自定义重试动作（替代默认的 play()） */
  retryAction?: (error?: any) => Promise<void>
  /** 播放验证器（验证播放是否真正成功） */
  validator?: () => Promise<void>
  /** 重试开始回调 */
  onRetryStart?: () => void
  /** 重试成功回调 */
  onRetrySuccess?: () => void
  /** 重试失败回调 */
  onRetryError?: (error: any, isMax: boolean) => void
  /** 重试结束回调（成功或达到最大次数） */
  onRetryEnd?: () => void
}

/**
 * Hook 返回值
 */
export interface UsePlayerRetryReturn {
  /** 重试处理器实例 */
  retryHandler: PlayerRetryHandler
  /** 重试状态（供 UI 判断） */
  isRetrying: Ref<boolean>
  /** 重试计数器 */
  retryCount: Ref<number>
  /** 最大重试次数 */
  MAX_RETRY_COUNT: number
  /** 错误去抖动器 */
  errorDebouncer: ErrorDebouncer
  /** 致命错误追踪器 */
  fatalErrorTracker: FatalErrorTracker
  /** 是否已停止播放器（致命错误） */
  isPlayerStopped: Ref<boolean>
  /** 安排重试 */
  scheduleRetry: (error: any) => void
  /** 重置所有状态 */
  resetAll: () => void
  /** 取消所有重试 */
  cancelAll: () => void
}

// ============================================
// 主 Hook 函数
// ============================================

/**
 * 播放器错误辅助 Hook（借鉴 livecore-lite v4.0.0）
 *
 * @description
 * 借鉴 livecore-lite 的重试机制设计，支持完整的重试流程。
 *
 * @param options 配置选项
 * @returns 辅助工具集合
 *
 * @example
 * ```ts
 * const retryControl = usePlayerRetry({
 *   onReload: async () => { playerKey.value++ },
 *   retryAction: async (error) => {
 *     if (playerType === 'video' || isForceReloadError(error)) {
 *       await handleReload()
 *     } else {
 *       await player.play()
 *     }
 *   },
 *   validator: waitForPlayback,
 *   onRetrySuccess: () => {
 *     fatalErrorTracker.reset()
 *     schedulePlayStatusCheck()
 *   },
 *   onRetryError: (error, isMax) => {
 *     if (isMax) {
 *       showErrorMessage(error)
 *     }
 *   },
 * })
 *
 * // 安排重试
 * retryControl.scheduleRetry(error)
 * ```
 */
export function usePlayerRetry(options?: UsePlayerRetryOptions): UsePlayerRetryReturn {
  // ============================================
  // 状态和实例
  // ============================================

  // 播放器停止状态（致命错误）
  const isPlayerStoppedRef = ref(false)

  // 错误去抖动器实例
  const errorDebouncer = new ErrorDebouncer()

  // 致命错误追踪器实例
  const fatalErrorTracker = new FatalErrorTracker()

  // ============================================
  // 创建 RetryHandler（借鉴 livecore-lite）
  // ============================================

  /**
   * 重试回调：自动管理 loading 状态
   */
  const retryCallbacks: RetryHandlerCallbacks = {
    // ⭐ 重试开始：显示 loading
    onRetryStart: () => {
      console.debug('[usePlayerRetry] 显示 loading')
      PlatformAdapter.showLoading('正在重试...', true)

      // 触发外部回调
      if (options?.onRetryStart) {
        options.onRetryStart()
      }
    },

    // ⭐ 重试成功：隐藏 loading
    onRetrySuccess: () => {
      console.debug('[usePlayerRetry] 隐藏 loading（成功）')
      PlatformAdapter.hideLoading()

      // 重置致命错误计数器
      fatalErrorTracker.reset()
      isPlayerStoppedRef.value = false

      // 触发外部回调
      if (options?.onRetrySuccess) {
        options.onRetrySuccess()
      }
    },

    // ⭐ 重试失败：隐藏 loading
    onRetryError: (error, isMax) => {
      console.debug('[usePlayerRetry] 隐藏 loading（失败）')
      PlatformAdapter.hideLoading()

      // 如果达到最大次数，记录致命错误
      if (isMax) {
        const shouldStop = fatalErrorTracker.recordFatalError()
        if (shouldStop) {
          isPlayerStoppedRef.value = true
        }
      }

      // 触发外部回调
      if (options?.onRetryError) {
        options.onRetryError(error, isMax)
      }
    },

    // ⭐ 重试结束
    onRetryEnd: () => {
      console.debug('[usePlayerRetry] 重试结束')

      if (options?.onRetryEnd) {
        options.onRetryEnd()
      }
    },

    // ⭐ 强制刷新播放器
    onReload: options?.onReload,

    // ⭐ 自定义重试动作
    retryAction: options?.retryAction,

    // ⭐ 播放验证器
    validator: options?.validator,
  }

  const retryHandler = createPlayerRetryHandler({}, retryCallbacks)

  // ============================================
  // scheduleRetry（便捷方法）
  // ============================================

  /**
   * 安排重试（便捷方法）
   *
   * @param error 错误对象
   */
  const scheduleRetry = (error: any): void => {
    retryHandler.scheduleRetry(error)
  }

  // ============================================
  // 重置所有状态
  // ============================================

  /**
   * 重置所有状态
   */
  const resetAll = (): void => {
    errorDebouncer.reset()
    fatalErrorTracker.reset()
    isPlayerStoppedRef.value = false
    retryHandler.reset()
    console.debug('[usePlayerRetry] 所有状态已重置')
  }

  /**
   * 取消所有重试
   */
  const cancelAll = (): void => {
    retryHandler.cancelAll()
    PlatformAdapter.hideLoading() // 确保隐藏 loading
    console.debug('[usePlayerRetry] 所有重试已取消')
  }

  // ============================================
  // 生命周期管理
  // ============================================

  onMounted(() => {
    console.debug('[usePlayerRetry] Hook 已挂载（借鉴 livecore-lite v4.0.0）')
  })

  onUnmounted(() => {
    // 取消所有重试
    cancelAll()
    // 清理所有 PLAYER 命名空间的定时器
    globalTimerRegistry.clearAll({ namespace: TimerNamespace.PLAYER })
    console.debug('[usePlayerRetry] Hook 已卸载，清理完成')
  })

  // ============================================
  // 返回值
  // ============================================

  return {
    retryHandler,
    isRetrying: retryHandler.isRetrying,
    retryCount: retryHandler.retryCount,
    MAX_RETRY_COUNT: retryHandler.MAX_RETRY_COUNT,
    errorDebouncer,
    fatalErrorTracker,
    isPlayerStopped: isPlayerStoppedRef,
    scheduleRetry,
    resetAll,
    cancelAll,
  }
}