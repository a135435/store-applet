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
const EVT_PLAYBACK_STATE_TRANSITION = 'jtlive_playback_state_transition'
const EVT_LINE_SWITCH = 'jtlive_line_switch'
const EVT_FORMAT_SWITCH = 'jtlive_format_switch'
const EVT_WATCH_REPORT_QUEUE = 'jtlive_watch_report_queue'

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

function hashText(value?: string): string {
  const text = safeStr(value || '', 500)
  if (!text) return ''
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0
  }
  return Math.abs(hash).toString(36)
}

function formatTimeText(date = new Date()): string {
  const pad = (num: number) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`
}

function getMiniProgramSdkVersion(): string {
  // #ifdef MP-WEIXIN
  try {
    const info = uni.getSystemInfoSync()
    return safeStr((info as any)?.SDKVersion || '')
  }
  catch (_e) {
    return ''
  }
  // #endif
  return ''
}

function getMonitorBaseContext(): Record<string, unknown> {
  return {
    platform: 'mp-weixin',
    miniProgramSdkVersion: getMiniProgramSdkVersion(),
  }
}

function reportJsonEvent(name: string, payload: Record<string, unknown>, summary: string): void {
  reportAegisEvent(name, {
    ext1: JSON.stringify({
      timeText: formatTimeText(),
      ...getMonitorBaseContext(),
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



const WATCH_REPORT_REASON_TEXT: Record<string, string> = {
  state_finalized: '会话已结束',
  state_paused: '观看会话暂停中',
  status_unconfirmed: '观看状态未确认',
  reporting_locked: '已有上报进行中',
  cooldown: '区间上报冷却中',
  interval_not_positive: '没有新增观看时长',
  duration_not_enough_after_clamp: '截断后时长不足',
  no_pending_report_segments: '没有待上报观看片段',
  segment_duration_not_positive: '观看片段时长无效',
  invalid_report_params: '观看上报参数缺失',
  upload_deferred: '任务已入队等待重试',
  interval_report_skipped_or_failed: '区间上报跳过或未推进',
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
export function reportPlayerStall(payloadOrCount: number | {
  stallCount: number
  courseTplId?: string
  playerKind?: string
  streamFormat?: string
  playState?: string
  healthState?: string
  strategy?: string
  strategyKind?: string
  retryCount?: number
  maxRetry?: number
  confirmed?: boolean
  interruptionSources?: string[]
  timestamp?: string
}): void {
  const payload = typeof payloadOrCount === 'number'
    ? { stallCount: payloadOrCount }
    : payloadOrCount
  const playState = payload.playState || payload.healthState || ''
  reportJsonEvent(
    EVT_STALL,
    {
      ...payload,
      playState,
      healthState: playState,
    },
    `播放器卡顿，第 ${payload.stallCount} 次，播放状态：${playState || '未知'}，格式：${payload.streamFormat || '未知'}`
  )
}

export function reportPlaybackStateTransition(payload: {
  fromState: string
  toState: string
  reason?: string
  retryCount?: number
  playerKind?: string
  streamFormat?: string
  strategyKind?: string
}): void {
  reportJsonEvent(EVT_PLAYBACK_STATE_TRANSITION, {
    ...payload,
    playState: payload.toState,
    healthState: payload.toState,
    reason: safeStr(payload.reason || '', 200),
  }, `播放状态变化：${payload.fromState} -> ${payload.toState}${payload.reason ? `，原因：${safeStr(payload.reason, 120)}` : ''}`)
}

export function reportLineSwitch(payload: {
  action: 'init' | 'switch'
  result: 'success' | 'fail' | 'skip'
  courseTplId?: string
  fromLineIndex?: number
  toLineIndex?: number
  fromLineId?: string
  toLineId?: string
  fromLineLabel?: string
  toLineLabel?: string
  streamFormat?: string
  failReason?: string
}): void {
  const fromLineHash = hashText(payload.fromLineId)
  const toLineHash = hashText(payload.toLineId)
  reportJsonEvent(EVT_LINE_SWITCH, {
    ...payload,
    fromLineId: undefined,
    toLineId: undefined,
    fromLineHash,
    toLineHash,
    failReason: safeStr(payload.failReason || '', 300),
  }, `直播线路${payload.action === 'init' ? '初始化' : '切换'}${payload.result === 'success' ? '成功' : payload.result === 'fail' ? '失败' : '跳过'}${
    payload.toLineLabel ? `，目标：${safeStr(payload.toLineLabel, 80)}` : ''
  }`)
}

export function reportFormatSwitch(payload: {
  from: 'flv' | 'm3u8'
  to: 'flv' | 'm3u8'
  courseTplId?: string
}): void {
  reportJsonEvent(EVT_FORMAT_SWITCH, {
    from: payload.from,
    to: payload.to,
    courseTplId: payload.courseTplId,
  }, `播放协议切换：${payload.from} -> ${payload.to}`)
}

export function reportWatchReportQueue(payload: {
  queueType: 'normal' | 'anchor_pending'
  action: 'enqueue' | 'remove' | 'drain_start' | 'drain_success' | 'drain_fail' | 'retry_scheduled' | 'drop' | 'recover' | 'read_fail' | 'lock' | 'lock_fail'
  taskId?: string
  courseId?: string | number
  playFlag?: string | number
  durationTime?: number
  queueSize?: number
  result?: 'success' | 'fail'
  failReason?: string
  failureReason?: string
  failureCategory?: string
  stage?: string
  retryCount?: number
  nextRetryAt?: number
  ageMs?: number
  created?: boolean
  currentUserId?: string
  taskUserId?: string
  taskSource?: string
  lockedReason?: string
}): void {
  reportJsonEvent(EVT_WATCH_REPORT_QUEUE, {
    ...payload,
    failReason: safeStr(payload.failReason || '', 300),
    failureReason: safeStr(payload.failureReason || '', 300),
    failureCategory: safeStr(payload.failureCategory || '', 120),
    stage: safeStr(payload.stage || '', 80),
    lockedReason: safeStr(payload.lockedReason || '', 120),
  }, `观看上报队列：${payload.queueType}/${payload.action}${payload.result ? `/${payload.result}` : ''}`)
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
  failReason?: string
  reportStatus?: 'uploaded' | 'queued' | 'skipped' | 'failed'
  queueType?: 'normal' | 'anchor_pending'
  stage?: string
  failureReason?: string
  failureCategory?: string
  watchState?: string
  playState?: string
  effectiveWatchSeconds?: number
  lastReportedEffectiveSeconds?: number
  reportDetails?: Record<string, unknown>
}): void {
  const reasonText = payload.failReason ? WATCH_REPORT_REASON_TEXT[payload.failReason] || payload.failReason : ''
  reportJsonEvent(EVT_WATCH_REPORT, {
    ...payload,
    failReason: safeStr(payload.failReason || ''),
    failReasonText: reasonText,
    stage: safeStr(payload.stage || '', 80),
    failureReason: safeStr(payload.failureReason || '', 300),
    failureCategory: safeStr(payload.failureCategory || '', 120),
  }, `${WATCH_REPORT_TEXT[payload.reportType]}${payload.result === 'success' ? '成功' : '失败'}，课程：${
    payload.courseTplId
  }，时长：${payload.durationTime} 秒${reasonText ? `，原因：${safeStr(reasonText, 120)}` : ''}`)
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