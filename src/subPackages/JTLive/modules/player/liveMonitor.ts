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
import { NewVideoProcessParams } from '@/services/api/S'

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

  let s = ''
  if (typeof val === 'string') {
    s = val
  } else if (val instanceof Error) {
    s = val.stack || `${val.name}: ${val.message}` || val.message || val.name || 'Error'
  } else if (typeof val === 'object') {
    const maybeError = val as Record<string, unknown>
    const message = typeof maybeError.message === 'string' ? maybeError.message : ''
    const errMsg = typeof maybeError.errMsg === 'string' ? maybeError.errMsg : ''
    const code = maybeError.code !== undefined && maybeError.code !== null ? String(maybeError.code) : ''

    if (message || errMsg) {
      s = [code ? `code=${code}` : '', message || errMsg].filter(Boolean).join(', ')
    } else {
      try {
        s = JSON.stringify(val)
      } catch {
        s = Object.prototype.toString.call(val)
      }
    }
  } else {
    s = String(val)
  }

  return s.length > maxLen ? s.slice(0, maxLen) : s
}

function formatTimeText(date = new Date()): string {
  const pad = (num: number) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`
}

function reportJsonEvent(name: string, payload: Record<string, unknown>, summary: string): void {
  reportAegisEvent(name, {
    ext1: JSON.stringify({
      timeText: formatTimeText(),
      ...payload,
    }),
    ext2: summary,
  })
}

function errorCode(err: PlayerError): string {
  return safeStr(err.code || 'UNKNOWN')
}

function errorMsg(err: PlayerError): string {
  return safeStr(err.errMsg || err.message || '', 300)
}

const INIT_PHASE_TEXT: Record<'login' | 'bootstrap' | 'player' | 'timeout' | 'im', string> = {
  login: '登录',
  bootstrap: '基础数据',
  player: '播放器',
  timeout: '初始化超时',
  im: 'IM',
}

const VIEW_EXCEPTION_TEXT: Record<'im_fail' | 'im_timeout' | 'network_offline' | 'network_recovery', string> = {
  im_fail: 'IM 连接失败',
  im_timeout: 'IM 连接超时',
  network_offline: '网络断开',
  network_recovery: '网络恢复',
}

const WATCH_REPORT_TEXT: Record<'init' | 'interval' | 'flush', string> = {
  init: '初始化观看上报',
  interval: '周期观看上报',
  flush: '兜底观看上报',
}

const WATCH_STATUS_CONFIRM_TEXT: Record<'confirm' | 'unconfirm' | 'cancel' | 'no_permission', string> = {
  confirm: '确认状态',
  unconfirm: '取消确认',
  cancel: '取消确认',
  no_permission: '无权限确认',
}



const ROOM_EVENT_TEXT: Record<'enter' | 'exit' | 'hide' | 'screen_off' | 'mp_background', string> = {
  enter: '进入直播间',
  exit: '退出直播间',
  hide: '页面隐藏',
  screen_off: '音频中断/息屏',
  mp_background: '小程序进入后台',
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
  reportJsonEvent(EVT_ERROR, {
    code: errorCode(error),
    strategy,
    message: errorMsg(error),
    extra: extra ?? {},
  }, `播放器错误，策略：${strategy}，错误码：${errorCode(error)}，信息：${errorMsg(error) || '无'}`)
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
  reportJsonEvent(EVT_FATAL, {
    reason: safeStr(reason, 300),
    attempt: snapshot?.attempt,
    maxAttempts: snapshot?.maxAttempts,
    elapsedMs: snapshot?.elapsedMs,
    playerKind: snapshot?.playerKind,
    streamFormat: snapshot?.streamFormat,
  }, `播放器致命错误，原因：${safeStr(reason, 300) || '未知'}，播放器：${snapshot?.playerKind || '未知'}，格式：${
    snapshot?.streamFormat || '未知'
  }`)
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
  reportJsonEvent(
    EVT_STALL,
    payload,
    `播放器卡顿，第 ${payload.stallCount} 次，播放状态：${payload.playState || '未知'}，健康状态：${payload.healthState || '未知'}，格式：${payload.streamFormat || '未知'}`
  )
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
  reportJsonEvent(EVT_INIT_FAIL, {
    phase,
    message: safeStr(message, 300),
  }, `直播间初始化失败，阶段：${INIT_PHASE_TEXT[phase]}，原因：${safeStr(message, 300) || '未知'}`)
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
  reportJsonEvent(EVT_VIEW_EXCEPTION, {
    type,
    detail: safeStr(detail, 300),
  }, `观看异常：${VIEW_EXCEPTION_TEXT[type]}，详情：${safeStr(detail, 300) || '无'}`)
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
  failReason?: unknown
}): void {
  reportJsonEvent(EVT_WATCH_REPORT, {
    ...payload,
    failReason: safeStr(payload.failReason || ''),
  }, `${WATCH_REPORT_TEXT[payload.reportType]}${payload.result === 'success' ? '成功' : '失败'}，课程：${
    payload.courseTplId
  }，时长：${payload.durationTime} 秒${payload.failReason ? `，原因：${safeStr(payload.failReason, 120)}` : ''}`)
}


const EVT_WATCH_STATUS_CONFIRM = 'jtlive_watch_status_confirm'

export function reportWatchStatusConfirm(payload: {
  action: 'confirm' | 'unconfirm' | 'no_permission'
  scene?: string
  sessionId?: string
  state?: string
  pauseReason?: string
  statusConfirmed: boolean
}): void {

  reportJsonEvent(EVT_WATCH_STATUS_CONFIRM, {
    ...payload,
    scene: safeStr(payload.scene || ''),
    sessionId: safeStr(payload.sessionId || ''),
    state: safeStr(payload.state || ''),
    pauseReason: safeStr(payload.pauseReason || ''),
  }, `观看状态${WATCH_STATUS_CONFIRM_TEXT[payload.action]}，场景：${safeStr(payload.scene || 'unknown', 120)}，状态：${safeStr(payload.state || 'unknown', 60)}，已确认：${payload.statusConfirmed ? '是' : '否'}`)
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
  reportJsonEvent(
    EVT_ROOM_EVENT,
    payload,
    `${ROOM_EVENT_TEXT[payload.eventType]}，课程：${payload.courseTplId || '未知'}${payload.durationSeconds !== undefined ? `，停留：${payload.durationSeconds} 秒` : ''}`
  )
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
  reportJsonEvent(EVT_REDPACKET_ENTRY, {
    ...payload,
    reason: safeStr(payload.reason || ''),
    courseTplId: safeStr(payload.courseTplId || ''),
  }, `红包入口${payload.visible ? '已显示' : '未显示'}，课程：${payload.courseTplId || '未知'}${
    payload.reason ? `，原因：${safeStr(payload.reason, 120)}` : ''
  }${payload.watchSeconds !== undefined ? `，观看：${payload.watchSeconds} 秒` : ''}`)
}


const  EVT_WATCH_PROCESS = 'jtlive_postVideoProcess'

export function postVideoProcessReport(payload: {
  data: NewVideoProcessParams;
  result: string;
  failReason: unknown;
}): void {
  let processParams = payload?.data;
  try {
    reportJsonEvent(
      EVT_WATCH_PROCESS,
      {
        ...payload,
        failReason: safeStr(payload.failReason || ""),
      },
      `${payload.result === "success" ? "成功" : "失败"}，课程：${
        processParams.courseId
      }，锚点validationKey: ${processParams.validationKey} 观看时长：${processParams?.durationTime} 秒 ${
        payload.failReason ? `，原因：${safeStr(payload.failReason, 120)}` : ""
      }`
    );
  } catch (err) {
    console.error(err);
  }
}