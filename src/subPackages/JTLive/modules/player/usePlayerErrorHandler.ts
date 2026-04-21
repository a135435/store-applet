/**
 * @module modules/player/usePlayerErrorHandler
 * @description 播放器错误处理器 Hook
 * @author LiveCore Team
 * @date 2026-04-18
 * @version 5.0.0
 *
 * @description
 * 统一管理播放器错误分类和处理逻辑：
 *
 * ## 核心功能
 *
 * 1. **错误分类** (Error Classification)
 *    - 正常错误（IGNORE）：播放器自动恢复，如 bufferStalledError
 *    - 屏蔽错误（SHIELD）：推流切换期间的预期错误
 *    - 可重试错误（RETRY）：等待播放器原生恢复机制
 *    - 强制刷新错误（FORCE_RELOAD）：需要销毁重建，如 fragLoadTimeOut
 *    - 致命错误（FATAL）：解码失败、格式不支持，显示用户提示
 *
 * 2. **用户提示** (User Feedback)
 *    - FORCE_RELOAD/FATAL 策略返回 userMessage，上层自行决定 UI 处理
 *    - RETRY 策略不显示任何 UI，依赖播放器原生恢复
 *
 * @changes v5.0.0
 *   - ✅ 新增：FORCE_RELOAD 策略（介于 RETRY 和 FATAL 之间）
 *   - ✅ 简化：移除 handleError 内的 onShowError 调用
 *   - ✅ 简化：移除 handleError 内的 onShouldRetry 调用
 */

import type { ComputedRef, Ref } from 'vue'
import type { PlayerError } from './types'
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter'
import {
  isFatalError,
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
  /** 强制刷新：需要销毁播放器重建才能恢复（如 fragLoadTimeOut） */
  FORCE_RELOAD = 'force_reload',
  /** 重试：可重试错误，等待自恢复 */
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
  /** 是否应该重试 */
  shouldRetry?: boolean
  /** 是否需要强制刷新播放器（销毁重建） */
  shouldForceReload?: boolean
  /** 用户提示消息（仅致命错误） */
  userMessage?: string
  /** 是否应该停止播放器（致命错误） */
  shouldStopPlayer?: boolean
}

/**
 * Hook 选项
 *
 * @description
 * 初始化错误处理器所需的配置选项
 */
export interface UsePlayerErrorHandlerOptions {
  /** 推流结束确认期（3分钟确认期） */
  isInConfirmPeriod?: ComputedRef<boolean> | Ref<boolean>
  /** @deprecated 已弃用，上层根据策略自行处理 UI */
  onShowError?: (error: PlayerError, message: string) => void
  /** 重试计数器 */
  retryCount?: Ref<number>
  /** 最大重试次数 */
  MAX_RETRY_COUNT?: number
  /** @deprecated 已弃用，RETRY 策略不再自动触发重试 */
  onShouldRetry?: (error: PlayerError) => void
}

/**
 * 播放器错误处理 Hook
 *
 * @description
 * 统一管理播放器错误分类和处理逻辑。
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
   * - bufferSeekOverHole：缓冲区跳洞，播放器通常会自动修复 seek 位置
   * - bufferNudgeOnStall：缓冲微调，播放器会自动推进播放点
   *
   * @param error - 错误对象
   * @returns 是否为正常错误
   */
  function isNormalError(error: PlayerError): boolean {
    const msg = String(error.errMsg || error.message || '').toLowerCase()
    // bufferStalledError / bufferSeekOverHole / bufferNudgeOnStall: 播放器可自恢复，无需业务层干预
    return msg.includes('bufferstallederror')
      || msg.includes('bufferseekoverhole')
      || msg.includes('buffernudgeonstall')
  }

  /**
   * 判断是否为致命错误
   *
   * @description
   * 使用统一的致命错误判断工具
   *
   * @param error - 错误对象
   * @returns 是否为致命错误
   */
  function isFatalErrorLocal(error: PlayerError): boolean {
    return isFatalError(error)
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
   * 2. 推流状态屏蔽（仅屏蔽临时性错误）
   * 3. 强制刷新错误（可恢复但需销毁重建）
   * 4. 致命错误处理（真正不可恢复）
   * 5. 其他错误等待自恢复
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

    // 2. 检查推流结束确认期（屏蔽所有错误）
    if (options.isInConfirmPeriod?.value) {
      console.debug('[PlayerErrorHandler] 推流结束确认期，屏蔽所有错误')
      return ErrorHandlingStrategy.SHIELD
    }

    // 3. 检查强制刷新错误（可恢复但需销毁重建）
    if (isForceReloadError(error)) {
      console.warn('[PlayerErrorHandler] 检测到强制刷新错误:', error.errMsg || error.message)
      return ErrorHandlingStrategy.FORCE_RELOAD
    }

    // 4. 检查致命错误（真正不可恢复）
    if (isFatalErrorLocal(error)) {
      console.warn('[PlayerErrorHandler] 检测到致命错误:', error.code, error.errMsg || error.message)
      return ErrorHandlingStrategy.FATAL
    }

    // 5. 其他错误等待自恢复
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
   * @param isMaxRetriesReached - 是否达到最大重试次数
   * @returns 用户友好的错误消息
   */
  function getUserMessage(error: PlayerError, isMaxRetriesReached = false): string {
    const code = error.code

    const messageMap: Record<string, string> = {
      NETWORK_ERROR: '网络连接异常，请检查网络后重试',
      SOURCE_ERROR: '直播源暂不可用，请稍后重试',
      DECODE_ERROR: '视频解码失败，请刷新页面重试',
      FORMAT_ERROR: '视频格式不支持，请更换设备观看',
      AUTH_FAILED: '无权限观看，请联系客服',
      UNKNOWN: '播放遇到问题，请稍后重试',
    }

    // 如果达到最大重试次数，提示更明确的建议
    if (isMaxRetriesReached) {
      return messageMap[String(code)] ?? '播放失败，请点击刷新按钮重试'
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
   * 处理流程（借鉴 livecore-lite）：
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
        const isMaxRetriesReached = options.retryCount && options.MAX_RETRY_COUNT
          ? options.retryCount.value >= options.MAX_RETRY_COUNT
          : false

        const message = getUserMessage(error, isMaxRetriesReached)
        // 隐藏全屏加载（如果有的话）
        safeHideLoading()
        return {
          strategy: ErrorHandlingStrategy.FATAL,
          shouldSuppress: false,
          userMessage: message,
          shouldStopPlayer: true,
        }
      }

      case ErrorHandlingStrategy.FORCE_RELOAD: {
        // 强制刷新错误：需要销毁播放器重建才能恢复
        // 上层会显示错误弹层，让用户手动点击刷新按钮
        safeHideLoading()
        return {
          strategy: ErrorHandlingStrategy.FORCE_RELOAD,
          shouldSuppress: false,
          shouldForceReload: true,
          userMessage: '播放遇到问题，请点击刷新按钮重试',
        }
      }

      case ErrorHandlingStrategy.RETRY: {
        // 可重试错误：等待播放器原生恢复机制
        // 不显示 loading，不触发错误弹层
        return {
          strategy: ErrorHandlingStrategy.RETRY,
          shouldSuppress: true, // 屏蔽错误，不向上传播
          shouldRetry: true,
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
