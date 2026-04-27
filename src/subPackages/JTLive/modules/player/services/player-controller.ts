/**
 * @module modules/player/services/player-controller
 * @description 播放器控制器
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 提供播放器控制方法，封装 live-player 和 video 播放器的通用控制接口。
 * 支持播放、暂停、停止、跳转、音量、静音、全屏等操作。
 *
 * @features
 * - 播放控制：play/pause/stop 方法
 * - 跳转功能：seek 方法支持跳转到指定时间点
 * - 音量控制：setVolume 方法设置播放音量
 * - 静音控制：setMute 方法设置静音状态
 * - 全屏控制：requestFullScreen/exitFullScreen 方法
 * - 状态同步：操作成功后同步更新 PlayerStore 状态
 * - 错误处理：捕获并记录操作错误
 * - 未初始化检测：播放器未初始化时的安全处理
 *
 * @class PlayerController
 * - constructor: 构造函数（context, playerStore, error）
 * - play: 播放
 * - pause: 暂停
 * - stop: 停止
 * - seek: 跳转到指定时间
 * - setVolume: 设置音量
 * - setMute: 设置静音
 * - requestFullScreen: 进入全屏
 * - exitFullScreen: 退出全屏
 */

import type { Ref } from 'vue'
import type { IPlayerStore, LivePlayerContext, PlayerError } from '../types'
import { PlayerStatus } from '../types'

/**
 * 播放器控制器
 */
export class PlayerController {
  private context: Ref<LivePlayerContext | null>
  private playerStore: IPlayerStore
  private error: Ref<PlayerError | null>

  constructor(
    context: Ref<LivePlayerContext | null>,
    playerStore: IPlayerStore,
    error: Ref<PlayerError | null>,
  ) {
    this.context = context
    this.playerStore = playerStore
    this.error = error
  }

  /**
   * 播放
   */
  async play(): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化，无法播放')
      return
    }

    try {
      await this.context.value.play()
      this.playerStore.updatePlayState(PlayerStatus.PLAYING)
      this.error.value = null
    }
    catch (err) {
      console.error('[PlayerController] 播放失败:', err)
      throw err
    }
  }

  /**
   * 暂停
   *
   * @description
   * v3.1.0 更新：将回调风格 API 封装为 Promise<void>
   * uni-app VideoContext.pause() 是回调风格，需要转换为 Promise
   */
  pause(): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return Promise.resolve()
    }

    return new Promise<void>((resolve, reject) => {
      try {
        this.context.value!.pause({
          success: () => {
            this.playerStore.updatePlayState(PlayerStatus.PAUSED)
            resolve()
          },
          fail: (err: PlayerError) => {
            console.error('[PlayerController] 暂停失败:', err)
            reject(err)
          }
        })
      } catch (err) {
        console.error('[PlayerController] 暂停异常:', err)
        reject(err)
      }
    })
  }

  /**
   * 停止
   *
   * @description
   * v3.1.0 更新：将回调风格 API 封装为 Promise<void>
   * uni-app VideoContext.stop() 是回调风格，需要转换为 Promise
   */
  stop(): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return Promise.resolve()
    }

    return new Promise<void>((resolve, reject) => {
      try {
        this.context.value!.stop({
          success: () => {
            this.playerStore.updatePlayState(PlayerStatus.IDLE)
            resolve()
          },
          fail: (err: PlayerError) => {
            console.error('[PlayerController] 停止失败:', err)
            reject(err)
          }
        })
      } catch (err) {
        console.error('[PlayerController] 停止异常:', err)
        reject(err)
      }
    })
  }

  /**
   * 跳转
   */
  async seek(time: number): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return
    }

    try {
      await this.context.value.seek(time)
    }
    catch (err) {
      console.error('[PlayerController] 跳转失败:', err)
      throw err
    }
  }

  /**
   * 设置音量
   */
  async setVolume(volume: number): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return
    }

    try {
      this.context.value.setVolume?.(volume)
    }
    catch (err) {
      console.error('[PlayerController] 设置音量失败:', err)
    }
  }

  /**
   * 设置静音
   */
  async setMute(muted: boolean): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return
    }

    try {
      this.context.value.mute?.({ muted })
    }
    catch (err) {
      console.error('[PlayerController] 设置静音失败:', err)
    }
  }

  /**
   * 进入全屏
   */
  async requestFullScreen(): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return
    }

    try {
      await this.context.value.requestFullScreen()
    }
    catch (err) {
      console.error('[PlayerController] 进入全屏失败:', err)
    }
  }

  /**
   * 退出全屏
   */
  async exitFullScreen(): Promise<void> {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return
    }

    try {
      await this.context.value.exitFullScreen()
    }
    catch (err) {
      console.error('[PlayerController] 退出全屏失败:', err)
    }
  }
}
