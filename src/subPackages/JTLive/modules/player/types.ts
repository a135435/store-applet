/**
 * @module modules/player/types
 * @description 播放器模块类型定义
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 播放器模块的类型定义文件，包含播放器相关的所有类型、枚举、接口定义。
 * 支持 live-player 和 video 两种播放器类型。
 *
 * @features
 * - 播放器枚举：PlayerType/PlayerStatus/PlayerEvent/MediaType/PlayerStreamFormat
 * - 播放器接口：IPlayer/LivePlayerContext/IPlayerStore
 * - 配置类型：PlayerConfig/PlayerInitOptions/UsePlayerOptions
 * - 状态类型：PlayerState/PlayerError/PlayerErrorContext
 * - Hook 返回值：BasePlayerHookReturn/UsePlayerContext/UsePlayerReturn
 * - 进度类型：PlaybackProgress/PlaybackProgressOptions
 * - URL 类型：ParsedUrl/CapabilityDetectionResult
 * - 其他类型：PlayState/PlayMode/PlayerCustomProps/PlayerEventData
 *
 * @enums
 * - PlayerType: 播放器类型（VIDEO/LIVE_PLAYER）
 * - PlayerStatus: 播放状态（IDLE/LOADING/PLAYING/PAUSED/ENDED/ERROR）
 * - PlayerEvent: 播放器事件（READY/PLAY/PAUSE/ENDED/ERROR等）
 * - MediaType: 媒体类型（VOD/LIVE/LIVE_PLAYBACK）
 * - PlayerStreamFormat: 直播流格式（FLV/HLS/RTM_SDP）
 *
 * @interfaces
 * - IPlayer: 播放器统一接口
 * - LivePlayerContext: uni-app 播放器上下文
 * - PlayerConfig: 播放器配置
 * - PlayerInitOptions: 初始化选项
 * - PlayerState: 播放器状态
 * - PlayerError: 播放器错误
 * - BasePlayerHookReturn: Hook 基础返回值
 *-->

/**
 * 播放器类型枚举
 */
export enum PlayerType {
  /** 普通 video 播放器 */
  VIDEO = 'video',
  /** 微信 live-player 播放器 */
  LIVE_PLAYER = 'live-player',
}

/**
 * 播放器自定义属性类型
 * 用于扩展播放器配置，支持厂商特定的属性
 */
export interface PlayerCustomProps {
  /** 厂商特定配置 */
  [key: string]: string | number | boolean | undefined
}

/**
 * 媒体类型枚举
 */
export enum MediaType {
  /** 点播（录播） */
  VOD = 'vod',
  /** 直播 */
  LIVE = 'live',
  /** 直播回放 */
  LIVE_PLAYBACK = 'live-playback',
}

/**
 * 播放器状态枚举
 */
export enum PlayerStatus {
  /** 空闲 */
  IDLE = 'idle',
  /** 加载中 */
  LOADING = 'loading',
  /** 准备就绪 */
  READY = 'ready',
  /** 播放中 */
  PLAYING = 'playing',
  /** 暂停 */
  PAUSED = 'paused',
  /** 缓冲中（替代原 healthState.degraded + runtimeState.buffering） */
  BUFFERING = 'buffering',
  /** 重试中（替代原 healthState.recovering + runtimeState.retrying） */
  RETRYING = 'retrying',
  /** 播放结束 */
  ENDED = 'ended',
  /** 错误/失败（替代原 healthState.fatal + runtimeState.failed） */
  ERROR = 'error',
}

/**
 * 播放状态类型别名
 * 兼容旧代码中的 PlayState 类型
 */
export type PlayState = PlayerStatus

/**
 * 判断播放状态是否属于"正常播放"范畴
 * playing / buffering 都属于正常播放（buffering 是暂时的缓冲波动）
 */
export function isPlaybackNormalState(state: PlayState): boolean {
  return state === PlayerStatus.PLAYING || state === PlayerStatus.BUFFERING
}

