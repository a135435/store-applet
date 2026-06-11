/**
 * @module modules/watch/types
 * @description 观看时长系统类型定义
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 *
 * @description
 * 定义观看时长系统的核心类型：
 * - 状态枚举：IDLE/TRACKING/PAUSED/FINALIZED
 * - 事件枚举：触发状态迁移的事件类型
 * - 数据结构：Engine 内部状态数据
 * - 上报参数：Reporter 上报接口参数
 */

import type { JTLiveCourseDetail } from '../../types/room'
import type { NewVideoProcessParams } from '@/services/api/S/stream'

// ============================================
// 状态枚举
// ============================================

/**
 * 观看会话状态枚举
 *
 * @description
 * 定义观看时长状态机的四种状态：
 * - IDLE：未开始（初始化前）
 * - TRACKING：有效计时中（课程直播中 + 播放器播放中）
 * - PAUSED：暂停（暂离/非播放/状态未确认/播放器错误）
 * - FINALIZED：会话结束（课程结束或离房），禁止恢复
 *
 * 状态迁移规则：
 * - IDLE → TRACKING：课程确认直播中 + 播放器开始播放
 * - TRACKING → PAUSED：暂离/播放器暂停/播放器错误/状态未确认
 * - PAUSED → TRACKING：恢复门禁通过（状态刷新 + 播放器验证）
 * - * → FINALIZED：课程结束/离房
 * - FINALIZED → *：禁止任何迁移
 */
export enum WatchSessionState {
  /** 未开始 */
  IDLE = 'IDLE',
  /** 有效计时中 */
  TRACKING = 'TRACKING',
  /** 暂停 */
  PAUSED = 'PAUSED',
  /** 会话结束 */
  FINALIZED = 'FINALIZED',
}

// ============================================
// 事件枚举
// ============================================

/**
 * 观看会话事件枚举
 *
 * @description
 * 定义触发状态迁移的事件类型。
 * 这些事件由 Orchestrator 接收外部事件后转换为内部事件。
 */
export enum WatchSessionEvent {
  /** 课程确认为直播中 */
  COURSE_CONFIRMED_STREAMING = 'COURSE_CONFIRMED_STREAMING',
  /** 课程确认为已结束 */
  COURSE_NOT_STREAMING = 'COURSE_NOT_STREAMING',
  /** 播放器开始播放 */
  PLAYER_PLAYING = 'PLAYER_PLAYING',
  /** 播放器停止播放（暂停/停止） */
  PLAYER_NOT_PLAYING = 'PLAYER_NOT_PLAYING',
  /** 播放器错误 */
  PLAYER_ERROR = 'PLAYER_ERROR',
  /** 播放器重试成功且验证通过 */
  PLAYER_RETRY_SUCCESS = 'PLAYER_RETRY_SUCCESS',
  /** 页面隐藏（暂离） */
  APP_HIDE = 'APP_HIDE',
  /** 页面显示（恢复） */
  APP_SHOW = 'APP_SHOW',
  /** 离开直播间 */
  LEAVE_ROOM = 'LEAVE_ROOM',
  /** 课程结束 */
  COURSE_ENDED = 'COURSE_ENDED',
}

// ============================================
// Engine 数据结构
// ============================================

/**
 * 观看会话数据结构
 *
 * @description
 * Engine 内部维护的状态数据，用于：
 * - 计算有效观看时间
 * - 管理上报区间
 * - 实现幂等最终上报
 * - 实现取消机制
 */
export interface WatchSessionData {
  /** 会话 ID（用于上报） */
  sessionId: string

  /** 累计有效观看秒数（不含暂离时间） */
  accumulatedEffectiveSeconds: number

  /** 当前有效片段起点时间戳（毫秒），仅 TRACKING 状态有值 */
  segmentStartedAt: number | null

  /** 待上报的真实连续观看片段 */
  pendingReportSegments: WatchReportSegment[]

  /** 上次已上报的有效观看秒数 */
  lastReportedEffectiveSeconds: number

  /** 最终上报幂等标记 */
  finalReported: boolean

  /** 初始播放上报幂等标记 */
  initReported: boolean

  /** 恢复后状态确认标记 */
  statusConfirmed: boolean

