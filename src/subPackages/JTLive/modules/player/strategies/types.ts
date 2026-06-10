/**
 * @module modules/player/strategies/types
 * @description 播放策略精简类型定义（v4.0.0）
 * @date 2026-05-24
 *
 * @changes v4.0.0
 *   - 删除旧 PlaybackStrategy 接口（10+ 方法）
 *   - 策略接口精简为 5 个核心方法
 *   - 新增 MP_LIVE_FLV 策略类型
 *   - 删除 PlaybackSignalDecision / PlaybackSignalContext 等中间类型
 */

// ============================================
// 策略类型
// ============================================

export const PlaybackStrategyKindValues = {
  MP_LIVE_M3U8: 'mp-live-m3u8',
  MP_LIVE_FLV: 'mp-live-flv',
  MP_LIVE_REPLAY_MP4: 'mp-live-replay-mp4',
  GENERIC_VIDEO_PLAYBACK: 'generic-video-playback',
} as const

export type PlaybackStrategyKind =
  | 'mp-live-m3u8'
  | 'mp-live-flv'
  | 'mp-live-replay-mp4'
  | 'generic-video-playback'

// ============================================
// 信号类型
// ============================================

export const PlaybackSignalTypeValues = {
  PLAY: 'play',
  PAUSE: 'pause',
  TIMEUPDATE: 'timeupdate',
  PROGRESS: 'progress',
  CANPLAY: 'canplay',
  LOADEDMETADATA: 'loadedmetadata',
  WAITING: 'waiting',
  ENDED: 'ended',
  ERROR: 'error',
} as const

export type PlaybackSignalType =
  | 'play'
  | 'pause'
  | 'timeupdate'
  | 'progress'
  | 'canplay'
  | 'loadedmetadata'
  | 'waiting'
  | 'ended'
  | 'error'

// ============================================
// 重试模式
// ============================================

export const PlaybackRetryModeValues = {
  NONE: 'none',
  PLAY: 'play',
  RELOAD: 'reload',
} as const

export type PlaybackRetryMode = 'none' | 'play' | 'reload'

// ============================================
// 流格式
// ============================================

export const StreamFormatValues = {
  M3U8: 'm3u8',
  FLV: 'flv',
  MP4: 'mp4',
  UNKNOWN: 'unknown',
} as const

export type StreamFormat = 'm3u8' | 'flv' | 'mp4' | 'unknown'

// ============================================
// 策略上下文
// ============================================

/** 传递给策略方法的运行时信息 */
export interface StrategyContext {
  /** 当前播放源 URL */
  src: string
  /** 当前播放状态 */
  playState: string
  /** 获取最新播放状态（异步恢复流程中避免使用过期快照） */
  getPlayState: () => string
  /** 当前重试计数 */
  retryCount: number
  /** 最大重试次数 */
  maxRetry: number
  /** 执行 probe 探测 */
  probeSource: (url: string) => Promise<{ ok: boolean; statusCode: number; message: string }>
  /** 执行 play() */
  playVideo: () => Promise<void>
  /** 重建播放器（reload src） */
  reloadVideo: (src: string) => Promise<void>
  /** 停止播放器 */
  stopVideo: () => void
}

// ============================================
// 策略返回类型
// ============================================

/** waiting 处理结果 */
export interface WaitingResult {
  /** 状态迁移目标 */
  nextState: 'playing' | 'buffering' | 'retrying' | 'failed'
  /** 是否需要启动恢复确认定时器 */
  shouldObserve: boolean
  /** 原因描述 */
  reason: string
}

/** error 处理结果 */
export interface StrategyErrorResult {
  /** 错误级别 */
  level: 'ignore' | 'retry' | 'fatal'
  /** 状态迁移目标 */
  nextState: 'playing' | 'retrying' | 'failed'
  /** 用户消息（fatal 时） */
  userMessage?: string
  /** 原因描述 */
  reason: string
}

/** 重试结果 */
export interface AutoRetryResult {
  /** 是否发起重试 */
  retried: boolean
  /** 未发起重试时，是否允许继续下一轮自动重试 */
  retryable?: boolean
  /** 重试方式 */
  method: 'reload' | 'play' | 'none'
  /** 当前重试计数 */
  attempt: number
  /** 延迟时间（ms） */
  delayMs: number
  /** 原因描述 */
  reason: string
}

