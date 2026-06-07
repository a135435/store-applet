/**
 * @module modules/player/liveMonitor
 * @description JTLive 直播间 Aegis 监控上报模块
 * @date 2026-05-28
 *
 * 覆盖影响用户观看的关键异常场景：
 * - 播放器错误（RETRY / FATAL）
 * - 播放卡顿（waiting / buffering）
 * - 初始化失败（登录、数据加载、播放器初始化、IM）
 * - 观看异常（IM 断连、网络离线）
 */

import { reportAegisEvent } from '@/utils/monitor'
import type { PlayerError } from './types'

// ============================================
// 事件名常量
// ============================================

const EVT_ERROR = 'jtlive_player_error'
const EVT_FATAL = 'jtlive_player_fatal'
const EVT_STALL = 'jtlive_player_stall'
const EVT_INIT_FAIL = 'jtlive_init_fail'
const EVT_VIEW_EXCEPTION = 'jtlive_view_exception'

// ============================================
// 辅助
// ============================================

function safeStr(val: any, maxLen = 200): string {
  if (val === undefined || val === null) return ''
  const s = String(val)
  return s.length > maxLen ? s.slice(0, maxLen) : s
}

function errorCode(err: PlayerError): string {
  return safeStr(err.code || 'UNKNOWN')
}

function errorMsg(err: PlayerError): string {
  return safeStr(err.errMsg || err.message || '', 300)
}

// ============================================
// 播放器错误
// ============================================

/** 上报播放器错误（RETRY / FATAL 策略） */
export function reportPlayerError(
  error: PlayerError,
  strategy: string,
  extra?: Record<string, string | number | boolean>,
): void {
  reportAegisEvent(EVT_ERROR, {
    ext1: errorCode(error),
    ext2: strategy,
    ext3: errorMsg(error),
    trace: JSON.stringify(extra ?? {}),
  })
}

/** 上报致命错误（用户可见） */
export function reportPlayerFatal(
  reason: string,
  snapshot?: {
    attempt?: number
    maxAttempts?: number
    elapsedMs?: number
    playerKind?: string
    streamFormat?: string
  },
): void {
  reportAegisEvent(EVT_FATAL, {
    ext1: safeStr(reason, 300),
    ext2: snapshot?.playerKind ?? '',
    ext3: snapshot?.streamFormat ?? '',
    trace: JSON.stringify({
      attempt: snapshot?.attempt,
      maxAttempts: snapshot?.maxAttempts,
      elapsedMs: snapshot?.elapsedMs,
    }),
  })
}

/** 上报播放卡顿（waiting 事件） */
export function reportPlayerStall(payload: {
  stallCount: number
  courseTplId?: string
  playerKind?: string
  streamFormat?: string
  playState?: string
  healthState?: string
  strategy?: string
  confirmed?: boolean
  interruptionSources?: string[]
  timestamp?: string
}): void {
  reportAegisEvent(EVT_STALL, {
    ext1: String(payload.stallCount),
    ext2: safeStr(payload.playState || ''),
    ext3: safeStr(payload.healthState || ''),
    trace: JSON.stringify({
      courseTplId: payload.courseTplId,
      playerKind: payload.playerKind,
      streamFormat: payload.streamFormat,
      strategy: payload.strategy,
      confirmed: payload.confirmed,
      interruptionSources: payload.interruptionSources,
      timestamp: payload.timestamp,
    }),
  })
}

// ============================================
// 初始化失败
// ============================================

/**
 * 上报直播间初始化失败
 * @param phase - 失败阶段：login / bootstrap / player / timeout / im
 */
export function reportInitFail(
  phase: 'login' | 'bootstrap' | 'player' | 'timeout' | 'im',
  message: string,
): void {
  reportAegisEvent(EVT_INIT_FAIL, {
    ext1: phase,
    ext2: safeStr(message, 300),
  })
}

// ============================================
// 观看异常
// ============================================

/**
 * 上报观看过程中的异常
 * @param type - 异常类型
 */
export function reportViewException(
  type: 'im_fail' | 'im_timeout' | 'network_offline' | 'network_recovery',
  detail: string,
): void {
  reportAegisEvent(EVT_VIEW_EXCEPTION, {
    ext1: type,
    ext2: safeStr(detail, 300),
  })
}

// ============================================
// 观看上报监控
// ============================================

const EVT_WATCH_REPORT = 'jtlive_watch_report'

export function reportWatchReport(payload: {
  reportType: 'init' | 'interval' | 'flush'
  courseTplId: string
  startSeconds: number
  endSeconds: number
  durationTime: number
  isRetry: boolean
  result: 'success' | 'fail'
  failReason?: string
}): void {
  reportAegisEvent(EVT_WATCH_REPORT, {
    ext1: payload.reportType,
    ext2: payload.result,
    ext3: safeStr(payload.failReason || ''),
    trace: JSON.stringify(payload),
  })
}

// ============================================
// 进离房事件
// ============================================

const EVT_ROOM_EVENT = 'jtlive_room_event'

export function reportRoomEvent(payload: {
  eventType: 'enter' | 'exit' | 'hide' | 'screen_off' | 'mp_background'
  courseTplId: string
  durationSeconds?: number
  timestamp: string
}): void {
  reportAegisEvent(EVT_ROOM_EVENT, {
    ext1: payload.eventType,
    ext2: safeStr(payload.courseTplId),
    ext3: safeStr(payload.timestamp),
    trace: JSON.stringify({
      durationSeconds: payload.durationSeconds,
      timestamp: payload.timestamp,
    }),
  })
}

// ============================================
// 红包入口可见性
// ============================================

const EVT_REDPACKET_ENTRY = 'jtlive_redpacket_entry'

export function reportRedPacketEntry(payload: {
  visible: boolean
  reason?: string
  courseTplId?: string
  itemKey?: string
  hbType?: string | number
  remainingSeconds?: number
  watchSeconds?: number
  isTracking?: boolean
  rewardEnabled?: boolean
  timestamp: string
}): void {
  reportAegisEvent(EVT_REDPACKET_ENTRY, {
    ext1: String(payload.visible),
    ext2: safeStr(payload.reason || ''),
    ext3: safeStr(payload.courseTplId || ''),
    trace: JSON.stringify({
      itemKey: payload.itemKey,
      hbType: payload.hbType,
      remainingSeconds: payload.remainingSeconds,
      watchSeconds: payload.watchSeconds,
      isTracking: payload.isTracking,
      rewardEnabled: payload.rewardEnabled,
      timestamp: payload.timestamp,
    }),
  })
}