/**
 * 判断播放器是否仍处于“有效播放链路”中。
 *
 * @description
 * 用于恢复流程/播放器链路判定：
 * - loading：正在建链或重载后等待起播
 * - playing：稳定播放中
 * - buffering：播放中短暂卡顿
 * - retrying：正在静默恢复
 */
export function isPlaybackStateActive(state: PlayState): boolean {
  return state === PlayerStatus.LOADING
    || state === PlayerStatus.PLAYING
    || state === PlayerStatus.BUFFERING
    || state === PlayerStatus.RETRYING
}

/**
 * 判断播放器是否处于“业务可认为已恢复/已确认”的状态。
 *
 * @description
 * 用于观看计时、奖励恢复、会话确认等业务判定：
 * - playing：稳定播放
 * - buffering：稳定播放后的短暂波动
 */
export function isPlaybackStateConfirmed(state: PlayState): boolean {
  return state === PlayerStatus.PLAYING || state === PlayerStatus.BUFFERING
}

/**
 * 播放模式类型
 *
 * @description
 * 统一播放模式类型定义，兼容多种来源：
 * - live-player 专用：RTC, live, HD
 * - video 组件通用：rtc, video, flv, hls, webrtc
 *
 * @note v2.1.5 修复：添加 'live' | 'HD' | 'hd' 以兼容 PlayerInitOptions.mode
 */
export type PlayMode = 'rtc' | 'video' | 'flv' | 'hls' | 'webrtc' | 'live' | 'HD' | 'hd'

/**
 * 播放器事件枚举
 */
export enum PlayerEvent {
  /** 准备就绪 */
  READY = 'ready',
  /** 播放 */
  PLAY = 'play',
  /** 暂停 */
  PAUSE = 'pause',
  /** 播放结束 */
  ENDED = 'ended',
  /** 错误 */
  ERROR = 'error',
  /** 时间更新 */
  TIME_UPDATE = 'timeupdate',
  /** 进度更新 */
  PROGRESS = 'progress',
  /** 缓冲 */
  BUFFER = 'buffer',
  /** 全屏切换 */
  FULLSCREEN_CHANGE = 'fullscreenchange',
  /** 网络状态 */
  NET_STATUS = 'netstatus',
  /** 时长变化 */
  DURATION_CHANGE = 'durationchange',
}

/**
 * 播放器配置接口
 */
export interface PlayerConfig {
  /** 播放器类型（可选，不传则自动检测） */
  type?: PlayerType
  /** 媒体类型 */
  mediaType: MediaType
  /** 媒体地址 */
  src: string
  /** 是否自动播放 */
  autoplay?: boolean
  /** 是否静音 */
  muted?: boolean
  /** 音量 (0-1) */
  volume?: number
  /** 开始播放时间（点播专用） */
  startTime?: number
  /** 组件 ID（必填，用于获取上下文） */
  playerId: string
  /** 是否显示控制条 */
  controls?: boolean
  /** 是否显示播放按钮 */
  showPlayBtn?: boolean
  /** 是否显示全屏按钮 */
  showFullscreenBtn?: boolean
  /** 视频填充模式 */
  objectFit?: 'contain' | 'fillCrop' | 'fill'
  /** 直播模式（live-player 专用） */
  mode?: 'RTC' | 'live' | 'HD'
  /** 画面方向 */
  orientation?: 'vertical' | 'horizontal'
  /** 是否自动全屏 */
  autopause?: boolean
  /** 背景颜色 */
  backgroundColor?: string
  /** 自定义属性（厂商特定配置） */
  customProps?: PlayerCustomProps
}

/**
 * 播放器状态接口
 */
export interface PlayerState {
  /** 当前状态 */
  status: PlayerStatus
  /** 当前播放时间（秒） */
  currentTime: number
  /** 总时长（秒） */
  duration: number
  /** 音量 (0-1) */
  volume: number
  /** 是否静音 */
  muted: boolean
  /** 是否全屏 */
  fullscreen: boolean
  /** 错误信息 */
  error: PlayerError | null
  /** 播放器类型 */
  playerType: PlayerType | null
  /** 是否已准备就绪 */
  isReady: boolean
  /** 是否正在播放 */
  isPlaying: boolean
}