  /** 暂停开始时间戳（毫秒），用于计算暂停时长 */
  pauseStartTime: number | null

  /** 累计暂停时长（毫秒） */
  accumulatedPauseDuration: number

  /** 当前 generation ID（用于取消机制） */
  currentGeneration: string

  /** 暂停原因（用于日志和调试） */
  pauseReason: WatchSessionEvent | null
}

export interface WatchReportSegment {
  startedAt: number
  endedAt: number
  durationSeconds: number
}

// ============================================
// 模块配置
// ============================================

/**
 * WatchSessionEngine 配置
 */
export interface WatchSessionEngineConfig {
  /** 调试模式 */
  debug?: boolean
}

/**
 * WatchReporter 配置
 */
export interface WatchReporterConfig {
  /** 上报间隔秒数（由 min/max 动态生成，每次上报后更新） */
  reportIntervalSeconds: number
  /** 区间上报最小间隔（秒） */
  reportIntervalMin: number
  /** 区间上报最大间隔（秒） */
  reportIntervalMax: number
  /** 单次上报最大时长秒数（默认400，对应 intervalTime 封顶） */
  maxDurationSeconds: number
  /** 调试模式 */
  debug?: boolean
}

// ============================================
// 回调接口
// ============================================

/**
 * 状态变化回调
 */
export type WatchStateChangeCallback = (
  newState: WatchSessionState,
  oldState: WatchSessionState,
  event: WatchSessionEvent,
  data: WatchSessionData,
) => void

/**
 * 上报结果回调
 */
export type WatchReportResultCallback = (
  params: NewVideoProcessParams,
  success: boolean,
  error?: Error,
) => void

// ============================================
// 完播判断
// ============================================

/**
 * 完播阈值计算参数
 */
export interface CompletionThresholdParams {
  /** 课程时长（秒） */
  duration: number
  /** 完播百分比 */
  periodPercent: number
  /** 直播完播秒数 */
  completionSeconds?: number
  /** 课程类型：0=录播，1=直播 */
  playType: 0 | 1
}

/**
 * 完播状态
 */
export interface CompletionState {
  /** 是否已完播 */
  isCompleted: boolean
  /** 完播阈值（秒） */
  threshold: number
  /** 当前有效观看秒数 */
  currentSeconds: number
  /** 距离完播还差多少秒 */
  remainingSeconds: number
}

// ============================================
// Orchestrator 恢复结果
// ============================================

/**
 * Orchestrator 恢复结果
 *
 * @description
 * onShow() 的返回值，供外层判断恢复后的业务副作用：
 * - resumed: Engine 是否成功恢复到 TRACKING 状态
 * - courseEnded: 课程是否在恢复过程中被检测为已结束
 */
export interface OrchestratorResumeResult {
  /** Engine 是否恢复到 TRACKING */
  resumed: boolean
  /** 课程是否已结束 */
  courseEnded: boolean
  /** 当前 tracking 状态 */
  trackingState: WatchSessionState
  /** 未恢复原因 */
  reason?: string
}

/**
 * Watch 重试/恢复结果
 *
 * @description
 * 用于页面层判断”播放恢复成功”与”观看统计恢复成功”是否一致。
 */
export interface WatchResumeResult extends OrchestratorResumeResult {}

// ============================================
// 观看就绪度评估
// ============================================

/**
 * 观看就绪度评估用途
 *
 * @description
 * 不同业务动作对”播放是否就绪”的判定标准不同。
 * purpose 用于选择对应的评估链路，避免一刀切。
 */
export type WatchReadinessPurpose =
  | 'start_tracking'      // 启动观看计时（真直播 PLAYING watcher / 录播 handlePlay）
  | 'resume_tracking'     // 恢复观看计时（onShow / retrySuccess）
  | 'report_interval'     // 区间上报
  | 'force_flush'         // 退出兜底强制上报
  | 'anchor_flush'        // 完播锚点补偿上报（300s 虚拟时长）
  | 'reward_unlock'       // 解锁奖励展示

/**
 * 观看就绪度原因码
 *
 * @description
 * 结构化原因码，供日志/调试/监控使用。
 * 每个拒绝路径对应唯一 reason，避免消费方依赖字符串匹配。
 */
