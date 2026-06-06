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
 * 用于页面层判断“播放恢复成功”与“观看统计恢复成功”是否一致。
 */
export interface WatchResumeResult extends OrchestratorResumeResult {}
