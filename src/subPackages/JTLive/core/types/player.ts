/**
 * @module core/types/player
 * @description 播放器类型定义
 * @date 2026-04-02
 */

import type { PlayerType, PlayerState } from '../constants/player'

/**
 * 播放器错误类型
 */
export interface PlayerError {
  /** 错误码 */
  code: string | number
  /** 错误消息 */
  message: string
  /** 详细错误信息（小程序端） */
  errMsg?: string
  /** 是否致命错误 */
  fatal?: boolean
  /** 错误类型 */
  type?: string
  /** 播放器类型 */
  playerType?: PlayerType | 'live-player' | 'video'
  /** 播放源 */
  src?: string
  /** 原始错误 */
  error?: any
}

/**
 * 播放器配置选项
 */
export interface PlayerOptions {
  /** 播放器 ID */
  id: string
  /** 播放地址 */
  url: string
  /** 播放模式: live 或 video */
  mode: 'live' | 'video'
  /** 是否自动播放 */
  autoPlay?: boolean
  /** 是否启用直播播放器 */
  enableLivePlayer?: boolean
  /** 播放器类型 */
  playerType?: PlayerType | 'live-player' | 'video'
  /** 组件实例（小程序端） */
  componentInstance?: any
  /** 自定义上下文（H5/APP端） */
  customContext?: PlayerCustomContext
}

/**
 * 自定义播放器上下文（H5/APP端）
 */
export interface PlayerCustomContext {
  /** 播放 */
  play: (options?: { success?: () => void; fail?: (err: any) => void }) => void
  /** 暂停 */
  pause: (options?: { success?: () => void; fail?: (err: any) => void }) => void
  /** 停止 */
  stop: (options?: { success?: () => void; fail?: (err: any) => void }) => void
  /** 跳转 */
  seek: (position: number, options?: { success?: () => void; fail?: (err: any) => void }) => void
  /** 设置音量 */
  setVolume: (volume: number) => void
  /** 设置静音 */
  mute: (options?: { muted?: boolean; success?: () => void; fail?: (err: any) => void }) => void
  /** 请求全屏 */
  requestFullScreen: (options?: { success?: () => void; fail?: (err: any) => void }) => void
  /** 退出全屏 */
  exitFullScreen: (options?: { success?: () => void; fail?: (err: any) => void }) => void
  /** 截图（可选） */
  snapshot?: (options?: { success?: () => void; fail?: (err: any) => void }) => void
  /** 销毁（可选） */
  destroy?: () => void
}

/**
 * 播放器时间信息
 */
export interface PlayerTimeInfo {
  /** 当前播放时间 */
  currentTime: number
  /** 总时长 */
  duration: number
}

/**
 * 播放器状态信息
 */
export interface PlayerStateInfo {
  /** 播放器状态 */
  state: PlayerState
  /** 是否就绪 */
  isReady: boolean
  /** 是否播放中 */
  isPlaying: boolean
  /** 是否暂停 */
  isPaused: boolean
  /** 是否结束 */
  isEnded: boolean
  /** 是否错误 */
  isError: boolean
  /** 当前时间 */
  currentTime: number
  /** 总时长 */
  duration: number
  /** 是否静音 */
  muted: boolean
  /** 音量 */
  volume: number
}
