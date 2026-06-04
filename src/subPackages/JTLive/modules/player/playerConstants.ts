/**
 * @module modules/player/playerConstants
 * @description 播放器模块统一常量配置
 * @author JTLive Team
 * @date 2026-04-27
 * @version 3.0.0
 *
 * @changes v3.0.0
 *   - 移除 HealthMonitor 相关常量（DEGRADED_OBSERVE_MS、STREAM_PENDING_* 等）
 *   - 移除 HEALTH_MONITOR_CONSTANTS 分组导出
 *   - 新增统一状态机常量（STALL_RECOVERY_WAIT、RETRY_DELAYS 等）
 *   - 保留 sourceProbe 和 errorHandler 常量
 */

// ============================================
// 卡顿检测与恢复配置（参考 M3u8PlayerDemo）
// ============================================

/** waiting 后短观察窗：先等 3s 观察是否自动恢复（m3u8 短暂缓冲常见，避免误触发恢复流程） */
export const STALL_RECOVERY_WAIT_MS = 3000

/** probe 成功后 play 恢复确认超时 */
export const STALL_CONFIRM_MS = 3000

// ============================================
// 自动重试配置（参考 M3u8PlayerDemo 指数退避）
// ============================================

/** 最大自动重试次数 */
export const MAX_AUTO_RETRY = 5

/** 指数退避延迟序列（2s / 4s / 8s / 16s / 20s，整轮约 65s） */
export const RETRY_DELAYS_MS = [2000, 4000, 8000, 16000, 20000]

// ============================================
// sourceProbe 探测配置
// ============================================

/** 主动探测超时时间（5s：弱网用户需要更多余量完成 HEAD→GET 降级探测） */
export const M3U8_PROBE_TIMEOUT_MS = 5000

// ============================================
// 错误处理配置
// ============================================

/** 播放会话确认超时（init 场景 8s） */
export const SESSION_TIMEOUT_MS = 8000

/** 播放会话确认超时（retry 场景 4s） */
export const SESSION_TIMEOUT_RETRY_MS = 4000

/** 会话确认轮询间隔 */
export const SESSION_POLL_INTERVAL_MS = 200

/** 默认最大重试次数 */
export const DEFAULT_MAX_RETRY_COUNT = 3

// ============================================
// mp4 回放策略配置
// ============================================

/** mp4 timeupdate 连续信号恢复要求（连续 N 次 timeupdate 判定为恢复） */
export const MP4_TIMEUPDATE_RECOVERY_STREAK = 3

/** mp4 timeupdate 连续信号窗口 */
export const MP4_TIMEUPDATE_STREAK_WINDOW_MS = 1500

// ============================================
// 常量导出分组
// ============================================

/**
 * M3u8 探测恢复相关常量集合
 */
export const M3U8_PROBE_CONSTANTS = {
  PROBE_TIMEOUT_MS: M3U8_PROBE_TIMEOUT_MS,
  OBSERVE_WINDOW_MS: STALL_RECOVERY_WAIT_MS,
  RECOVERY_CONFIRM_MS: STALL_CONFIRM_MS,
}

/**
 * 错误处理相关常量集合
 */
export const ERROR_HANDLER_CONSTANTS = {
  DEFAULT_MAX_RETRY_COUNT,
}

// ============================================
// @deprecated 旧常量（保留供 HealthMonitor/M3u8ActiveProbeRecovery 向后兼容）
// 后续渐进迁移完成后删除
// ============================================

/** @deprecated 使用 STALL_RECOVERY_WAIT_MS */
export const DEGRADED_OBSERVE_MS = 8000
/** @deprecated */
export const RECOVERY_RETRY_INTERVAL_MS = 3000
/** @deprecated */
export const RECOVERY_CONFIRM_MS = 2000
/** @deprecated */
export const RECOVERY_ACTIVE_MS = 1000
/** @deprecated */
export const RECOVERY_TIMEUPDATE_STREAK_WINDOW_MS = 1500
/** @deprecated */
export const RECOVERY_RETRY_MAX = 5
/** @deprecated */
export const STREAM_PENDING_INTERVAL_MS = 3000
/** @deprecated */
export const STREAM_PENDING_INITIAL_RETRY_MS = 1000
/** @deprecated */
export const STREAM_PENDING_INTERVAL_MAX_MS = 30000
/** @deprecated */
export const STREAM_PENDING_MAX_DURATION_MS = 300000
/** @deprecated */
export const HEALTH_WATCHDOG_MS = 5000
/** @deprecated */
export const PLAYBACK_SIGNAL_GRACE_MS = 3000
/** @deprecated */
export const MAX_DEGRADED_RECOVERY_DEFERRALS = 2
/** @deprecated */
export const HEALTHY_STABLE_RESET_MS = 15000
/** @deprecated */
export const VIDEO_STALLED_TIMEOUT_MS = 5000
/** @deprecated */
export const PLAYBACK_CONFIRM_WINDOW_MS = 3000
/** @deprecated */
export const STREAM_PENDING_RECOVERY_DELAY_MS = 2000
/** @deprecated 使用 STALL_RECOVERY_WAIT_MS */
export const M3U8_OBSERVE_WINDOW_MS = 3000
/** @deprecated 使用 STALL_CONFIRM_MS */
export const M3U8_RECOVERY_CONFIRM_MS = 3000

/**
 * HealthMonitor 相关常量集合
 * @deprecated v3.0.0 保留供旧模块兼容
 */
export const HEALTH_MONITOR_CONSTANTS = {
  DEGRADED_OBSERVE_MS,
  RECOVERY_RETRY_INTERVAL_MS,
  RECOVERY_CONFIRM_MS,
  RECOVERY_ACTIVE_MS,
  RECOVERY_TIMEUPDATE_STREAK_WINDOW_MS,
  RECOVERY_RETRY_MAX,
  STREAM_PENDING_INTERVAL_MS,
  STREAM_PENDING_INITIAL_RETRY_MS,
  STREAM_PENDING_INTERVAL_MAX_MS,
  STREAM_PENDING_MAX_DURATION_MS,
  HEALTH_WATCHDOG_MS,
  PLAYBACK_SIGNAL_GRACE_MS,
  MAX_DEGRADED_RECOVERY_DEFERRALS,
  HEALTHY_STABLE_RESET_MS,
  VIDEO_STALLED_TIMEOUT_MS,
}
