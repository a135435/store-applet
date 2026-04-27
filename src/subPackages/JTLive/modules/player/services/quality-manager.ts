/**
 * @module modules/player/services/quality-manager
 * @description 画质管理器 - 播放器画质切换管理
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 管理播放器画质切换，支持多画质选项切换。
 * 保存当前播放位置，切换后恢复播放。
 *
 * @features
 * - 画质选项：QualityOption（label/value/url）
 * - 画质切换：switchQuality 暂停→更新地址→恢复播放
 * - 状态管理：currentQuality/qualityOptions
 *
 * @class QualityManager
 * - constructor: 构造函数（QualityManagerOptions）
 * - setQualityOptions: 设置画质选项列表
 * - getCurrentQuality: 获取当前画质
 * - switchQuality: 切换画质（异步）
 *
 * @interface QualityOption
 * - label: 画质标签（如"高清"、"超清"）
 * - value: 画质值（如"720p"、"1080p"）
 * - url: 画质对应的播放地址
 *
 * @interface QualityManagerOptions
 * - playerStore: 播放器 Store
 * - playerContext: 播放器上下文 Ref
 * - pause/play: 播放控制方法
 * - seek: 跳转方法
 *
 * @example
 * ```ts
 * import { QualityManager } from '@/subPackages/JTLive/modules/player/services/quality-manager'
 *
 * const manager = new QualityManager({
 *   playerStore,
 *   playerContext,
 *   pause: () => controller.pause(),
 *   play: () => controller.play(),
 *   seek: (time) => controller.seek(time)
 * })
 *
 * // 设置画质选项
 * manager.setQualityOptions([
 *   { label: '高清', value: '720p', url: 'url1' },
 *   { label: '超清', value: '1080p', url: 'url2' }
 * ])
 *
 * // 切换画质
 * await manager.switchQuality('1080p')
 * ```
 */

import type { Ref } from 'vue'
import { ref } from 'vue'

/**
 * 画质选项
 */
export interface QualityOption {
  label: string
  value: string
  url: string
}

/**
 * 画质管理器选项
 *
 * @description
 * v3.1.0 更新：pause/play/seek 返回 Promise<void>
 */
export interface QualityManagerOptions {
  playerStore: any
  playerContext: Ref<any>
  /** 暂停（v3.1.0: 返回 Promise<void>） */
  pause: () => void | Promise<void>
  /** 播放（v3.1.0: 返回 Promise<void>） */
  play: () => void | Promise<void>
  /** 跳转（v3.1.0: 返回 Promise<void>） */
  seek: (time: number) => void | Promise<void>
}

/**
 * 画质管理器
 */
export class QualityManager {
  private options: QualityManagerOptions
  private currentQuality: Ref<string>
  private qualityOptions: Ref<QualityOption[]>

  constructor(options: QualityManagerOptions) {
    this.options = options
    this.currentQuality = ref('auto')
    this.qualityOptions = ref([])
  }

  /**
   * 设置画质选项
   */
  setQualityOptions(options: QualityOption[]): void {
    this.qualityOptions.value = options
  }

  /**
   * 获取当前画质
   */
  getCurrentQuality(): string {
    return this.currentQuality.value
  }

  /**
   * 切换画质
   *
   * @description
   * v3.1.0 更新：await pause() 确保暂停完成后再切换
   */
  async switchQuality(quality: string): Promise<void> {
    const targetOption = this.qualityOptions.value.find(q => q.value === quality)
    if (!targetOption) {
      console.warn('[QualityManager] 未找到目标画质:', quality)
      return
    }

    try {
      // ✅ v3.1.0: await pause() 确保暂停完成
      await this.options.pause()

      // 更新播放地址
      this.options.playerStore.updatePlaybackUrl(targetOption.url)

      // 恢复播放
      await this.options.play()

      this.currentQuality.value = quality
    }
    catch (error) {
      console.error('[QualityManager] 画质切换失败:', error)
      throw error
    }
  }
}