/**
 * 播放器事件数据接口
 * 播放器事件的通用数据结构
 */
export interface PlayerEventData {
  /** 事件类型 */
  type?: string
  /** 时间戳 */
  timestamp?: number
  /** 详细数据 */
  detail?: unknown
  /** 其他数据 */
  [key: string]: unknown
}

/**
 * 播放器事件回调函数类型
 */
export type PlayerEventHandler = (data?: PlayerEventData) => void

/**
 * 播放器统一接口
 */
export interface IPlayer {
  /** 播放 */
  play: () => Promise<void>
  /** 暂停 */
  pause: () => Promise<void>
  /** 停止 */
  stop: () => Promise<void>
  /** 跳转 */
  seek: (time: number) => Promise<void>
  /** 设置音量 */
  setVolume: (volume: number) => void
  /** 设置静音 */
  setMute: (muted: boolean) => void
  /** 进入全屏 */
  requestFullScreen: () => void
  /** 退出全屏 */
  exitFullScreen: () => void
  /** 截图（live-player 专用） */
  snapshot: () => Promise<string>
  /** 绑定事件 */
  on: (event: PlayerEvent | string, callback: PlayerEventHandler) => void
  /** 解绑事件 */
  off: (event: PlayerEvent | string, callback?: PlayerEventHandler) => void
  /** 获取状态 */
  getState: () => PlayerState
  /** 销毁 */
  destroy: () => void
}

/**
 * 播放器错误上下文接口
 */
export interface PlayerErrorContext {
  /** 媒体地址 */
  src?: string
  /** 播放器 ID */
  playerId?: string
  /** 播放器类型 */
  playerType?: 'live-player' | 'video' | PlayerType
  /** 错误时间戳 */
  timestamp?: number
  /** 用户 ID */
  userId?: string
  /** 课程 ID */
  courseId?: string
  /** 其他上下文信息 */
  [key: string]: unknown
}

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
 * 播放器错误类型
 */
export interface PlayerError {
  /** 错误代码 */
  code: string | number
  /** 错误消息 */
  message?: string
  /** 详细错误信息（小程序端） */
  errMsg?: string
  /** 是否致命错误 */
  fatal?: boolean
  /** 错误类型 */
  type?: string
  /** 错误详情 */
  details?: string
  /** 播放器类型 */
  playerType?: 'live-player' | 'video' | PlayerType
  /** 播放源 */
  src?: string
  /** 错误上下文 */
  context?: PlayerErrorContext
  /** 原始错误 */
  error?: any
}

/**
 * 解析后的URL信息
 */
export interface ParsedUrl {
  /** 完整URL */
  url: string
  /** 协议 */
  protocol: string
  /** 是否为HTTPS */
  isHttps: boolean
  /** 是否为直播流 */
  isLiveStream: boolean
  /** 文件扩展名 */
  extension?: string
}

/**
 * 能力检测结果
 */
export interface CapabilityDetectionResult {
  /** 是否支持 LivePlayer */
  supportsLivePlayer: boolean
  /** 是否支持 Video */
  supportsVideo: boolean
  /** 推荐的播放器类型 */
  recommendedPlayerType: 'live-player' | 'video'
  /** 原因说明 */
  reason?: string
  /** 是否需要降级（从 LivePlayer 降到 Video） */
  needsDowngrade: boolean
}

/**
 * 播放器上下文接口（usePlayer 返回值）
 */