export type WatchReadinessReason =
  | 'ready'                              // 就绪
  | 'player_not_playing'                 // 非 PLAYING
  | 'player_buffering_replay_timeout'    // 回放模式 BUFFERING 超 15s
  | 'player_error'                       // 播放器错误
  | 'player_retrying'                    // 重试中
  | 'player_loading'                     // 加载中
  | 'player_paused'                      // 暂停
  | 'player_idle'                        // 空闲
  | 'engine_not_tracking'               // 引擎不在 TRACKING（用于 flush/上报）
  | 'engine_paused'                      // 引擎在 PAUSED
  | 'engine_finalized'                   // 引擎已终态
  | 'status_unconfirmed'                // 状态未确认（APP_HIDE 后未刷新）
  | 'playback_not_confirmed'            // 首播未确认（真直播 3s 门禁）
  | 'watch_time_insufficient'           // 有效观看不足（<2s 或 <30s）
  | 'external_blocked'                  // 外部恢复判定拒绝
  | 'course_not_streaming'              // 课程未推流

/**
 * 观看上报失败分类
 *
 * @description
 * 用于区分“为什么没发出去 / 为什么被丢弃”，便于监控聚合。
 */
export type WatchReportFailureReason =
  | 'network_unavailable'
  | 'server_failed'
  | 'params_invalid'
  | 'queue_overflow'
  | 'queue_expired'
  | 'queue_corrupt'
  | 'current_user_mismatch'
  | 'no_report_segments'
  | 'upload_lock'
  | 'queue_not_found'
  | 'queue_read_error'

/**
 * 观看上报处理阶段
 *
 * @description
 * 用于标识失败发生在上传、排队、补捞还是队列恢复阶段。
 */
export type WatchReportStage =
  | 'init'
  | 'interval'
  | 'flush'
  | 'final'
  | 'drain'
  | 'retry_worker'
  | 'queue'
  | 'queue_recover'
  | 'validation'
  | 'upload'

/**
 * 评估上下文
 */
export interface WatchReadinessContext {
  /** 当前有效观看秒数（force_flush / anchor_flush 用） */
  effectiveSeconds?: number
}

/**
 * 观看就绪度评估结果
 */
export interface WatchReadinessResult {
  /** 是否就绪 */
  ready: boolean
  /** 原因码 */
  reason: WatchReadinessReason
  /** 评估用途 */
  purpose: WatchReadinessPurpose
  /** 各子条件快照（调试用） */
  details: {
    playState: import('../player/types').PlayerStatus
    engineState: WatchSessionState
    statusConfirmed: boolean
    playbackConfirmedOnce: boolean
    hasError: boolean
    isRetrying: boolean
    effectiveSeconds: number
    bufferingDurationMs: number | null
  }
}

/**
 * 播放稳定性评估结果（面向 useLiveRoomPage）
 *
 * @description
 * 替代散布在 useLiveRoomPage 中的三条件 AND 模式：
 * hasConfirmedPlaybackOnce && isPlaybackStateConfirmed && !hasErrorOverlay
 */
export interface PlaybackStabilityResult {
  /** 播放是否稳定（三条件 AND） */
  stable: boolean
  /** 首播是否已确认 */
  confirmed: boolean
  /** 当前播放状态 */
  playState: import('../player/types').PlayerStatus
  /** 是否有播放器错误 */
  hasError: boolean
  /** 是否显示了错误覆盖层 */
  hasErrorOverlay: boolean
}

/**
 * 播放器状态评估结果（PlayerWatchGate.evaluatePlayerState 返回类型）
 */
export interface PlayerStateEvaluation {
  canStartTracking: boolean
  canResumeTracking: boolean
  reason: WatchReadinessReason
  playState: import('../player/types').PlayerStatus
  hasError: boolean
  isRetrying: boolean
}

/**
 * Orchestrator 配置接口
 */
export interface OrchestratorConfig {
  debug?: boolean
  /** 页面层：首播确认状态回调 */
  getPlaybackConfirmedOnce?: () => boolean
  /** 页面层：BUFFERING 起始时间回调（用于评估 BUFFERING 持续时长） */
  getBufferingSince?: () => number | null
  /** 页面层：当前播放模式回调 */
  getMode?: () => 'live' | 'replay' | null
}
