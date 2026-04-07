/**
 * 画质管理器
 *
 * @description
 * 管理播放器画质切换
 *
 * @version 1.0.0
 * @date 2026-04-02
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
 */
export interface QualityManagerOptions {
  playerStore: any
  playerContext: Ref<any>
  pause: () => void
  play: () => void
  seek: (time: number) => void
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
   */
  async switchQuality(quality: string): Promise<void> {
    const targetOption = this.qualityOptions.value.find(q => q.value === quality)
    if (!targetOption) {
      console.warn('[QualityManager] 未找到目标画质:', quality)
      return
    }

    try {
      // 暂停当前播放
      this.options.pause()

      // 更新播放地址
      this.options.playerStore.updatePlaybackUrl(targetOption.url)

      // 恢复播放
      await this.options.play()

      this.currentQuality.value = quality
      console.log('[QualityManager] 画质切换成功:', quality)
    }
    catch (error) {
      console.error('[QualityManager] 画质切换失败:', error)
      throw error
    }
  }
}
