/**
 * @module modules/player/services/player-controller
 * @description 播放器控制器
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.1.0
 *
 * @description
 * 提供播放器控制方法，封装 live-player 和 video 播放器的通用控制接口。
 * 支持播放、暂停、停止、跳转、音量、静音、全屏等操作。
 *
 * v1.1.0 变更：play/pause/stop 不再修改 playState，状态由 PlaybackController 统一管理。
 *
 * @class PlayerController
 * - constructor: 构造函数（context, error）
 * - play: 播放（仅控制视频元素）
 * - pause: 暂停（仅控制视频元素）
 * - stop: 停止（仅控制视频元素）
 * - seek: 跳转到指定时间
 * - setVolume: 设置音量
 * - setMute: 设置静音
 * - requestFullScreen: 进入全屏
 * - exitFullScreen: 退出全屏
 */

import type { Ref } from 'vue'
import type { LivePlayerContext, PlayerError } from '../types'

/**
 * 播放器控制器
 *
 * 职责：仅封装 VideoContext/live-player API，不管理 playState。
 * 状态由 PlaybackController 统一管理。
 */
export class PlayerController {
  private context: Ref<LivePlayerContext | null>
  private error: Ref<PlayerError | null>

  constructor(
    context: Ref<LivePlayerContext | null>,
    error: Ref<PlayerError | null>,
  ) {
    this.context = context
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
   * 仅暂停视频元素，不修改 playState。
   * 状态由 PlaybackController 统一管理。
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
   * 仅停止视频元素，不修改 playState。
   * 状态由 PlaybackController 统一管理。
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
