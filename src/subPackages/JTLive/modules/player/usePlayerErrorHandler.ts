/**
 * @module modules/player/usePlayerErrorHandler
 * @description 播放器错误处理器 Hook
 * @author LiveCore Team
 * @date 2026-04-18
 * @version 6.0.0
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
 * @changes v6.0.0
 *   - ✅ 将 PlayerOverlayMode 和 RetryMode 转换为 enum
 *   - ✅ 使用统一常量配置 playerConstants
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
} from '@/subPackages/JTLive/modules/player/fatal-error'
import {
  DEFAULT_MAX_RETRY_COUNT,
} from './playerConstants'
import { reportPlayerError, reportPlayerFatal } from './liveMonitor'

// 重新导出供外部使用
export {
  isBufferSeekOverHoleError,
  isFragLoadTimeOutError,
  isLevelLoadError,
  isPipelineError,
}

// ============================================
// 错误处理策略枚举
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
  /** 重试：可重试错误，进入自动重试 */
  RETRY = 'retry',
  /** 致命：不可恢复，显示用户提示 */
  FATAL = 'fatal',
}

// ============================================
// UI 覆盖层模式常量
// ============================================

/**
 * UI 覆盖层模式常量值
 */
export const PlayerOverlayModeValues = {
  NONE: 'none',
  STREAM_PENDING: 'stream_pending',
  RECOVERING: 'recovering',
  FATAL: 'fatal',
} as const

/**
 * UI 覆盖层模式
 * 保持字符串 union 类型，确保向后兼容
 */
export type PlayerOverlayMode = 'none' | 'stream_pending' | 'recovering' | 'fatal'

// ============================================
// 重试模式常量
// ============================================

/**
 * 重试模式常量值
 */
export const RetryModeValues = {
  NONE: 'none',
  PLAY: 'play',
  RELOAD: 'reload',
  POLLING: 'polling',
} as const

/**
 * 重试模式
 * 保持字符串 union 类型，确保向后兼容
 */
export type RetryMode = 'none' | 'play' | 'reload' | 'polling'

