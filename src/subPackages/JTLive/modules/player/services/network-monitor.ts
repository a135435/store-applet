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
import { reportViewException } from '../liveMonitor'

/**
 * 网络监控选项
 *
 * @description
 * v3.1.0 更新：onPlay/onPause 支持 Promise 返回值
 */
export interface NetworkMonitorOptions {
  /** 是否正在播放 */
  isPlaying: Ref<boolean>
  /** 是否已初始化 */
  isInitialized: Ref<boolean>
  /** @deprecated 已弃用，使用 onNetworkRecovery 替代（v3.1.0: 支持 Promise） */
  onPlay?: () => void | Promise<void>
  /** @deprecated 已弃用，使用 onNetworkRecovery 替代（v3.1.0: 支持 Promise） */
  onPause?: () => void | Promise<void>
  /** ✅ 统一网络恢复回调：触发页面层统一恢复链路 */
  onNetworkRecovery: () => void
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
  private _boundHandleNetworkChange: ((res: UniApp.OnNetworkStatusChangeSuccess) => void) | null = null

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

    // 监听网络状态变化（保存绑定引用，确保 stop 时能正确移除）
    this._boundHandleNetworkChange = this.handleNetworkChange.bind(this)
    uni.onNetworkStatusChange(this._boundHandleNetworkChange)

    // 获取初始网络状态
    uni.getNetworkType({
      success: (res) => {
        this.networkType.value = res.networkType as NetworkType
        this.lastNetworkType = res.networkType as NetworkType
      },
    })

    if (options.debug) {
    }
  }

  /**
   * 停止监控
   */
  stop(): void {
    this.monitoring.value = false
    this.options = null

    // 移除网络状态监听
    if (this._boundHandleNetworkChange) {
      uni.offNetworkStatusChange(this._boundHandleNetworkChange)
      this._boundHandleNetworkChange = null
    }
  }

  /**
   * 处理网络状态变化
   */
  private handleNetworkChange(res: UniApp.OnNetworkStatusChangeSuccess): void {
    const currentType = res.networkType as NetworkType
    const wasOffline = this.lastNetworkType === 'none'
    const isNowOnline = currentType !== 'none'
    const isNowOffline = currentType === 'none'
    const prevType = this.lastNetworkType

    // 上报网络状态变化（在更新 lastNetworkType 之前）
    try {
      if (isNowOffline) {
        reportViewException('network_offline', `was:${prevType}`)
      } else if (wasOffline && isNowOnline) {
        reportViewException('network_recovery', `to:${currentType}`)
      }
    }
    catch (_e) { /* 上报失败不影响主流程 */ }

    this.networkType.value = currentType
    this.lastNetworkType = currentType

    if (this.options?.debug) {
    }

    // 从离线恢复到在线
    if (wasOffline && isNowOnline) {
      this.handleNetworkRecovery()
    }
  }

  /**
   * 处理网络恢复
   *
   * @description
   * 网络恢复时触发统一恢复链路（resumePageActivities），由页面层统一处理：
   * - 播放恢复（HealthMonitor 状态同步）
   * - 观看计时恢复
   * - 奖励倒计时恢复
   *
   * v3.1.1 修复：放宽触发条件，仅检查 `isInitialized`，不检查 `isPlaying`。
   * 原因：网络断开期间播放器可能已停止，`isPlaying` 为 `false`，
   * 导致网络恢复后不会触发 `onNetworkRecovery`，播放器无法恢复。
   *
   * 这样可以避免网络恢复与页面恢复并发，确保恢复链路串行执行。
   */
  private handleNetworkRecovery(): void {
    if (!this.options) return

    const { isInitialized, onNetworkRecovery, debug } = this.options

    if (debug) {
      console.log('[PlayerNetworkMonitor] 网络恢复，触发统一恢复链路')
    }

    // ✅ v3.1.1 修复：放宽条件，仅检查 isInitialized，不检查 isPlaying
    // 原因：网络断开期间播放器可能已停止，但网络恢复后仍应尝试恢复播放
    if (isInitialized.value) {
      onNetworkRecovery()
    }
  }
}
