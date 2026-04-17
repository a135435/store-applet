/**
 * @module modules/player/usePlayerRetry
 * @description 播放器重试逻辑 Hook（完整版）
 * @author LiveCore Team
 * @date 2026-04-13
 * @version 2.0.0
 *
 * @description
 * 封装 PlayerRetryHandler 服务，提供 Hook 风格的 API
 * 包含错误去抖动、致命错误追踪、健康检查机制
 *
 * @changes v2.0.0
 *   - ✅ 新增：ErrorDebouncer 类（3秒去抖）
 *   - ✅ 新增：FatalErrorTracker 类（连续致命错误追踪）
 *   - ✅ 新增：健康检查机制（5秒检查，连续3次不健康触发恢复）
 *   - ✅ 新增：App Show 监听恢复
 *   - ✅ 重构：使用 globalTimerRegistry 统一定时器管理
 *   - ✅ 优化：消除 ~250 行重复代码
 *   - ✅ 统一：使用服务层的重试逻辑
 */

import type { Ref } from 'vue'
import type { PlayerError } from './types'
import { onMounted, onUnmounted, ref } from 'vue'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter'
import { PlayerRetryHandler } from '@/subPackages/JTLive/modules/player/services/retry-handler'
import { isFatalError, isForceReloadError } from '@/subPackages/JTLive/modules/player/fatal-error'

// ============================================
// 错误去抖动管理器
// ============================================

/**
 * 错误去抖动管理器
 *
 * @description
 * 防止相同的错误在短时间内重复显示 Toast
 */
class ErrorDebouncer {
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
class FatalErrorTracker {
  private consecutiveFatalErrors = 0
  private lastFatalErrorTime = 0
  private readonly resetTimeout = 10000 // 10 秒内无致命错误则重置计数
  private readonly maxFatalErrors = 3 // 最大允许连续致命错误次数
  private isStopped = false
  private resetTimerId: ReturnType<typeof setTimeout> | null = null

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
      clearTimeout(this.resetTimerId)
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
      clearTimeout(this.resetTimerId)
    }

    this.resetTimerId = setTimeout(() => {
      this.reset()
      console.debug('[FatalErrorTracker] 自动重置计数器（超时）')
    }, this.resetTimeout)
  }
}

// ============================================
// 健康检查机制
// ============================================

/** 健康检查间隔（5秒） */
const HEALTH_CHECK_INTERVAL = 5000
/** 最大连续不健康次数（超过则触发恢复） */
const MAX_CONSECUTIVE_UNHEALTHY = 3

/**
 * 健康检查管理器
 *
 * @description
 * 定期检查播放器状态，自动恢复僵死状态
 */
class HealthChecker {
  private consecutiveUnhealthyCount = 0
  private healthCheckTimerId: ReturnType<typeof globalTimerRegistry.setInterval> | null = null
  private isRecovering = false

  /**
   * 启动健康检查
   *
   * @param checkFn - 检查函数（返回是否健康）
   * @param onUnhealthy - 不健康回调
   */
  start(
    checkFn: () => boolean,
    onUnhealthy: () => Promise<void>,
  ): void {
    this.stop()

    this.healthCheckTimerId = globalTimerRegistry.setInterval(
      TimerNamespace.PLAYER,
      () => {
        this.performCheck(checkFn, onUnhealthy)
      },
      HEALTH_CHECK_INTERVAL,
      'PlayerHealthCheck',
    )

    console.debug('[HealthChecker] 健康检查已启动')
  }

  /**
   * 停止健康检查
   */
  stop(): void {
    if (this.healthCheckTimerId) {
      globalTimerRegistry.clearInterval(this.healthCheckTimerId)
      this.healthCheckTimerId = null
    }
    this.consecutiveUnhealthyCount = 0
    this.isRecovering = false
  }

