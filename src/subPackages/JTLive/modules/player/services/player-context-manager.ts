/**
 * @module modules/player/services/player-context-manager
 * @description 播放器上下文管理器
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 管理播放器上下文和生命周期，提供播放器实例的创建、切换、销毁等功能。
 * 支持 live-player 和 video 两种播放器类型的统一管理。
 *
 * @features
 * - 上下文管理：playerContext Ref 管理
 * - 播放器 ID：playerId 管理
 * - 播放器类型：playerType 管理（live-player/video）
 * - 初始化状态：isInitialized 标记
 * - 自定义上下文：customContext 支持
 * - 默认上下文：createDefaultContext 方法
 * - 类型切换：switchPlayerType 方法
 * - 类型检测：shouldSwitchPlayerType 方法
 * - 上下文更新：updatePlayerContext 方法
 * - 重置销毁：reset/destroy 方法
 *
 * @class PlayerContextManager
 * - constructor: 构造函数（playerStore）
 * - initialize: 初始化播放器（PlayerInitOptions）
 * - createDefaultContext: 创建默认上下文
 * - updatePlayerContext: 更新播放器上下文
 * - shouldSwitchPlayerType: 检查是否需要切换类型
 * - switchPlayerType: 切换播放器类型
 * - reset: 重置上下文
 * - destroy: 销毁上下文
 *
 * @interface PlayerInitOptions
 * - id: 播放器 ID
 * - url: 播放地址
 * - mode: 播放模式
 * - autoPlay: 是否自动播放
 * - enableLivePlayer: 是否启用 live-player
 * - playerType: 播放器类型
 * - customContext: 自定义上下文
 */

import type { Ref } from 'vue'
import { ref } from 'vue'
import type { PlayerConfig, PlayerState, PlayerError, LivePlayerContext } from '../types'
import { PlayerStatus, PlayerType } from '../types'
import type { usePlayerStore } from '../store'

/**
 * 播放器初始化选项
 */
export interface PlayerInitOptions {
  /** 播放器 ID */
  id: string
  /** 播放地址 */
  url: string
  /** 播放模式 */
  mode?: 'live' | 'rtc' | 'video'
  /** 是否自动播放 */
  autoPlay?: boolean
  /** 是否启用 live-player */
  enableLivePlayer?: boolean
  /** 播放器类型 */
  playerType?: 'live-player' | 'video'
  /** 自定义上下文 */
  customContext?: Partial<LivePlayerContext>
  /** 组件实例（小程序端） */
  componentInstance?: any
}

/**
 * 播放器上下文管理器
 */
export class PlayerContextManager {
  public playerId: Ref<string>
  public playerType: Ref<'live-player' | 'video'>
  public playerContext: Ref<LivePlayerContext | null>
  public isInitialized: Ref<boolean>

  private playerStore: any
  private customContext: Partial<LivePlayerContext> | null = null

  constructor(playerStore: any) {
    this.playerId = ref('')
    this.playerType = ref('live-player')
    this.playerContext = ref(null)
    this.isInitialized = ref(false)
    this.playerStore = playerStore
  }

  /**
   * 初始化播放器
   */
  async initialize(options: PlayerInitOptions): Promise<void> {
    this.playerId.value = options.id
    this.playerType.value = options.playerType || 'live-player'
    this.customContext = options.customContext || null

    // 使用自定义上下文或创建默认上下文
    if (this.customContext) {
      this.playerContext.value = this.customContext as LivePlayerContext
    }
    else {
      this.playerContext.value = this.createDefaultContext()
    }

    this.isInitialized.value = true
    console.log('[PlayerContextManager] 初始化完成')
  }

  /**
   * 创建默认播放器上下文
   */
  private createDefaultContext(): LivePlayerContext {
    return {
      play: () => Promise.resolve(),
      pause: () => {},
      stop: () => {},
      seek: () => {},
      requestFullScreen: () => Promise.resolve(),
      exitFullScreen: () => Promise.resolve(),
      exitPictureInPicture: () => {},
      snapshot: () => Promise.resolve(''),
      mute: () => {},
      setVolume: () => {},
    }
  }

  /**
   * 更新播放器上下文
   */
  updatePlayerContext(type: PlayerType): void {
    this.playerType.value = type === PlayerType.LIVE_PLAYER ? 'live-player' : 'video'
  }

  /**
   * 检查是否需要切换播放器类型
   */
  shouldSwitchPlayerType(url: string): boolean {
    // 检查 URL 格式判断是否需要切换
    const isM3U8 = url.includes('.m3u8')
    const isFLV = url.includes('.flv')

    if (isM3U8 && this.playerType.value === 'live-player') {
      return true
    }

    if (isFLV && this.playerType.value === 'video') {
      return true
    }

    return false
  }

  /**
   * 切换播放器类型
   */
  async switchPlayerType(url: string): Promise<'live-player' | 'video'> {
    const isM3U8 = url.includes('.m3u8')

    if (isM3U8) {
      this.playerType.value = 'video'
    }
    else {
      this.playerType.value = 'live-player'
    }

    return this.playerType.value
  }

  /**
   * 重置上下文
   */
  reset(): void {
    this.playerContext.value = null
    this.isInitialized.value = false
  }

  /**
   * 销毁上下文
   */
  destroy(): void {
    this.reset()
    console.log('[PlayerContextManager] 已销毁')
  }
}
