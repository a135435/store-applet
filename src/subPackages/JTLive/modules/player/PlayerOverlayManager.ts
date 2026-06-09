/**
 * @module modules/player/PlayerOverlayManager
 * @description 播放器错误/恢复覆盖层统一管理
 * @date 2026-05-24
 *
 * 消除双覆盖层系统（legacy UI overlay + runtime m3u8 overlay），
 * 以 playerStore.playState 作为覆盖层状态的唯一数据源。
 */

import { type PlayerStatus } from './types'

// ============================================
// 类型
// ============================================

export type PlayerOverlayMode = 'none' | 'stream_pending' | 'recovering' | 'fatal'

export interface OverlayCallbacks {
  showUI: (message: string) => void
  hideUI: (options?: { skipPlayStateReset?: boolean }) => void
  setMessage: (message: string) => void
}

// ============================================
// PlayerOverlayManager
// ============================================

export class PlayerOverlayManager {
  private callbacks: OverlayCallbacks
  private _hasShownError = false
  private _pendingMessage = ''
  private _isRefreshing = false

  constructor(callbacks: OverlayCallbacks) {
    this.callbacks = callbacks
  }

  // ============================================
  // 覆盖层模式（派生自 playState）
  // ============================================

  resolveMode(playState: PlayerStatus): PlayerOverlayMode {
    switch (playState) {
      case 'loading':
        return 'stream_pending'
      case 'retrying':
        return 'recovering'
      case 'error':
        return 'fatal'
      default:
        return 'none'
    }
  }

  get visible(): boolean {
    return this._hasShownError || this._pendingMessage !== ''
  }

  get mode(): PlayerOverlayMode {
    // 由调用方通过 resolveMode(playState) 获取
    // 这里返回缓存状态
    return this._hasShownError ? 'fatal' : 'none'
  }

  get message(): string {
    return this._pendingMessage
  }

  get hasShownError(): boolean {
    return this._hasShownError
  }

  // ============================================
  // 显示操作
  // ============================================

  showError(message: string): void {
    const finalMessage = this.resolveMessage('fatal', message)
    this._pendingMessage = finalMessage
    this._hasShownError = true
    this.callbacks.setMessage(finalMessage)
    this.callbacks.showUI(finalMessage)
  }

  showRecovering(message?: string): void {
    const finalMessage = this.resolveMessage('recovering', message)
    this._pendingMessage = finalMessage
    this.callbacks.setMessage(finalMessage)
  }

  showStreamPending(message?: string): void {
    const finalMessage = this.resolveMessage('stream_pending', message)
    this._pendingMessage = finalMessage
    this.callbacks.setMessage(finalMessage)
  }

  // ============================================
  // 隐藏操作
  // ============================================

  hide(options?: {
    skipPlayStateReset?: boolean
  }): void {
    if (!this._hasShownError && !this._pendingMessage) return

    this._pendingMessage = ''
    this._hasShownError = false
    this.callbacks.hideUI({ skipPlayStateReset: options?.skipPlayStateReset })
  }

  // ============================================
  // 状态管理
  // ============================================

  setRefreshing(value: boolean): void {
    this._isRefreshing = value
  }

  get isRefreshing(): boolean {
    return this._isRefreshing
  }

  reset(): void {
    this._pendingMessage = ''
    this._hasShownError = false
    this._isRefreshing = false
  }

  // ============================================
  // 内部方法
  // ============================================

  private resolveMessage(mode: PlayerOverlayMode, message?: string): string {
    const trimmed = String(message || '').trim()
    if (trimmed) return trimmed

    switch (mode) {
      case 'stream_pending':
      case 'recovering':
        return '直播连接中，请稍候'
      case 'fatal':
        return '直播连接失败，请点击重试'
      default:
        return ''
    }
  }
}
