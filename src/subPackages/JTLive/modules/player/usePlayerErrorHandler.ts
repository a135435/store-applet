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
  isForceReloadError,
  isGenericNetworkError,
} from '@/subPackages/JTLive/modules/player/fatal-error'
import {
  PLAYBACK_ACTIVE_PROTECTION_MS,
  DEFAULT_MAX_RETRY_COUNT,
} from './playerConstants'

// 重新导出供外部使用
export {
  isBufferSeekOverHoleError,
  isFragLoadTimeOutError,
  isLevelLoadError,
  isPipelineError,
  isForceReloadError,
  isGenericNetworkError,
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
  /** 屏蔽：推流切换期间，不传播错误 */
  SHIELD = 'shield',
  /** 强制刷新：需要销毁播放器重建才能恢复（如 fragLoadTimeOut） */
  FORCE_RELOAD = 'force_reload',
  /** 重试：可重试错误，等待自恢复 */
  RETRY = 'retry',
  /** 轮询重试：推流未就绪，周期性重试等待流准备 */
  POLLING_RETRY = 'polling_retry',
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
  /** ✅ v2.0.0 新增：画面是否已显示（用于检测"声音有画面无"情况） */
  hasVideoFrame?: boolean
  /** ✅ v2.0.0 新增：播放器是否真正在播放（playState=PLAYING 且无错误） */
  isActuallyPlaying?: boolean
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
  /**
   * 检查是否处于播放活跃保护窗口内。
   *
   * @description
   * 在播放器刚刚确认活跃的一小段时间内，网络抖动、HLS/原生内核的瞬态错误
   * 更可能是”误报”而不是真正的播放失败。此时优先降级为 IGNORE，仅进入观察期，
   * 避免误触发自动重试、重建播放器或用户可见错误弹层。
   *
   * 保护窗口时长由 playerConstants.PLAYBACK_ACTIVE_PROTECTION_MS 定义。
   */

  function isUnderPlaybackActiveProtection(context?: ErrorContext): boolean {
    if (!context?.isPlaybackActive) {
      return false
    }

    if (context.timeSinceLastSignal >= PLAYBACK_ACTIVE_PROTECTION_MS) {
      return false
    }

    // ✅ v2.0.0 新增：画面未显示时，保护窗口失效
    // 场景：m3u8 首帧延迟，播放器 emit play 事件但画面未渲染
    // 此时错误应正常处理，而非被保护窗口降级为 IGNORE
    if (context.hasVideoFrame === false) {
      return false
    }

    // ✅ v2.0.0 新增：非真实播放状态时，保护窗口失效
    // 场景：播放器 playState=LOADING/ERROR，但 isPlaybackActive 因放宽窗口返回 true
    if (context.isActuallyPlaying === false) {
      return false
    }

    return context.runtimeProfile?.falseErrorWhilePlayingLikely ?? true
  }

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
   * 错误分类主函数（上下文感知版）
   *
   * @description
   * 根据错误类型和当前播放状态，确定错误的处理策略。
   * 核心改进：播放中感知 + 推流阶段感知。
   *
   * 优先级顺序：
   * 1. 正常错误忽略（最高优先级，如 bufferStalledError）
   * 2. 推流状态屏蔽（仅屏蔽临时性错误）
   * 3. 通用网络错误降级（网络波动不判致命）
   * 4. 播放中保护（正在播放时降级 FATAL/FORCE_RELOAD）
   * 5. 强制刷新错误（可恢复但需销毁重建）
   * 6. 致命错误处理（真正不可恢复）
   * 7. 推流开始阶段 → POLLING_RETRY
   * 8. 其他错误等待自恢复
   *
   * @param error - 错误对象
   * @param context - 错误上下文（可选，不传则使用旧逻辑）
   * @returns 错误处理策略
   */
  function classifyError(error: PlayerError, context?: ErrorContext): ErrorHandlingStrategy {
    const playbackProtected = isUnderPlaybackActiveProtection(context)

    // 1. 检查正常错误（自动恢复，最高优先级）
    if (isNormalError(error)) {
      return ErrorHandlingStrategy.IGNORE
    }

    // 2. 检查推流结束确认期（屏蔽所有错误）
    if (options.isInConfirmPeriod?.value) {
      return ErrorHandlingStrategy.SHIELD
    }

    // 3. 通用网络错误降级
    // 直播中 HTTP 超时、连接重置等 networkError 本质上可重试
    if (isGenericNetworkError(error)) {
      // 播放活跃时优先进入观察期，避免网络抖动误触发重试/重建
      if (playbackProtected) {
        console.warn('[PlayerErrorHandler] 播放活跃保护: network error 降级为 IGNORE')
        return ErrorHandlingStrategy.IGNORE
      }
      // 推流开始阶段 → 轮询重试
      if (context?.isStreamStartPhase) {
        return ErrorHandlingStrategy.POLLING_RETRY
      }
      // 正在播放中 → 仅重试，不判致命
      return ErrorHandlingStrategy.RETRY
    }

    // 4. 播放中保护：正在播放时的瞬态错误降级
    if (playbackProtected) {
      // 强制刷新错误降级为忽略观察（播放器大概率仍在正常播）
      if (isForceReloadError(error)) {
        console.warn('[PlayerErrorHandler] 播放活跃保护: FORCE_RELOAD 降级为 IGNORE')
        return ErrorHandlingStrategy.IGNORE
      }
      // 致命错误降级为忽略观察（解码/格式错误除外）
      if (isFatalErrorLocal(error)) {
        const msg = String(error.errMsg || error.message || '').toLowerCase()
        const isDecodeOrFormat = msg.includes('decodeerror') || msg.includes('formaterror')
        if (!isDecodeOrFormat) {
          console.warn('[PlayerErrorHandler] 播放活跃保护: FATAL 降级为 IGNORE')
          return ErrorHandlingStrategy.IGNORE
        }
      }
    }

    // 5. 检查强制刷新错误（可恢复但需销毁重建）
    if (isForceReloadError(error)) {
      console.warn('[PlayerErrorHandler] 检测到强制刷新错误:', error.errMsg || error.message)
      return ErrorHandlingStrategy.FORCE_RELOAD
    }

    // 6. 检查致命错误（真正不可恢复）
    if (isFatalErrorLocal(error)) {
      console.warn('[PlayerErrorHandler] 检测到致命错误:', error.code, error.errMsg || error.message)
      return ErrorHandlingStrategy.FATAL
    }

    // 7. 推流开始阶段 → 轮询重试
    if (context?.isStreamStartPhase) {
      return ErrorHandlingStrategy.POLLING_RETRY
    }

    // 8. 其他错误等待自恢复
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
  function handleError(error: PlayerError, context?: ErrorContext): ErrorHandlingResult {
    const strategy = classifyError(error, context)
    const runtimeProfile = context?.runtimeProfile
    const retryMode: RetryMode = strategy === ErrorHandlingStrategy.POLLING_RETRY
      ? RetryModeValues.POLLING
      : strategy === ErrorHandlingStrategy.RETRY
        ? runtimeProfile?.preferReloadRetry
          ? RetryModeValues.RELOAD
          : RetryModeValues.PLAY
        : strategy === ErrorHandlingStrategy.FORCE_RELOAD
          ? RetryModeValues.RELOAD
          : RetryModeValues.NONE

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

      case ErrorHandlingStrategy.SHIELD:
        return {
          strategy: ErrorHandlingStrategy.SHIELD,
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
        // 隐藏全屏加载（如果有的话）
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

      case ErrorHandlingStrategy.FORCE_RELOAD: {
        // 强制刷新错误：需要销毁播放器重建才能恢复
        // 上层会显示错误弹层，让用户手动点击刷新按钮
        safeHideLoading()
        return {
          strategy: ErrorHandlingStrategy.FORCE_RELOAD,
          overlayMode: PlayerOverlayModeValues.FATAL,
          retryMode: RetryModeValues.RELOAD,
          shouldSuppress: false,
          affectsWatchSession: true,
          shouldForceReload: true,
          userMessage: '播放遇到问题，请点击刷新按钮重试',
          shouldPausePlayer: true,
        }
      }

      case ErrorHandlingStrategy.POLLING_RETRY: {
        // 推流未就绪：轮询式重试
        return {
          strategy: ErrorHandlingStrategy.POLLING_RETRY,
          overlayMode: PlayerOverlayModeValues.STREAM_PENDING,
          retryMode,
          shouldSuppress: true,
          affectsWatchSession: false,
          shouldRetry: true,
          shouldPausePlayer: false,
        }
      }

      case ErrorHandlingStrategy.RETRY: {
        // 可重试错误：等待播放器原生恢复机制
        // 不显示 loading，不触发错误弹层
        return {
          strategy: ErrorHandlingStrategy.RETRY,
          overlayMode: PlayerOverlayModeValues.NONE,
          retryMode,
          shouldSuppress: true, // 屏蔽错误，不向上传播
          affectsWatchSession: false,
          shouldRetry: true,
          shouldPausePlayer: false,
        }
      }

      default: {
        // 未知策略：保守处理为可重试
        console.warn('[ErrorHandler] 未知错误策略，默认按 RETRY 处理:', strategy)
        return {
          strategy: ErrorHandlingStrategy.RETRY,
          overlayMode: PlayerOverlayModeValues.NONE,
          retryMode: runtimeProfile?.preferReloadRetry ? RetryModeValues.RELOAD : RetryModeValues.PLAY,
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
