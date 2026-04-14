/**
 * @module modules/player/usePlayerErrorHandler
 * @description 播放器错误处理器 Hook
 * @author LiveCore Team
 * @date 2026-04-13
 * @version 2.0.0
 *
 * @description
 * 统一管理播放器错误处理逻辑，包括：
 *
 * ## 核心功能
 *
 * 1. **错误分类** (Error Classification)
 *    - 正常错误（IGNORE）：播放器自动恢复，如 bufferStalledError
 *    - 屏蔽错误（SHIELD）：推流切换期间的预期错误
 *    - 可重试错误（RETRY）：网络波动、临时故障
 *    - 致命错误（FATAL）：解码失败、格式不支持
 *
 * 2. **错误屏蔽** (Error Shielding)
 *    - 推流开始期间（30秒）：屏蔽 404、网络错误
 *    - 推流结束期间（3分钟）：屏蔽所有播放错误
 *    - 推流就绪等待期（6秒）：屏蔽所有错误且不重试
 *    - 正常播放期间：不屏蔽任何错误
 *
 * 3. **重试策略** (Retry Strategy)
 *    - 最多重试 3 次
 *    - 指数退避：2s → 4s → 6s
 *    - 达到最大重试次数后显示用户提示
 *
 * 4. **用户提示** (User Feedback)
 *    - 根据错误码生成友好的错误消息
 *    - 使用 Toast 显示提示
 */

import type { ComputedRef, Ref } from 'vue'
import type { PlayerError } from './types'
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter'
import {
  isFatalErrorWithContext,
  isBufferSeekOverHoleError,
  isFragLoadTimeOutError,
  isLevelLoadError,
  isPipelineError,
  isForceReloadError,
} from '@/subPackages/JTLive/modules/player/fatal-error'

// 重新导出供外部使用
export {
  isBufferSeekOverHoleError,
  isFragLoadTimeOutError,
  isLevelLoadError,
  isPipelineError,
  isForceReloadError,
}

// ============================================
// 错误处理策略
// ============================================

/**
 * 错误处理策略枚举
 *
 * @description
 * 定义播放器错误的所有处理策略
 */
export enum ErrorHandlingStrategy {
  /** 忽略：正常错误，播放器会自动恢复 */
  IGNORE = 'ignore',
  /** 屏蔽：推流切换期间，不传播错误 */
  SHIELD = 'shield',
  /** 重试：可重试错误，触发重试机制 */
  RETRY = 'retry',
  /** 致命：不可恢复，显示用户提示 */
  FATAL = 'fatal',
}

/**
 * 错误处理结果
 *
 * @description
 * 错误处理后的返回结果，包含处理策略和后续操作建议
 */
export interface ErrorHandlingResult {
  /** 使用的处理策略 */
  strategy: ErrorHandlingStrategy
  /** 是否应该屏蔽错误（不向上传播） */
  shouldSuppress: boolean
  /** 用户提示消息（仅致命错误） */
  userMessage?: string
  /** 是否应该触发重试 */
  shouldRetry?: boolean
}

/**
 * Hook 选项
 *
 * @description
 * 初始化错误处理器所需的配置选项
 */
export interface UsePlayerErrorHandlerOptions {
  /** 推流开始重试期（30秒静默重试） */
  isStreamStartRetryPeriod: ComputedRef<boolean> | Ref<boolean>
  /** 推流结束确认期（3分钟确认期） */
  isInConfirmPeriod: ComputedRef<boolean> | Ref<boolean>
  /** 推流就绪等待期（6秒等待期） */
  isStreamReadyWaitPeriod?: ComputedRef<boolean> | Ref<boolean>
  /** 当前重试次数 */
  retryCount: Ref<number>
  /** 最大重试次数 */
  MAX_RETRY_COUNT: number
  /** 显示错误回调（致命错误或达到最大重试次数） */
  onShowError?: (error: PlayerError, message: string, isMaxRetries: boolean) => void
  /** 触发重试回调（可重试错误） */
  onShouldRetry?: (error: PlayerError) => void
}