export interface UsePlayerContext {
  /** 是否已准备就绪 */
  isReady: Ref<boolean>
  /** 是否正在播放 */
  isPlaying: Ref<boolean>
  /** 当前播放时间（秒） */
  currentTime: Ref<number>
  /** 总时长（秒） */
  duration: Ref<number>
  /** 错误信息 */
  error: Ref<PlayerError | null>
  /** 初始化播放器 */
  initPlayer: () => Promise<void>
  /** 播放 */
  play: () => Promise<void>
  /** 暂停 */
  pause: () => Promise<void>
  /** 停止 */
  stop: () => Promise<void>
  /** 跳转到指定时间 */
  seek: (time: number) => Promise<void>
  /** 设置音量 */
  setVolume: (volume: number) => Promise<void>
  /** 设置静音 */
  setMute: (muted: boolean) => Promise<void>
  /** 进入全屏 */
  requestFullScreen: () => Promise<void>
  /** 退出全屏 */
  exitFullScreen: () => Promise<void>
  /** 截图（仅 live-player） */
  snapshot: () => Promise<string>
  /** 获取播放器状态 */
  getStatus: () => PlayerState
  /** 销毁播放器 */
  destroy: () => void
  /** 检测播放器能力 */
  detectPlayerCapability: () => Promise<CapabilityDetectionResult>
  /** 清除能力检测缓存 */
  clearCapabilityDetectionCache: () => void
  /** 获取降级警告 */
  getDowngradeWarning: (capability: CapabilityDetectionResult, url?: string) => string | null
}

/**
 * 播放器 Hook 基础返回值
 *
 * @description
 * v0.2.0 新增：提取 usePlayer 和 useRoomPlayer 的公共接口
 * 避免跨文件重复代码
 * v0.3.0 更新：移除未使用的清晰度、进度、时长相关字段（直播场景不需要）
 */
export interface BasePlayerHookReturn {
  // ==================== 状态 ====================
  /** 播放器 ID */
  playerId: Ref<string>
  /** 播放器类型 */
  playerType: Ref<PlayerType>
  /** 播放状态 */
  playState: Ref<PlayState>
  /** 是否已就绪 */
  isReady: Ref<boolean>
  /** 是否播放中 */
  isPlaying: Ref<boolean>
  /** 是否已初始化 */
  isInitialized: Ref<boolean>
  /** 播放地址 */
  playbackUrl: Ref<string>
  /** 错误信息 */
  error: Ref<PlayerError | null>

  // ==================== 方法 ====================
  /** 初始化播放器 */
  initialize: (options: PlayerInitOptions) => Promise<void>
  /** 播放 */
  play: () => Promise<void>
  /** 暂停
   *
   * @description
   * v3.1.0 更新：返回 Promise<void> 以支持 .catch() 错误处理
   */
  pause: () => Promise<void>
  /** 停止
   *
   * @description
   * v3.1.0 更新：返回 Promise<void> 以支持 .catch() 错误处理
   */
  stop: () => Promise<void>
  /** 跳转 */
  seek: (time: number) => Promise<void>
  /** 重试 */
  retry: () => Promise<void>
  /** 销毁 */
  destroy: () => void

  // ==================== 优化方法 (v0.2.0) ====================
  /** ✨ 快速切换播放源 */
  quickSwitch: (url: string, autoPlay?: boolean) => Promise<void>
}

/**
 * usePlayer Hook 选项
 */
