/**
 * @module modules/player/usePlayerRetry
 * @description 播放器错误辅助 Hook
 * @author JTLive Team
 * @date 2026-04-24
 * @version 5.1.0
 *
 * @description
 * v5.1.0 修复：恢复 PlayerRetryHandler 向后兼容导出。
 * - ErrorDebouncer：错误去抖（3秒内相同错误不重复显示）
 * - FatalErrorTracker：连续致命错误追踪
 * - PlayerRetryHandler：保留实例化，供 usePlayer 等模块使用
 *
 * 页面级重试/恢复/超时逻辑由 PlaybackController（v4.0.0）统一管理，
 * PlayerRetryHandler 仍用于播放器模块级重试（retryInitialize、降级等）。
 */

import { ref } from 'vue'
import type { PlayerError } from './types'
import { PlayerRetryHandler } from './services/retry-handler'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'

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
 * Hook 返回值
 *
 * @description
 * 保留 v4.x 兼容字段（retryHandler、isRetrying、cancelAll），
 * 同时新增 ErrorDebouncer 和 FatalErrorTracker。
 */
export interface UsePlayerRetryReturn {
  /** 错误去抖动器 */
  errorDebouncer: ErrorDebouncer
  /** 致命错误追踪器 */
  fatalErrorTracker: FatalErrorTracker
  /** 是否已停止播放器（致命错误） */
  isPlayerStopped: Ref<boolean>
  /** 重置所有状态 */
  resetAll: () => void

  // ---- 向后兼容字段（供 usePlayer / useLiveInit 等消费方解构） ----
  /** 重试处理器实例（播放器模块级重试） */
  retryHandler: PlayerRetryHandler
  /** 是否正在重试中 */
  isRetrying: Ref<boolean>
  /** 取消所有重试任务 */
  cancelAll: () => void
}

// ============================================
// 主 Hook 函数
// ============================================

/**
 * 播放器错误辅助 Hook（v5.1.0）
 *
 * @description
 * 保留 PlayerRetryHandler 实例供 usePlayer 等模块使用，
 * 同时提供 ErrorDebouncer 和 FatalErrorTracker 工具类。
 *
 * 页面级重试/恢复/超时逻辑由 PlaybackController（v4.0.0）统一管理。
 *
 * @returns 辅助工具集合 + 向后兼容的 retryHandler
 */
export function usePlayerRetry(): UsePlayerRetryReturn {
  const isPlayerStoppedRef = ref(false)
  const errorDebouncer = new ErrorDebouncer()
  const fatalErrorTracker = new FatalErrorTracker()
  const retryHandler = new PlayerRetryHandler()

  /**
   * 重置所有状态
   */
  const resetAll = (): void => {
    errorDebouncer.reset()
    fatalErrorTracker.reset()
    retryHandler.reset()
    isPlayerStoppedRef.value = false
  }

  /**
   * 取消所有重试任务
   */
  const cancelAll = (): void => {
    retryHandler.cancelAll()
  }

  return {
    errorDebouncer,
    fatalErrorTracker,
    isPlayerStopped: isPlayerStoppedRef,
    resetAll,
    // 向后兼容
    retryHandler,
    isRetrying: retryHandler.isRetrying,
    cancelAll,
  }
}