// ============================================
// 策略查询返回类型
// ============================================

/** 信号决策结果 */
export interface PlaybackSignalDecision {
  markPlayable: boolean
  syncHealthMonitor: boolean
  markStrong: boolean
}

/** 恢复动作 */
export interface PlaybackRecoveryAction {
  method: 'play' | 'reload' | 'soft-recover' | 'none'
}

// ============================================
// 策略接口（核心方法 + 查询属性）
// ============================================

/**
 * 播放策略接口（v4.0.0）
 *
 * 每种播放方式（m3u8/FLV/mp4）实现各自的恢复逻辑。
 * PlaybackController 通过核心方法委托状态机行为；
 * 查询属性/方法供页面层做分支判断。
 */
export interface PlaybackStrategy {
  /** 策略标识 */
  kind: PlaybackStrategyKind
  /** 流格式 */
  streamFormat: StreamFormat

  // --- 核心方法（PlaybackController 状态机使用） ---

  /** 信号能否恢复播放 */
  canRecoverFromSignal(signal: PlaybackSignalType, extra?: { streak?: number }): boolean

  /** 处理 waiting 事件 */
  handleWaiting(ctx: StrategyContext): Promise<WaitingResult>

  /** 处理 error 事件 */
  handleError(ctx: StrategyContext, error: { code?: string | number; message?: string; errMsg?: string }): StrategyErrorResult

  /** 执行自动重试 */
  executeAutoRetry(ctx: StrategyContext): Promise<AutoRetryResult>

  /** 手动重试 */
  executeManualRetry(ctx: StrategyContext): Promise<AutoRetryResult>

  // --- 查询属性（只读配置，页面层分支判断） ---

  /** 是否为直播类播放（m3u8/FLV = true, mp4 回放 = false） */
  readonly isLiveLike: boolean

  /** 自动重试是否优先 reload（FLV/m3u8 = true, mp4 = false） */
  readonly preferReloadRetry: boolean

  /** 是否支持推流轮询等待（直播流可能尚未就绪） */
  readonly supportsPendingPolling: boolean

  /** waiting 是否作为核心风险信号（m3u8/FLV = true, mp4 = false） */
  readonly usesWaitingAsCoreRiskSignal: boolean

  /** timeupdate 是否作为主要播放证据（mp4 = true, m3u8/FLV = false） */
  readonly usesTimeupdateAsPrimaryEvidence: boolean

  // --- 查询方法（决策辅助） ---

  /** 解析播放信号的决策 */
  getSignalDecision(signal: PlaybackSignalType): PlaybackSignalDecision

  /** 解析自动恢复动作 */
  resolveAutoRecoveryAction(ctx: { platform: string; retryMode: PlaybackRetryMode }): PlaybackRecoveryAction

  /** 解析手动刷新动作 */
  resolveManualRefreshAction(ctx: { platform: string }): PlaybackRecoveryAction

  /** 初始化失败时是否进入推流轮询等待 */
  shouldEnterPendingPollingOnInitFailure(ctx: { errorMessage: string; isStreamStartPhase: boolean }): boolean

  /** currentTime 推进是否视为视频播放进度（mp4 = true, m3u8/FLV = false） */
  shouldTreatCurrentTimeAdvanceAsVideoProgress(ctx: { isRealDevice: boolean; currentTime: number; lastCurrentTime: number }): boolean

  /** 是否根据 progress 事件同步 HealthMonitor 状态 */
  shouldSyncHealthMonitorFromProgress(ctx: { isRealDevice: boolean; hasBufferedData: boolean }): boolean

  /** progress 事件是否可作为可播放信号 */
  shouldAcceptProgressAsPlayableSignal(ctx: { isRealDevice: boolean; hasBufferedData: boolean }): boolean

  /** progress 事件是否应视为活跃播放信号 */
  shouldTreatProgressAsActiveSignal(ctx: { isRealDevice: boolean; hasBufferedData: boolean }): boolean
}

// ============================================
// 工厂选项
// ============================================

export interface CreatePlaybackStrategyOptions {
  platform: string
  playType: number
  hasLivePlayback: number
  mediaSrc: string
}

// ============================================
// 向后兼容类型别名
// ============================================

/** @deprecated 使用 PlaybackStrategy */
export type ExecutablePlaybackStrategy = PlaybackStrategy
