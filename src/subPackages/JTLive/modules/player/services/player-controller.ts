/**
 * 播放器控制器
 *
 * @description
 * 提供播放器控制方法
 *
 * @version 1.0.0
 * @date 2026-04-02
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
      console.warn('[PlayerController] 播放器未初始化')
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
   */
  pause(): void {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return
    }

    try {
      this.context.value.pause()
      this.playerStore.updatePlayState(PlayerStatus.PAUSED)
    }
    catch (err) {
      console.error('[PlayerController] 暂停失败:', err)
    }
  }

  /**
   * 停止
   */
  stop(): void {
    if (!this.context.value) {
      console.warn('[PlayerController] 播放器未初始化')
      return
    }

    try {
      this.context.value.stop()
      this.playerStore.updatePlayState(PlayerStatus.IDLE)
    }
    catch (err) {
      console.error('[PlayerController] 停止失败:', err)
    }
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
