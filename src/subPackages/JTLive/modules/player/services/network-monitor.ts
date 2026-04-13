/**
 * @module modules/player/services/network-monitor
 * @description 播放器网络监控器
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 监控网络状态并在网络恢复时自动重连播放器。
 * 用于处理直播播放过程中的网络波动和断网恢复场景。
 *
 * @features
 * - 网络监听：监听 uni.onNetworkStatusChange 事件
 * - 状态追踪：记录当前网络类型（wifi/cellular/none/unknown）
 * - 断网检测：检测从在线到离线的状态变化
 * - 自动重连：网络恢复后自动恢复播放
 * - 调试模式：可选的调试日志输出
 *
 * @class PlayerNetworkMonitor
 * - start: 开始监控网络状态
 * - stop: 停止监控并清理监听器
 * - handleNetworkChange: 处理网络状态变化
 * - handleNetworkRecovery: 处理网络恢复并重连
 *
 * @config NetworkMonitorOptions
 * - isPlaying: 是否正在播放（Ref<boolean>）
 * - isInitialized: 是否已初始化（Ref<boolean>）
 * - onPlay: 播放回调函数
 * - onPause: 暂停回调函数
 * - debug: 是否启用调试模式
 */

import type { Ref } from 'vue'
import { ref } from 'vue'

/**
 * 网络监控选项
 */
export interface NetworkMonitorOptions {
  /** 是否正在播放 */
  isPlaying: Ref<boolean>
  /** 是否已初始化 */
  isInitialized: Ref<boolean>
  /** 播放回调 */
  onPlay: () => void
  /** 暂停回调 */
  onPause: () => void
  /** 调试模式 */
  debug?: boolean
}

/**
 * 网络状态
 */
export type NetworkType = 'wifi' | 'cellular' | 'none' | 'unknown'

/**
 * 网络监控器
 */
export class PlayerNetworkMonitor {
  public monitoring: Ref<boolean>
  public networkType: Ref<NetworkType>

  private options: NetworkMonitorOptions | null = null
  private lastNetworkType: NetworkType = 'unknown'

  constructor() {
    this.monitoring = ref(false)
    this.networkType = ref('unknown')
  }

  /**
   * 开始监控
   */
  start(options: NetworkMonitorOptions): void {
    this.options = options
    this.monitoring.value = true

    // 监听网络状态变化
    uni.onNetworkStatusChange(this.handleNetworkChange.bind(this))

    // 获取初始网络状态
    uni.getNetworkType({
      success: (res) => {
        this.networkType.value = res.networkType as NetworkType
        this.lastNetworkType = res.networkType as NetworkType
      },
    })

    if (options.debug) {
      console.log('[NetworkMonitor] 开始监控')
    }
  }

  /**
   * 停止监控
   */
  stop(): void {
    this.monitoring.value = false
    this.options = null

    // 移除网络状态监听
    uni.offNetworkStatusChange(this.handleNetworkChange.bind(this))
  }

  /**
   * 处理网络状态变化
   */
  private handleNetworkChange(res: UniApp.OnNetworkStatusChangeSuccess): void {
    const currentType = res.networkType as NetworkType
    const wasOffline = this.lastNetworkType === 'none'
    const isNowOnline = currentType !== 'none'

    this.networkType.value = currentType
    this.lastNetworkType = currentType

    if (this.options?.debug) {
      console.log('[NetworkMonitor] 网络状态变化:', {
        from: this.lastNetworkType,
        to: currentType,
        isConnected: res.isConnected,
      })
    }

    // 从离线恢复到在线
    if (wasOffline && isNowOnline) {
      this.handleNetworkRecovery()
    }
  }

  /**
   * 处理网络恢复
   */
  private handleNetworkRecovery(): void {
    if (!this.options) return

    const { isPlaying, isInitialized, onPlay, onPause, debug } = this.options

    if (debug) {
      console.log('[NetworkMonitor] 网络恢复，尝试重连')
    }

    // 如果播放器已初始化且之前在播放，尝试恢复播放
    if (isInitialized.value && isPlaying.value) {
      onPause() // 先暂停
      setTimeout(() => {
        onPlay() // 重新播放
      }, 500)
    }
  }
}