export interface PlaybackRuntimeProfile {
  /** 运行平台 */
  platform: 'mp-weixin' | 'app' | 'h5' | 'unknown'
  /** 当前播放器形态 */
  playerKind: 'video' | 'live-player'
  /** 当前流格式 */
  streamFormat: 'm3u8' | 'flv' | 'mp4' | 'unknown'
  /** 是否直播场景 */
  isLive: boolean
  /** 是否优先走重建式重试 */
  preferReloadRetry: boolean
  /** 是否支持首播未就绪轮询 */
  supportsPendingPolling: boolean
  /** 是否存在端内/原生恢复机制 */
  hasInnerNativeRecovery: boolean
  /** 播放中更可能出现误报/告警型错误 */
  falseErrorWhilePlayingLikely: boolean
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
  /** UI 覆盖层模式 */
  overlayMode: PlayerOverlayMode
  /** 恢复动作模式 */
  retryMode: RetryMode
  /** 是否应该屏蔽错误（不向上传播） */
  shouldSuppress: boolean
  /** 是否影响观看会话/需要暂停埋点 */
  affectsWatchSession: boolean
  /** 是否应该重试 */
  shouldRetry?: boolean
  /** 是否需要强制刷新播放器（销毁重建） */
  shouldForceReload?: boolean
  /** 用户提示消息（仅致命错误） */
  userMessage?: string
  /** 是否应该停止播放器（致命错误） */
  shouldStopPlayer?: boolean
  /** 是否应该暂停播放器 */
  shouldPausePlayer: boolean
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
 * 错误上下文（用于上下文感知分类）
 *
 * @description
 * 提供播放器当前状态信息，用于更准确地判断错误严重程度。
 * 由 useLiveRoomPage 在调用 handleError 时传入。
 */
export interface ErrorContext {
  /** 播放器当前是否活跃（近期有播放信号） */
  isPlaybackActive: boolean
  /** 距上次播放信号的时间（毫秒） */
  timeSinceLastSignal: number
  /** 是否处于推流刚开始阶段 */
  isStreamStartPhase: boolean
  /** 当前运行时画像 */
  runtimeProfile?: PlaybackRuntimeProfile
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
    // 参考 M3u8PlayerDemo: HLS 正常缓冲波动，播放器可自恢复，无需业务层干预
    // - bufferStalledError: 缓冲停滞
    // - bufferAppendError: 缓冲追加失败
    // - bufferFullError: 缓冲区满
    // - bufferSeekOverHole: 缓冲空洞
    // - bufferNudgeOnStall: 缓冲微调
    // - levelLoadTimeOut: 播放列表加载超时（常见于网络波动，可自恢复）
    // - levelLoadError: 播放列表加载失败（常见于网络瞬断，HLS 内部机制可重试）
    // - fragLoadTimeOut: 分片加载超时（常见于网络波动，可自恢复）
    // - fragLoadError: 分片加载失败（常见于网络瞬断，HLS 内部机制可重试）
    return msg.includes('bufferstallederror')
      || msg.includes('bufferseekoverhole')
      || msg.includes('buffernudgeonstall')
      || msg.includes('bufferappenderror')
      || msg.includes('bufferfullerror')
      || msg.includes('levelloadtimeout')  // ✅ 播放列表加载超时
      || msg.includes('levelloaderror')    // ✅ 新增：播放列表加载失败（网络瞬态）
      || msg.includes('manifestloaderror') // ✅ 新增：清单加载失败（同 levelLoadError）
      || msg.includes('fragloadtimeout')   // ✅ 分片加载超时
      || msg.includes('fragloaderror')     // ✅ 新增：分片加载失败（网络瞬态）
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
   * 错误分类主函数（简化版，对齐 M3u8PlayerDemo）
   *
   * @description
   * 三级分类（参考 Demo 的 classifyM3u8Error + onVideoError）：
   * 1. 正常错误 → IGNORE（HLS 缓冲波动，播放器自恢复）
   * 2. 致命错误 → FATAL（解码/格式错误，不可恢复）
   * 3. 其他错误 → RETRY（网络/未知错误，可重试）
   *
   * @param error - 错误对象
   * @returns 错误处理策略
   */
  function classifyError(error: PlayerError): ErrorHandlingStrategy {
    // 1. 正常错误（自动恢复，最高优先级）
    if (isNormalError(error)) {
      return ErrorHandlingStrategy.IGNORE
    }

    // 2. 致命错误（不可恢复）
    if (isFatalErrorLocal(error)) {
      console.warn('[PlayerErrorHandler] 检测到致命错误:', error.code, error.errMsg || error.message)
      return ErrorHandlingStrategy.FATAL
    }

    // 3. 其他错误 → 可重试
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
   * 处理播放器错误（上下文感知版）
   *
   * @description
   * 统一的错误处理入口，根据错误分类执行相应的处理策略。
   *
   * @param error - 错误对象
   * @param context - 错误上下文（可选）
   * @returns 错误处理结果
   */
  function handleError(error: PlayerError): ErrorHandlingResult {
    const strategy = classifyError(error)

    // 上报播放器错误到 Aegis（仅 RETRY 和 FATAL 策略上报，IGNORE 跳过减少噪音）
    if (strategy !== ErrorHandlingStrategy.IGNORE) {
      try {
        const retryCountVal = options.retryCount?.value ?? 0
        reportPlayerError(error, strategy, { retryCount: retryCountVal })
      }
      catch (_e) {
        // 上报失败不影响主流程
      }
    }

    switch (strategy) {
      case ErrorHandlingStrategy.IGNORE:
        return {
          strategy: ErrorHandlingStrategy.IGNORE,
          overlayMode: PlayerOverlayModeValues.NONE,
          retryMode: RetryModeValues.NONE,
          shouldSuppress: true,
          affectsWatchSession: false,
          shouldPausePlayer: false,
        }

      case ErrorHandlingStrategy.FATAL: {
        const isMaxRetriesReached = options.retryCount && options.MAX_RETRY_COUNT
          ? options.retryCount.value >= options.MAX_RETRY_COUNT
          : false

        const message = getUserMessage(error, isMaxRetriesReached)
        try {
          reportPlayerFatal(message, {
            attempt: options.retryCount?.value,
            maxAttempts: options.MAX_RETRY_COUNT,
          })
        }
        catch (_e) {
          // 上报失败不影响主流程
        }
        safeHideLoading()
        return {
          strategy: ErrorHandlingStrategy.FATAL,
          overlayMode: PlayerOverlayModeValues.FATAL,
          retryMode: RetryModeValues.NONE,
          shouldSuppress: false,
          affectsWatchSession: true,
          userMessage: message,
          shouldStopPlayer: true,
          shouldPausePlayer: true,
        }
      }

      case ErrorHandlingStrategy.RETRY:
      default: {
        // 可重试错误（对齐 Demo：不显示 loading，不触发错误弹层）
        return {
          strategy: ErrorHandlingStrategy.RETRY,
          overlayMode: PlayerOverlayModeValues.NONE,
          retryMode: RetryModeValues.RELOAD,
          shouldSuppress: true,
          affectsWatchSession: false,
          shouldRetry: true,
          shouldPausePlayer: false,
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

  // 注意：ErrorContext 类型通过顶层 export 导出
}