  /**
   * 执行单次健康检查
   */
  private async performCheck(
    checkFn: () => boolean,
    onUnhealthy: () => Promise<void>,
  ): Promise<void> {
    if (this.isRecovering) {
      return // 已有恢复任务进行中
    }

    const isHealthy = checkFn()

    if (!isHealthy) {
      this.consecutiveUnhealthyCount++
      console.warn(
        `[HealthChecker] 播放器不健康 (${this.consecutiveUnhealthyCount}/${MAX_CONSECUTIVE_UNHEALTHY})`,
      )

      if (this.consecutiveUnhealthyCount >= MAX_CONSECUTIVE_UNHEALTHY) {
        console.warn('[HealthChecker] 连续不健康次数达到阈值，触发恢复')
        this.consecutiveUnhealthyCount = 0
        this.isRecovering = true

        try {
          await onUnhealthy()
        }
        catch (e) {
          console.error('[HealthChecker] 恢复失败:', e)
        }
        finally {
          this.isRecovering = false
        }
      }
    }
    else {
      // 播放正常，重置计数器
      if (this.consecutiveUnhealthyCount > 0) {
        console.debug('[HealthChecker] 播放恢复正常，重置计数器')
        this.consecutiveUnhealthyCount = 0
      }
    }
  }

  /**
   * 重置计数
   */
  resetCount(): void {
    this.consecutiveUnhealthyCount = 0
  }
}

// ============================================
// Hook 接口定义
// ============================================

/**
 * Hook 配置选项
 */
export interface UsePlayerRetryOptions {
  /**
   * 强制刷新回调
   * @description 当需要强制刷新播放器组件时调用（例如通过 key 变化）
   */
  onReload?: () => Promise<void>

  /**
   * 重试失败回调
   * @description 当单次重试尝试失败时调用
   */
  onRetryError?: (error: PlayerError, isMax: boolean) => void

  /**
   * 重试开始回调
   */
  onRetryStart?: () => void

  /**
   * 重试结束回调（成功或达到最大重试次数）
   */
  onRetryEnd?: () => void

  /**
   * 重试成功回调
   */
  onRetrySuccess?: () => void

  /**
   * 停止播放器回调（致命错误达到阈值）
   */
  onStopPlayer?: (message?: string) => void

  /**
   * 健康检查恢复完全失败回调
   * @description 当 play() 和 onReload() 都失败后触发，
   * 可用于进入直播结束状态或切换到回放
   */
  onRecoveryFailed?: () => void

  /**
   * 播放验证器
   * @description 用于验证播放是否真正成功（如检查 timeupdate）
   * @returns Promise<void>
   */
  validator?: () => Promise<void>

  /**
   * 自定义重试动作
   * @description 如果提供，将替代默认的 player.retry()
   * @returns Promise<void>
   */
  retryAction?: (error?: PlayerError) => Promise<void>

  /**
   * 检查播放器是否正在播放
   * @description 用于健康检查
   */
  isPlayingCheck?: () => boolean

  /**
   * 检查是否正在推流
   * @description 用于健康检查跳过条件
   */
  isLiving?: Ref<boolean>

  /**
   * 检查是否有播放地址
   * @description 用于健康检查跳过条件
   */
  hasPlaybackUrl?: Ref<boolean>
}

/**
 * Hook 返回值
 */
export interface UsePlayerRetryReturn {
  /** 错误重试计数器 */
  retryCount: Ref<number>
  /** 最大重试次数 */
  MAX_RETRY_COUNT: number
  /** 推流开始静默重试状态 */
  isStreamStartRetryPeriod: Ref<boolean>
  /** 安排常规重试 */
  scheduleRetry: (error: PlayerError) => void
  /** 安排快速重试 */
  scheduleQuickRetry: () => void
  /** 取消重试 */
  cancelRetry: () => void
  /** 重置重试状态 */
  resetRetry: () => void
  /** 启动推流开始重试期 */
  startStreamStartRetryPeriod: () => void
  /** 停止推流开始重试期 */
  stopStreamStartRetryPeriod: () => void
  /** 错误去抖动器 */
  errorDebouncer: ErrorDebouncer
  /** 致命错误追踪器 */
  fatalErrorTracker: FatalErrorTracker
  /** 健康检查器 */
  healthChecker: HealthChecker
  /** 是否已停止播放器（致命错误） */
  isPlayerStopped: Ref<boolean>
}

