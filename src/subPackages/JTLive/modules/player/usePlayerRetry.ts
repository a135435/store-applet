/**
 * @module modules/player/usePlayerRetry
 * @description 播放器错误辅助 Hook（精简版）
 * @author LiveCore Team
 * @date 2026-04-17
 * @version 3.0.0
 *
 * @description
 * 精简版：只保留 UI 辅助机制，删除无效的重试逻辑。
 *
 * ## 保留功能
 * - ErrorDebouncer：错误去抖，防止重复 Toast
 * - FatalErrorTracker：连续致命错误追踪，达到阈值停止播放器
 * - 推流状态：isStreamStartRetryPeriod（供 ErrorHandler 策略判断）
 * - 播放器停止状态：isPlayerStopped（供 UI 层判断）
 *
 * ## 删除功能（依赖 BasePlayer 原生恢复）
 * - scheduleRetry()：无效的定时器重试
 * - scheduleQuickRetry()：无效的快速重试
 * - HealthChecker：无效的健康检查
 * - PlayerRetryHandler：无效的服务层重试
 *
 * @changes v3.0.0
 *   - ❌ 删除：HealthChecker 类（无效的健康检查）
 *   - ❌ 删除：scheduleRetry 函数（无效的定时器重试）
 *   - ❌ 删除：scheduleQuickRetry 函数（无效的快速重试）
 *   - ❌ 删除：推流重试期定时器逻辑（简化为状态）
 *   - ❌ 删除：PlayerRetryHandler 服务层调用
 *   - ❌ 删除：App Show 监听恢复逻辑
 *   - ✅ 保留：ErrorDebouncer 类（有效的 UI 去抖）
 *   - ✅ 保留：FatalErrorTracker 类（有效的致命错误追踪）
 *   - ✅ 保留：关键状态（isStreamStartRetryPeriod, isPlayerStopped）
 */