/**
 * 播放器错误处理 Hook
 *
 * @description
 * 统一管理播放器错误处理逻辑，包括：
 *
 * ## 核心功能
 *
 * 1. **错误分类** (Error Classification)
 *    - 正常错误（IGNORE）：播放器自动恢复，如 bufferStalledError
 *    - 屏蔽错误（SHIELD）：推流切换期间的预期错误
 *    - 可重试错误（RETRY）：网络波动、临时故障
 *    - 致命错误（FATAL）：解码失败、格式不支持
 *
 * 2. **错误屏蔽** (Error Shielding)
 *    - 推流开始期间（30秒）：屏蔽 404、网络错误
 *    - 推流结束期间（3分钟）：屏蔽所有播放错误
 *    - 正常播放期间：不屏蔽任何错误
 *
 * 3. **重试策略** (Retry Strategy)
 *    - 最多重试 3 次
 *    - 指数退避：2s → 4s → 6s
 *    - 达到最大重试次数后显示用户提示
 *
 * 4. **用户提示** (User Feedback)
 *    - 根据错误码生成友好的错误消息
 *    - 使用 Toast 显示提示
 *
 * @param options - 配置选项
 * @returns 错误处理工具集合
 */
export function usePlayerErrorHandler(options: UsePlayerErrorHandlerOptions) {
  // ============================================
  // 1. 错误分类器
  // ============================================

  /**
   * 判断是否为正常错误（不需要处理）
   *
   * @description
   * 某些错误是播放器正常工作的一部分，会自动恢复：
   * - bufferStalledError：缓冲区停滞，播放器会自动恢复
   *
   * @param error - 错误对象
   * @returns 是否为正常错误
   */
  function isNormalError(error: PlayerError): boolean {
    const msg = String(error.errMsg || error.message || '').toLowerCase()
    // bufferStalledError: 播放器会自动恢复，无需业务层干预
    return msg.includes('bufferstallederror')
  }

  /**
   * 判断是否为致命错误
   *
   * @description
   * 使用统一的致命错误判断工具（带上下文）
   * 在推流开始重试期，404 和临时网络错误不应被视为致命错误
   *
   * @param error - 错误对象
   * @returns 是否为致命错误
   */
  function isFatalErrorLocal(error: PlayerError): boolean {
    return isFatalErrorWithContext(error, {
      isStreamStartRetryPeriod: options.isStreamStartRetryPeriod.value,
    })
  }

  /**
   * 隐藏加载提示
   *
   * @description
   * 在致命错误或达到最大重试次数时，隐藏全屏加载提示
   */
  function safeHideLoading(): void {
    try {
      PlatformAdapter.hideLoading()
    }
    catch (e) {
      console.warn('[PlayerErrorHandler] hideLoading 失败:', e)
    }
  }

  /**
   * 错误分类主函数
   *
   * @description
   * 根据错误类型和当前播放状态，确定错误的处理策略
   *
   * 优先级顺序：
   * 1. 正常错误忽略（最高优先级，如 bufferStalledError）
   * 2. 推流就绪等待期屏蔽（屏蔽所有错误且不重试）
   * 3. 推流状态屏蔽（仅屏蔽临时性错误）
   * 4. 致命错误处理（即使在不同时期，致命错误也应立即处理）
   * 5. 其他错误重试
   *
   * @param error - 错误对象
   * @returns 错误处理策略
   */
  function classifyError(error: PlayerError): ErrorHandlingStrategy {
    // 1. 检查正常错误（自动恢复，最高优先级）
    if (isNormalError(error)) {
      console.debug('[PlayerErrorHandler] 忽略正常错误:', error.errMsg || error.message)
      return ErrorHandlingStrategy.IGNORE
    }

    // 2. 检查推流就绪等待期（屏蔽所有错误且不重试）
    if (options.isStreamReadyWaitPeriod?.value) {
      console.debug('[PlayerErrorHandler] 推流就绪等待期，屏蔽所有错误且不重试')
      return ErrorHandlingStrategy.IGNORE
    }

    // 3. 检查推流状态（屏蔽所有错误，包括致命错误）
    if (options.isStreamStartRetryPeriod.value) {
      console.debug('[PlayerErrorHandler] 推流开始重试期，屏蔽所有错误')
      return ErrorHandlingStrategy.SHIELD
    }

    if (options.isInConfirmPeriod.value) {
      console.debug('[PlayerErrorHandler] 推流结束确认期，屏蔽所有错误')
      return ErrorHandlingStrategy.SHIELD
    }

    // 4. 检查致命错误
    if (isFatalErrorLocal(error)) {
      console.warn('[PlayerErrorHandler] 检测到致命错误:', error.code, error.errMsg || error.message)

      // 如果在推流开始重试期，需要停止重试期
      // 注意：这里只是返回 FATAL 策略，实际的停止逻辑由调用方处理
      return ErrorHandlingStrategy.FATAL
    }

    // 5. 其他都是可重试错误
    return ErrorHandlingStrategy.RETRY
  }

  // ============================================
  // 2. 用户消息生成器
  // ============================================

  /**
   * 生成用户友好的错误消息
   *
   * @description
   * 根据错误码生成用户友好的错误提示
   *
   * @param error - 错误对象
   * @returns 用户友好的错误消息
   */
  function getUserMessage(error: PlayerError): string {
    const code = error.code

    const messageMap: Record<string, string> = {
      NETWORK_ERROR: '网络连接异常，请检查网络后重试',
      SOURCE_ERROR: '直播源暂不可用，请稍后重试',
      DECODE_ERROR: '视频解码失败，请刷新页面重试',
      FORMAT_ERROR: '视频格式不支持，请更换设备观看',
      AUTH_FAILED: '无权限观看，请联系客服',
      UNKNOWN: '播放遇到问题，请稍后重试',
    }

    return messageMap[String(code)] ?? messageMap.UNKNOWN
  }

  // ============================================
  // 3. 统一错误处理入口
  // ============================================

  /**
   * 处理播放器错误
   *
   * @description
   * 统一的错误处理入口，根据错误分类执行相应的处理策略
   *
   * 处理流程：
   * 1. 分类错误
   * 2. 根据策略执行操作
   * 3. 返回处理结果
   *
   * @param error - 错误对象
   * @returns 错误处理结果
   */
  function handleError(error: PlayerError): ErrorHandlingResult {
    const strategy = classifyError(error)

    switch (strategy) {
      case ErrorHandlingStrategy.IGNORE:
        return {
          strategy: ErrorHandlingStrategy.IGNORE,
          shouldSuppress: true,
        }

      case ErrorHandlingStrategy.SHIELD:
        return {
          strategy: ErrorHandlingStrategy.SHIELD,
          shouldSuppress: true,
        }

      case ErrorHandlingStrategy.FATAL: {
        const message = getUserMessage(error)
        options.onShowError?.(error, message, false)
        // 隐藏全屏加载
        safeHideLoading()
        return {
          strategy: ErrorHandlingStrategy.FATAL,
          shouldSuppress: false,
          userMessage: message,
        }
      }

      case ErrorHandlingStrategy.RETRY: {
        const isMaxRetries = options.retryCount.value >= options.MAX_RETRY_COUNT

        if (!isMaxRetries) {
          // 触发重试
          options.onShouldRetry?.(error)
          return {
            strategy: ErrorHandlingStrategy.RETRY,
            shouldSuppress: true,
            shouldRetry: true,
          }
        }
        else {
          // 达到最大重试次数，显示错误
          const message = getUserMessage(error)
          options.onShowError?.(error, message, true)
          // 隐藏全屏加载
          safeHideLoading()
          return {
            strategy: ErrorHandlingStrategy.FATAL,
            shouldSuppress: false,
            userMessage: message,
          }
        }
      }
    }
  }

  // ============================================
  // 4. 辅助函数
  // ============================================

  /**
   * 获取下次重试延迟（指数退避）
   *
   * @description
   * 重试延迟策略：
   * - 第 1 次重试：2 秒
   * - 第 2 次重试：4 秒
   * - 第 3 次重试：6 秒
   *
   * @returns 下次重试的延迟时间（毫秒）
   */
  function getNextRetryDelay(): number {
    return (options.retryCount.value + 1) * 2000
  }

  return {
    handleError,
    classifyError,
    getUserMessage,
    getNextRetryDelay,
    safeHideLoading,
    ErrorHandlingStrategy,
  }
}