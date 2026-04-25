/**
 * @module modules/player/services/ios-muted-recovery
 * @description iOS 静音恢复管理器
 * @author JTLive Team
 * @date 2026-04-25
 * @version 1.0.0
 *
 * @description
 * iOS 自动播放政策：静音状态下允许自动播放。
 * 此管理器负责：
 * - 标记 iOS 临时静音状态（_iosTempMuted）
 * - 监听播放状态变化，播放恢复后自动取消静音
 * - 避免重复恢复，防止状态混乱
 *
 * @usage
 * ```ts
 * const recovery = new IOSMutedRecoveryManager({
 *   playerBridge,
 *   isPlaying,
 *   onRestored: () => console.log('静音已恢复')
 * })
 *
 * // 重试前标记临时静音
 * recovery.markTempMuted()
 *
 * // 播放恢复后自动取消静音（监听 isPlaying）
 * ```
 */

import type { Ref } from 'vue'
import { ref, watch, onScopeDispose } from 'vue'
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter'

// ============================================
// 常量配置
// ============================================

/** 播放恢复后取消静音的延迟时间（毫秒） */
const RESTORE_DELAY_MS = 500

// ============================================
// 类型定义
// ============================================

/**
 * iOS 静音恢复管理器配置
 */
export interface IOSMutedRecoveryOptions {
  /** 播放器桥接接口 */
  playerBridge: {
    setMute: (muted: boolean) => Promise<void>
    play: () => Promise<void>
  }
  /** 播放状态 ref */
  isPlaying: Ref<boolean>
  /** 静音恢复回调 */
  onRestored?: () => void
  /** 恢复失败回调 */
  onRestoreFailed?: (error: Error) => void
}

/**
 * iOS 静音恢复管理器返回值
 */
export interface IOSMutedRecoveryReturn {
  /** 是否处于临时静音状态 */
  isTempMuted: Ref<boolean>
  /** 标记 iOS 临时静音 */
  markTempMuted: () => void
  /** 手动恢复静音 */
  restoreMuted: () => Promise<void>
  /** 判断是否需要恢复 */
  shouldRestore: () => boolean
  /** 销毁管理器 */
  destroy: () => void
}

// ============================================
// IOSMutedRecoveryManager 类
// ============================================

/**
 * iOS 静音恢复管理器
 *
 * @description
 * 管理 iOS 临时静音状态，播放恢复后自动取消静音。
 *
 * 使用场景：
 * - iOS autoplay 被静音（_iosTempMuted=true）
 * - 重试恢复时需要临时静音以触发 autoplay
 * - 播放成功后需要取消静音恢复音量
 */
export class IOSMutedRecoveryManager implements IOSMutedRecoveryReturn {
  // ============================================
  // 状态属性
  // ============================================

  /** 是否处于临时静音状态 */
  public readonly isTempMuted: Ref<boolean>

  /** 配置选项 */
  private readonly options: IOSMutedRecoveryOptions

  /** 是否已销毁 */
  private isDestroyed = false

  /** 恢复防抖定时器 */
  private restoreTimer: ReturnType<typeof setTimeout> | null = null

  /** 监听器清理函数 */
  private watchCleanup: (() => void) | null = null

  // ============================================
  // 构造函数
  // ============================================

  constructor(options: IOSMutedRecoveryOptions) {
    this.isTempMuted = ref(false)
    this.options = options

    // 自动监听播放状态变化，触发恢复
    this.setupPlayStateWatcher()
  }

  // ============================================
  // 公共方法
  // ============================================

  /**
   * 标记 iOS 临时静音
   *
   * @description
   * 在重试/恢复播放前调用，标记当前为临时静音状态。
   * 播放恢复后会自动取消静音。
   */
  markTempMuted(): void {
    if (this.isDestroyed) {
      console.warn('[IOSMutedRecovery] 管理器已销毁，无法标记临时静音')
      return
    }

    // 仅 iOS 平台生效
    const platform = PlatformAdapter.getPlatform()
    if (!platform.isIOS) {
      console.log('[IOSMutedRecovery] 非 iOS 平台，跳过临时静音标记')
      return
    }

    this.isTempMuted.value = true
    console.log('[IOSMutedRecovery] 已标记 iOS 临时静音，播放恢复后将自动取消')
  }