export interface UsePlayerOptions {
  /** 播放器 ID */
  id?: string
  /** 媒体地址 */
  src: string
  /** 播放器类型 */
  type?: PlayerType
  /** 媒体类型 */
  mediaType?: MediaType
  /** 是否自动播放 */
  autoplay?: boolean
  /** 是否静音 */
  muted?: boolean
  /** 是否显示控件 */
  showControls?: boolean
  /** 是否调试模式 */
  debug?: boolean
  /** 是否启用自动降级（LivePlayer 不可用时自动降级到 Video） */
  enableAutoDowngrade?: boolean
  /** 是否禁用能力检测（强制使用指定的播放器类型） */
  disableCapabilityDetection?: boolean
  /** 重试次数（初始化失败时自动重试） */
  retryCount?: number
  /** 重试间隔（毫秒） */
  retryInterval?: number
  /** 是否启用重试 */
  enableRetry?: boolean
  /** 播放器事件回调 */
  /** 播放回调 */
  onPlay?: () => void
  /** 暂停回调 */
  onPause?: () => void
  /** 播放结束回调 */
  onEnded?: () => void
  /** 错误回调 */
  onError?: (error: PlayerError | Error) => void
  /** 时间更新回调 */
  onTimeUpdate?: (currentTime: number, duration: number) => void
  /** 全屏切换回调 */
  onFullscreenChange?: (fullScreen: boolean) => void
  /** 播放器降级回调 */
  onDowngrade?: (result: CapabilityDetectionResult) => void
  /** 重试回调 */
  onRetry?: (attempt: number, maxRetries: number) => void
}

/**
 * 播放进度数据结构
 */
export interface PlaybackProgress {
  /** 课程ID */
  courseId: string
  /** 用户ID */
  memberId: string
  /** 当前播放时间（秒） */
  currentTime: number
  /** 总时长（秒） */
  duration: number
  /** 最后观看时间戳 */
  lastWatchTime: number
  /** 是否已看完 */
  completed: boolean
}

/**
 * 播放进度管理选项
 */
export interface PlaybackProgressOptions {
  /** 课程ID */
  courseId: string
  /** 用户ID */
  memberId: string
  /** 是否自动保存（默认 true） */
  autoSave?: boolean
  /** 自动保存间隔（毫秒，默认 10000） */
  saveInterval?: number
  /** 调试模式 */
  debug?: boolean
}

/**
 * 直播流格式类型
 */
export enum PlayerStreamFormat {
  FLV = 'flv',
  HLS = 'm3u8',
  RTM_SDP = 'sdp', // SDP转码流(低延迟)
}

/**
 * 直播间信息(简化版)
 */
export interface LiveStreamInfo {
  /** 原始媒体地址 */
  mediaSrc: string
  /** 是否使用RTM */
  isUseRTM?: boolean
  /** 播放类型 */
  playType: number | string // 简化依赖，避免循环依赖
}

/**
 * 播放器上下文接口（uni-app）
 * @description uni-app 播放器上下文，提供播放控制方法
 */
export interface LivePlayerContext {
  /** 播放 */
  play: (options?: { success?: () => void, fail?: (err: PlayerError) => void }) => void | Promise<void>
  /** 暂停 */
  pause: (options?: { success?: () => void, fail?: (err: PlayerError) => void }) => void
  /** 停止 */
  stop: (options?: { success?: () => void, fail?: (err: PlayerError) => void }) => void
  /** 跳转 */
  seek: (time: number, options?: { success?: () => void, fail?: (err: PlayerError) => void }) => void
  /** 进入全屏 */
  requestFullScreen: (options?: { direction?: number, success?: () => void, fail?: (err: PlayerError) => void }) => void
  /** 退出全屏 */
  exitFullScreen: (options?: { success?: () => void, fail?: (err: PlayerError) => void }) => void
  /** 退出画中画 */
  exitPictureInPicture: (options?: { success?: () => void, fail?: (err: PlayerError) => void }) => void
  /** 截图 */
  snapshot: (options?: { quality?: string, success?: (res: any) => void, fail?: (err: PlayerError) => void }) => void
  /** 静音 */
  mute: (options?: { muted?: boolean, success?: () => void, fail?: (err: PlayerError) => void }) => void
  /** 设置播放地址（可选） */
  setSrc?: (url: string) => void
  /** 设置音量（VideoContext 特有） */
  setVolume?: (volume: number) => void
}

/**
 * 播放器 Store 接口
 * @description 定义 PlayerController 所需的 Store 方法
 */
export interface IPlayerStore {
  /** 更新播放状态 */
  updatePlayState: (state: PlayerStatus) => void
  /** 更新播放地址 */
  updatePlaybackUrl?: (url: string) => void
}
