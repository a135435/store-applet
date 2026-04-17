/**
 * @module modules/player/usePlayerErrorHandler
 * @description 播放器错误处理器 Hook（精简版）
 * @author LiveCore Team
 * @date 2026-04-17
 * @version 3.0.0
 *
 * @description
 * 统一管理播放器错误处理逻辑（精简版）：
 *
 * ## 核心功能
 *
 * 1. **错误分类** (Error Classification)
 *    - 正常错误（IGNORE）：播放器自动恢复，如 bufferStalledError
 *    - 屏蔽错误（SHIELD）：推流切换期间的预期错误
 *    - 可重试错误（RETRY）：依赖 BasePlayer 原生恢复
 *    - 致命错误（FATAL）：解码失败、格式不支持，显示用户提示
 *
 * 2. **错误屏蔽** (Error Shielding)
 *    - 推流开始期间（30秒）：屏蔽 404、网络错误
 *    - 推流结束期间（3分钟）：屏蔽所有播放错误
 *    - 正常播放期间：不屏蔽任何错误
 *
 * 3. **用户提示** (User Feedback)
 *    - 仅致命错误显示用户提示
 *    - 可重试错误依赖 BasePlayer 原生恢复
 *
 * @changes v3.0.0
 *   - ❌ 删除：retryCount / MAX_RETRY_COUNT（无效的重试计数）
 *   - ❌ 删除：onShouldRetry 回调（无效的业务层重试）
 *   - ❌ 删除：getNextRetryDelay 函数
 *   - ✅ 简化：RETRY 策略依赖 BasePlayer 原生恢复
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
  /** 是否应该停止播放器（致命错误） */
  shouldStopPlayer?: boolean
}

/**
 * Hook 选项（精简版）
 *
 * @description
 * 初始化错误处理器所需的配置选项
 * 精简版：删除无效的重试相关配置
 */
export interface UsePlayerErrorHandlerOptions {
  /** 推流开始重试期（30秒静默期） */
  isStreamStartRetryPeriod: ComputedRef<boolean> | Ref<boolean>
  /** 推流结束确认期（3分钟确认期） */
  isInConfirmPeriod: ComputedRef<boolean> | Ref<boolean>
  /** 推流就绪等待期（6秒等待期） */
  isStreamReadyWaitPeriod?: ComputedRef<boolean> | Ref<boolean>
  /** 显示错误回调（致命错误） */
  onShowError?: (error: PlayerError, message: string) => void
}

/**
 * 播放器错误处理 Hook（精简版）
 *
 * @description
 * 统一管理播放器错误处理逻辑：
 *
 * ## 核心功能
 *
 * 1. **错误分类** (Error Classification)
 *    - 正常错误（IGNORE）：播放器自动恢复，如 bufferStalledError
 *    - 屏蔽错误（SHIELD）：推流切换期间的预期错误
 *    - 可重试错误（RETRY）：依赖 BasePlayer 原生恢复
 *    - 致命错误（FATAL）：解码失败、格式不支持，显示用户提示
 *
 * 2. **错误屏蔽** (Error Shielding)
 *    - 推流开始期间（30秒）：屏蔽 404、网络错误
 *    - 推流结束期间（3分钟）：屏蔽所有播放错误
 *    - 正常播放期间：不屏蔽任何错误
 *
 * 3. **用户提示** (User Feedback)
 *    - 仅致命错误显示用户提示
 *    - 可重试错误依赖 BasePlayer HLS/FLV 原生恢复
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
        options.onShowError?.(error, message)
        // 隐藏全屏加载
        safeHideLoading()
        return {
          strategy: ErrorHandlingStrategy.FATAL,
          shouldSuppress: false,
          userMessage: message,
          shouldStopPlayer: true,
        }
      }

      case ErrorHandlingStrategy.RETRY: {
        // ✅ 精简版：依赖 BasePlayer 的 HLS/FLV 原生恢复，不触发业务层重试
        // 可重试错误：播放器会自动尝试恢复（HLS.startLoad / FLV.recoverMediaError）
        // 业务层只需屏蔽错误，不显示用户提示
        console.debug('[PlayerErrorHandler] 可重试错误，依赖 BasePlayer 原生恢复')
        return {
          strategy: ErrorHandlingStrategy.RETRY,
          shouldSuppress: true, // 屏蔽错误，不向上传播
        }
      }
    }
  }

  // ============================================
  // 4. 辅助函数
  // ============================================

  return {
    handleError,
    classifyError,
    getUserMessage,
    safeHideLoading,
    ErrorHandlingStrategy,
  }
}