// ============================================
// 主 Hook 函数
// ============================================

/**
 * 播放器重试逻辑 Hook
 *
 * @description
 * 封装 PlayerRetryHandler 服务，提供 Hook 风格的 API
 * 自动管理生命周期，组件卸载时清理所有定时器
 *
 * @param player - usePlayer Hook 返回值
 * @param options - 配置选项
 * @returns 重试控制对象
 */
export function usePlayerRetry(
  player: { retry: () => Promise<void>, play: () => Promise<void> },
  options?: UsePlayerRetryOptions,
): UsePlayerRetryReturn {
  // ============================================
  // 内部状态和实例
  // ============================================

  // 创建重试处理器实例
  const handler = new PlayerRetryHandler({
    maxRetries: 3,
    retryInterval: 1000,
    backoffMultiplier: 2,
  })

  // 内部状态
  const retryCountRef = ref(0)
  const isStreamStartRetryPeriodRef = ref(false)
  const isPlayerStoppedRef = ref(false)

  // 错误去抖动器实例
  const errorDebouncer = new ErrorDebouncer()

  // 致命错误追踪器实例
  const fatalErrorTracker = new FatalErrorTracker()

  // 健康检查器实例
  const healthChecker = new HealthChecker()

  // App Show 监听器引用
  let appShowHandler: (() => void) | null = null

  // ============================================
// 辅助函数
// ============================================

  /**
   * 处理重试失败
   *
   * @description
   * 统一处理重试失败后的错误回调、加载隐藏和结束回调
   *
   * @param error - 错误对象
   * @param isMax - 是否达到最大重试次数
   */
  function handleRetryFailure(error: PlayerError, isMax: boolean): void {
    options?.onRetryError?.(error, isMax)
    if (isMax) {
      PlatformAdapter.hideLoading()
      options?.onRetryEnd?.()
    }
  }

  /**
   * 检查是否应该跳过恢复操作
   *
   * @description
   * 统一检查恢复操作的跳过条件，避免重复的判断逻辑
   *
   * @returns 是否应该跳过恢复
   */
  function shouldSkipRecovery(): boolean {
    return (
      fatalErrorTracker.getIsStopped()
      || options?.isLiving?.value === false
      || !options?.hasPlaybackUrl?.value
    )
  }

  // ============================================
  // 重试逻辑
  // ============================================

  /**
   * 安排常规重试
   *
   * @param error - 错误对象
   *
   * @description
   * 重试策略（MAX_RETRY_COUNT = 3）：
   * - 第 1 次重试：2 秒
   * - 第 2 次重试：4 秒
   * - 第 3 次重试：6 秒
   * - 超时时间：15 秒
   * - 致命错误会记录警告并继续尝试重试
   */
  const scheduleRetry = (error: PlayerError): void => {
    // 检查播放器是否已停止
    if (fatalErrorTracker.getIsStopped()) {
      console.debug('[usePlayerRetry] 播放器已停止，跳过重试')
      return
    }

    // 使用统一的致命错误判断工具
    if (isFatalError(error)) {
      const errorMsg = String(error?.errMsg || error?.message || '')
      // 致命错误记录到追踪器
      const shouldStop = fatalErrorTracker.recordFatalError()
      if (shouldStop) {
        console.error('[usePlayerRetry] 致命错误达到阈值，停止播放器')
        isPlayerStoppedRef.value = true
        options?.onStopPlayer?.(errorMsg)
        return
      }
      // 未达到阈值，继续尝试重试
      console.warn('[usePlayerRetry] 检测到致命错误，但继续尝试重试:', errorMsg)
    }

    // 增加重试计数
    retryCountRef.value += 1
    console.debug(`[usePlayerRetry] 安排重试 (${retryCountRef.value}/3)...`)

    // 计算延迟（2s, 4s, 6s）
    const delay = retryCountRef.value * 2000

    // 设置定时器执行重试
    globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      async () => {
        try {
          // 判断是否需要强制刷新组件
          const isForceReload = error && isForceReloadError(error)
          const isQuickRetry = error === undefined

          if (isForceReload || isQuickRetry) {
            console.debug('[usePlayerRetry] 触发强制刷新:', {
              reason: isForceReload
                ? error.errMsg || error.message || 'force-reload'
                : 'quick-retry',
            })
            await options?.onReload?.()
          }

          // 执行重试
          const retryFn = () => (options?.retryAction ? options.retryAction(error) : player.retry())
          const result = await handler.retry(retryFn)

          if (result.success) {
            console.debug('[usePlayerRetry] 重试成功，播放器已重新加载')
            PlatformAdapter.hideLoading()

            // 重置致命错误追踪器
            fatalErrorTracker.reset()

            // 触发重试成功回调
            options?.onRetrySuccess?.()

            // 触发重试结束回调
            options?.onRetryEnd?.()
          }
          else {
            console.error('[usePlayerRetry] 重试失败:', result.lastError)
            handleRetryFailure(result.lastError as unknown as PlayerError, result.attempts >= 3)
          }
        }
        catch (e) {
          console.error('[usePlayerRetry] 重试失败:', e)
          handleRetryFailure(e as unknown as PlayerError, retryCountRef.value >= 3)
        }
      },
      delay,
      'PlayerRetry',
    )
  }

  /**
   * 安排快速重试
   *
   * @description
   * 快速重试策略（推流开始重试期内）：
   * - 延迟：2 秒
   * - 致命错误在重试期内被忽略（推流可能还没准备好）
   * - 成功后触发 fallback 验证（2 秒后再次检查）
   * - 只要在重试期内就递归调度自身，持续重试
   */
  const scheduleQuickRetry = (): void => {
    if (!isStreamStartRetryPeriodRef.value) return

    console.debug('[usePlayerRetry] 安排快速重试（推流开始重试期内）')

    globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      async () => {
        // 执行前再次检查重试期状态
        if (!isStreamStartRetryPeriodRef.value) return

        try {
          const retryFn = () => (options?.retryAction ? options.retryAction() : player.retry())
          await handler.retry(retryFn)

          console.debug('[usePlayerRetry] 快速重试成功')
          // 成功后不再递归，推流重试期会在首次播放成功时被上层关闭
        }
        catch (e) {
          // 推流开始重试期内，致命错误也忽略，继续重试
          console.warn('[usePlayerRetry] 快速重试失败（推流重试期内忽略）:', e)

          // 只要在重试期内，继续递归调度下一次快速重试
          if (isStreamStartRetryPeriodRef.value) {
            scheduleQuickRetry()
          }
        }
      },
      2000,
      'PlayerQuickRetry',
    )
  }

  /**
   * 取消重试
   */
  const cancelRetry = (): void => {
    handler.reset()
    globalTimerRegistry.clearAll({ namespace: TimerNamespace.PLAYER })
  }

  /**
   * 重置重试状态
   */
  const resetRetry = (): void => {
    handler.reset()
    retryCountRef.value = 0
    errorDebouncer.reset()
    fatalErrorTracker.reset()
    healthChecker.resetCount()
    isPlayerStoppedRef.value = false
  }

  /**
   * 启动推流开始重试期
   *
   * @description
   * 设置 30 秒静默重试窗口，此期间内：
   * - 快速重试以 2 秒间隔递归执行
   * - 致命错误被忽略（推流可能还没准备好）
   * - 所有错误不弹给用户
   * - 30 秒后自动关闭
   */
  /** 推流重试期到期定时器 ID */
  let streamStartRetryExpiryTimer: ReturnType<typeof setTimeout> | null = null

  const startStreamStartRetryPeriod = (): void => {
    if (isStreamStartRetryPeriodRef.value) {
      console.debug('[usePlayerRetry] 推流重试期已激活，跳过重复启动')
      return
    }
    isStreamStartRetryPeriodRef.value = true
    console.log('[usePlayerRetry] 推流开始重试期已启动（30秒窗口）')

    // 30 秒后自动关闭推流重试期
    streamStartRetryExpiryTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        streamStartRetryExpiryTimer = null
        if (isStreamStartRetryPeriodRef.value) {
          console.log('[usePlayerRetry] 推流开始重试期超时，自动关闭')
          isStreamStartRetryPeriodRef.value = false
        }
      },
      30000,
      'StreamStartRetryPeriodExpiry',
    )
  }

  /**
   * 停止推流开始重试期
   */
  const stopStreamStartRetryPeriod = (): void => {
    if (!isStreamStartRetryPeriodRef.value) return
    isStreamStartRetryPeriodRef.value = false
    if (streamStartRetryExpiryTimer !== null) {
      globalTimerRegistry.clearTimeout(streamStartRetryExpiryTimer)
      streamStartRetryExpiryTimer = null
    }
    console.log('[usePlayerRetry] 推流开始重试期已停止')
  }

  // ============================================
  // 健康检查
  // ============================================

  /**
   * 启动健康检查
   */
  const startHealthCheck = (): void => {
    if (!options?.isPlayingCheck) return

    healthChecker.start(
      // 检查函数：返回是否健康（正在播放）
      () => {
        // 跳过条件检查
        if (shouldSkipRecovery()) return true
        if (retryCountRef.value > 0) return true // 正在重试中
        if (isStreamStartRetryPeriodRef.value) return true // 推流开始重试期

        // 核心检查：是否正在播放
        return options.isPlayingCheck()
      },
      // 不健康回调：尝试恢复
      async () => {
        console.debug('[HealthChecker] 尝试恢复播放...')
        try {
          await player.play()
          console.debug('[HealthChecker] 恢复播放成功')
        }
        catch (e) {
          console.error('[HealthChecker] 恢复播放失败:', e)
          // 触发强制刷新
          try {
            await options?.onReload?.()
          }
          catch (reloadError) {
            console.error('[HealthChecker] 强制刷新失败:', reloadError)
          }
          // 两种恢复手段都失败，通知上层处理（如进入课程结束状态）
          options?.onRecoveryFailed?.()
        }
      },
    )
  }

  /**
   * 停止健康检查
   */
  const stopHealthCheck = (): void => {
    healthChecker.stop()
  }

  // ============================================
  // App Show 监听恢复
  // ============================================

  /**
   * 设置 App Show 监听
   */
  const setupAppShowListener = (): void => {
    appShowHandler = () => {
      // 延迟 1 秒检查，等待页面动画和状态恢复
      globalTimerRegistry.setTimeout(
        TimerNamespace.PLAYER,
        async () => {
          if (shouldSkipRecovery()) return

          // 正在推流但未播放 → 尝试恢复
          if (options?.isPlayingCheck && !options.isPlayingCheck()) {
            console.debug('[usePlayerRetry] App Show: 检测到播放器未播放，尝试恢复')
            try {
              await player.play()
            }
            catch (err) {
              console.warn('[usePlayerRetry] App Show: 恢复播放失败:', err)
            }
          }
        },
        1000,
        'AppShowRecovery',
      )
    }

    // 注册 App Show 监听
    uni.onAppShow(appShowHandler)
  }

  /**
   * 移除 App Show 监听
   */
  const removeAppShowListener = (): void => {
    if (appShowHandler) {
      uni.offAppShow(appShowHandler)
      appShowHandler = null
    }
  }

  // ============================================
  // 生命周期管理
  // ============================================

  onMounted(() => {
    setupAppShowListener()
    // 启动健康检查：定期检测播放器状态，自动恢复僵死/断流场景
    startHealthCheck()
  })

  onUnmounted(() => {
    handler.reset()
    globalTimerRegistry.clearAll({ namespace: TimerNamespace.PLAYER })
    removeAppShowListener()
    healthChecker.stop()
  })

  // ============================================
  // 返回值
  // ============================================

  return {
    retryCount: retryCountRef,
    MAX_RETRY_COUNT: 3,
    isStreamStartRetryPeriod: isStreamStartRetryPeriodRef,
    scheduleRetry,
    scheduleQuickRetry,
    cancelRetry,
    resetRetry,
    startStreamStartRetryPeriod,
    stopStreamStartRetryPeriod,
    errorDebouncer,
    fatalErrorTracker,
    healthChecker,
    isPlayerStopped: isPlayerStoppedRef,
  }
}