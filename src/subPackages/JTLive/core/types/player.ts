/**
 * @module core/types/player
 * @description 播放器类型定义 - 错误类型、配置选项、状态信息
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 定义播放器模块的核心类型，包括错误类型、配置选项、状态信息等。
 * 与 modules/player/types.ts 互补，提供更底层的类型定义。
 *
 * @features
 * - 错误类型：PlayerError 包含错误码、消息、致命性、播放器类型等
 * - 配置选项：PlayerOptions 包含 ID、地址、模式、自动播放等
 * - 自定义上下文：PlayerCustomContext 用于 H5/APP 端
 * - 时间信息：PlayerTimeInfo 包含当前时间和总时长
 * - 状态信息：PlayerStateInfo 包含完整的状态和播放数据
 *
 * @interface PlayerError
 * - code: 错误码（string | number）
 * - message: 错误消息
 * - errMsg: 详细错误信息（小程序端）
 * - fatal: 是否致命错误
 * - type: 错误类型
 * - playerType: 播放器类型
 * - src: 播放源
 * - error: 原始错误
 *
 * @interface PlayerOptions
 * - id: 播放器 ID
 * - url: 播放地址
 * - mode: 播放模式（'live' | 'video'）
 * - autoPlay: 是否自动播放
 * - enableLivePlayer: 是否启用直播播放器
 * - playerType: 播放器类型
 * - componentInstance: 组件实例（小程序端）
 * - customContext: 自定义上下文（H5/APP端）
 *
 * @interface PlayerStateInfo
 * - state: 播放器状态
 * - isReady/isPlaying/isPaused/isEnded/isError: 状态布尔值
 * - currentTime/duration: 时间信息
 * - muted/volume: 音量信息
 *
 * @example
 * ```ts
 * import { PlayerError, PlayerOptions, PlayerStateInfo } from '@/subPackages/JTLive/core/types/player'
 *
 * // 创建播放器错误
 * const error: PlayerError = {
 *   code: -2301,
 *   message: 'FLV 解析错误',
 *   fatal: true,
 *   playerType: 'live-player'
 * }
 *
 * // 配置播放器选项
 * const options: PlayerOptions = {
 *   id: 'player-1',
 *   url: 'https://example.com/live.flv',
 *   mode: 'live',
 *   autoPlay: true
 * }
 * ```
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