  /**
   * 手动恢复静音
   *
   * @description
   * 手动取消静音状态。通常由播放状态监听自动触发，
   * 但也可以手动调用（如用户主动点击恢复按钮）。
   */
  async restoreMuted(): Promise<void> {
    if (this.isDestroyed) {
      return
    }

    if (!this.isTempMuted.value) {
      console.log('[IOSMutedRecovery] 未处于临时静音状态，无需恢复')
      return
    }

    // 仅 iOS 平台生效
    const platform = PlatformAdapter.getPlatform()
    if (!platform.isIOS) {
      return
    }

    try {
      await this.options.playerBridge.setMute(false)
      this.isTempMuted.value = false
      console.log('[IOSMutedRecovery] iOS 临时静音已恢复')
      this.options.onRestored?.()
    }
    catch (error) {
      console.error('[IOSMutedRecovery] 静音恢复失败:', error)
      this.options.onRestoreFailed?.(error instanceof Error ? error : new Error(String(error)))
    }
  }

  /**
   * 判断是否需要恢复静音
   *
   * @returns true 表示需要恢复
   */
  shouldRestore(): boolean {
    if (this.isDestroyed) {
      return false
    }

    const platform = PlatformAdapter.getPlatform()
    return platform.isIOS && this.isTempMuted.value
  }

  /**
   * 销毁管理器
   *
   * @description
   * 清理监听器和定时器，防止内存泄漏。
   */
  destroy(): void {
    if (this.isDestroyed) {
      return
    }

    this.isDestroyed = true

    // 清理定时器
    if (this.restoreTimer) {
      clearTimeout(this.restoreTimer)
      this.restoreTimer = null
    }

    // 清理监听器
    if (this.watchCleanup) {
      this.watchCleanup()
      this.watchCleanup = null
    }

    // 重置状态
    this.isTempMuted.value = false
  }

  // ============================================
  // 私有方法
  // ============================================

  /**
   * 设置播放状态监听器
   *
   * @description
   * 监听 isPlaying 变化，播放开始时触发静音恢复。
   * 使用防抖机制，避免快速切换时重复触发。
   */
  private setupPlayStateWatcher(): void {
    // 清理旧监听器
    if (this.watchCleanup) {
      this.watchCleanup()
    }

    // 监听播放状态
    const stopWatch = watch(
      () => this.options.isPlaying.value,
      (isPlaying, oldPlaying) => {
        // 播放从 false → true 时触发恢复
        if (isPlaying && !oldPlaying && this.shouldRestore()) {
          this.scheduleRestore()
        }
      },
      { immediate: false }
    )

    this.watchCleanup = stopWatch

    // Scope 销毁时自动清理
    onScopeDispose(() => {
      this.destroy()
    })
  }

  /**
   * 安排静音恢复（带防抖）
   *
   * @description
   * 播放开始后延迟 500ms 再取消静音，确保播放稳定。
   */
  private scheduleRestore(): void {
    // 清理旧定时器
    if (this.restoreTimer) {
      clearTimeout(this.restoreTimer)
    }

    // 延迟恢复，确保播放稳定
    this.restoreTimer = setTimeout(() => {
      if (!this.isDestroyed && this.shouldRestore()) {
        this.restoreMuted().catch((error) => {
          console.warn('[IOSMutedRecovery] 自动恢复静音失败:', error)
        })
      }
      this.restoreTimer = null
    }, RESTORE_DELAY_MS)
  }
}

// ============================================
// 工厂函数
// ============================================

/**
 * 创建 iOS 静音恢复管理器
 *
 * @param options 配置选项
 * @returns 管理器实例
 */
export function createIOSMutedRecovery(options: IOSMutedRecoveryOptions): IOSMutedRecoveryReturn {
  return new IOSMutedRecoveryManager(options)
}