import type { Ref } from 'vue'
import type { PlayerError } from './types'
import { onMounted, onUnmounted, ref } from 'vue'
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
   *
   * @param error - 错误对象
   * @returns 是否应该显示错误
   */
  shouldShowError(error: PlayerError): boolean {
    const now = Date.now()
    const errorMsg = error.errMsg || error.message || ''

    // 检查是否在去抖时间内
    if (now - this.lastErrorTime < this.debounceTime) {
      if (errorMsg === this.lastErrorMessage) {
        return false // 相同错误，跳过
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
 * 用于处理底层播放器持续报错的情况（如 fragParsingError）
 */
export class FatalErrorTracker {
  private consecutiveFatalErrors = 0
  private lastFatalErrorTime = 0
  private readonly resetTimeout = 10000 // 10 秒内无致命错误则重置计数
  private readonly maxFatalErrors = 3 // 最大允许连续致命错误次数
  private isStopped = false
  private resetTimerId: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null

  /**
   * 记录致命错误
   * @returns 是否应该停止播放器（达到阈值）
   */
  recordFatalError(): boolean {
    if (this.isStopped) {
      return false // 已经停止，不再处理
    }

    const now = Date.now()

    // 检查是否超过重置时间窗口
    if (now - this.lastFatalErrorTime > this.resetTimeout) {
      this.consecutiveFatalErrors = 0
    }

    this.lastFatalErrorTime = now
    this.consecutiveFatalErrors++

    console.warn('[FatalErrorTracker] 记录致命错误:', {
      count: this.consecutiveFatalErrors,
      max: this.maxFatalErrors,
    })

    // 检查是否达到阈值
    if (this.consecutiveFatalErrors >= this.maxFatalErrors) {
      console.error('[FatalErrorTracker] 达到最大致命错误次数，停止播放器')
      this.isStopped = true
      return true // 应该停止播放器
    }

    // 设置重置定时器
    this.scheduleReset()
    return false
  }

  /**
   * 重置计数器（播放成功时调用）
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
   * 获取当前致命错误计数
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
 * Hook 配置选项（精简版）
 */
export interface UsePlayerRetryOptions {
  // ✅ 精简版：不再需要任何配置选项
  // 推流状态由 setIsStreamStartRetryPeriod 方法设置
  // 播放器恢复依赖 BasePlayer 原生机制
}

/**
 * Hook 返回值（精简版）
 */
export interface UsePlayerRetryReturn {
  /** 推流开始静默重试状态 */
  isStreamStartRetryPeriod: Ref<boolean>
  /** 设置推流开始重试期状态 */
  setIsStreamStartRetryPeriod: (value: boolean) => void
  /** 错误去抖动器 */
  errorDebouncer: ErrorDebouncer
  /** 致命错误追踪器 */
  fatalErrorTracker: FatalErrorTracker
  /** 是否已停止播放器（致命错误） */
  isPlayerStopped: Ref<boolean>
  /** 重置所有状态 */
  resetAll: () => void
}

// ============================================
// 推流重试期常量
// ============================================

/** 推流开始重试期时长（30秒） */
const STREAM_START_RETRY_PERIOD_DURATION = 30000

// ============================================
// 主 Hook 函数
// ============================================

/**
 * 播放器错误辅助 Hook（精简版）
 *
 * @description
 * 只保留 UI 辅助机制，删除无效的重试逻辑。
 * 播放器恢复依赖 BasePlayer 的 HLS/FLV 原生机制。
 *
 * @returns 辅助工具集合
 */
export function usePlayerRetry(): UsePlayerRetryReturn {
  // ============================================
  // 状态和实例
  // ============================================

  // 推流开始重试期状态
  const isStreamStartRetryPeriodRef = ref(false)
  // 推流开始重试期定时器 ID
  let streamStartRetryTimer: ReturnType<typeof setTimeout> | null = null

  // 播放器停止状态（致命错误）
  const isPlayerStoppedRef = ref(false)

  // 错误去抖动器实例
  const errorDebouncer = new ErrorDebouncer()

  // 致命错误追踪器实例
  const fatalErrorTracker = new FatalErrorTracker()

  // ============================================
  // 推流开始重试期管理（简化版）
  // ============================================

  /**
   * 启动推流开始重试期
   *
   * @description
   * 30秒静默窗口，此期间内：
   * - ErrorHandler 会屏蔽 404、网络错误
   * - 不触发用户提示
   */
  const setIsStreamStartRetryPeriod = (value: boolean): void => {
    if (value) {
      // 启动重试期
      if (isStreamStartRetryPeriodRef.value) {
        console.debug('[usePlayerRetry] 推流重试期已激活，跳过重复启动')
        return
      }
      isStreamStartRetryPeriodRef.value = true
      console.log('[usePlayerRetry] 推流开始重试期已启动（30秒窗口）')

      // 30秒后自动关闭
      streamStartRetryTimer = globalTimerRegistry.setTimeout(
        TimerNamespace.PLAYER,
        () => {
          streamStartRetryTimer = null
          if (isStreamStartRetryPeriodRef.value) {
            console.log('[usePlayerRetry] 推流开始重试期超时，自动关闭')
            isStreamStartRetryPeriodRef.value = false
          }
        },
        STREAM_START_RETRY_PERIOD_DURATION,
        'StreamStartRetryPeriodExpiry',
      )
    } else {
      // 关闭重试期
      if (!isStreamStartRetryPeriodRef.value) return
      isStreamStartRetryPeriodRef.value = false
      if (streamStartRetryTimer !== null) {
        globalTimerRegistry.clearTimeout(streamStartRetryTimer)
        streamStartRetryTimer = null
      }
      console.log('[usePlayerRetry] 推流开始重试期已停止')
    }
  }

  // ============================================
  // 重置所有状态
  // ============================================

  /**
   * 重置所有状态
   *
   * @description
   * 播放成功或用户手动刷新时调用
   */
  const resetAll = (): void => {
    errorDebouncer.reset()
    fatalErrorTracker.reset()
    isPlayerStoppedRef.value = false
    console.debug('[usePlayerRetry] 所有状态已重置')
  }

  // ============================================
  // 生命周期管理
  // ============================================

  onMounted(() => {
    console.debug('[usePlayerRetry] Hook 已挂载（精简版）')
  })

  onUnmounted(() => {
    // 清理推流重试期定时器
    if (streamStartRetryTimer !== null) {
      globalTimerRegistry.clearTimeout(streamStartRetryTimer)
      streamStartRetryTimer = null
    }
    // 清理所有 PLAYER 命名空间的定时器
    globalTimerRegistry.clearAll({ namespace: TimerNamespace.PLAYER })
    // 重置状态
    resetAll()
    console.debug('[usePlayerRetry] Hook 已卸载，清理完成')
  })

  // ============================================
  // 返回值
  // ============================================

  return {
    isStreamStartRetryPeriod: isStreamStartRetryPeriodRef,
    setIsStreamStartRetryPeriod,
    errorDebouncer,
    fatalErrorTracker,
    isPlayerStopped: isPlayerStoppedRef,
    resetAll,
  }
}