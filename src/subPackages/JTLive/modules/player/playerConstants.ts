/**
 * @module modules/player/playerConstants
 * @description 播放器模块统一常量配置
 * @author JTLive Team
 * @date 2026-04-27
 *
 * @description
 * 播放器模块的所有超时、重试、窗口等常量统一配置。
 * 替代分散在 PlayerHealthMonitor、M3u8ActiveProbeRecovery、sourceProbe 等文件中的硬编码值。
 *
 * @usage
 * - 调整超时参数只需修改此文件
 * - 保持常量语义化命名，便于理解用途
 */

// ============================================
// HealthMonitor 状态超时配置
// ============================================

/** DEGRADED 观察窗口：卡顿/缓冲后等待自恢复的时间 */
export const DEGRADED_OBSERVE_MS = 8000

/** RECOVERING / FATAL 自动静默重试间隔 */
export const RECOVERY_RETRY_INTERVAL_MS = 8000

/** RECOVERING play() 后等待恢复确认窗口 */
export const RECOVERY_CONFIRM_MS = 2000

/** RECOVERING 成功判定窗口（严格：要求当前仍在活跃） */
export const RECOVERY_ACTIVE_MS = 1000

/** RECOVERING / DEGRADED 下 timeupdate 连续判定窗口 */
export const RECOVERY_TIMEUPDATE_STREAK_WINDOW_MS = 1500

/** RECOVERING / FATAL 自动静默重试总次数 */
export const RECOVERY_RETRY_MAX = 5

/** STREAM_PENDING 轮询间隔 */
export const STREAM_PENDING_INTERVAL_MS = 3000

/** STREAM_PENDING 首次轮询延迟：首播未就绪场景优先尽快再试一次 */
export const STREAM_PENDING_INITIAL_RETRY_MS = 1000

/** STREAM_PENDING 轮询间隔上限（指数退避） */
export const STREAM_PENDING_INTERVAL_MAX_MS = 30000

/** STREAM_PENDING 最大持续时间（5 分钟） */
export const STREAM_PENDING_MAX_DURATION_MS = 300000

/** HEALTHY 状态下健康哨兵窗口（滑动窗口） */
export const HEALTH_WATCHDOG_MS = 5000

/** 播放信号检查的 grace 时间（真机环境下额外缓冲） */
export const PLAYBACK_SIGNAL_GRACE_MS = 3000

/** DEGRADED 升级 RECOVERING 的最大延迟次数 */
export const MAX_DEGRADED_RECOVERY_DEFERRALS = 2

/** 从故障恢复到 HEALTHY 后，需要持续稳定多长时间才重置重试预算 */
export const HEALTHY_STABLE_RESET_MS = 15000

/** VIDEO_STALLED 画面停滞超时（声音继续但画面卡住） */
export const VIDEO_STALLED_TIMEOUT_MS = 5000

// ============================================
// M3u8 主动探测恢复配置
// ============================================

/** 主动探测超时时间 */
export const M3U8_PROBE_TIMEOUT_MS = 8000

/** 短观察窗时间：waiting/pause 后先观察是否自恢复 */
export const M3U8_OBSERVE_WINDOW_MS = 1000

/** 恢复确认超时：probe 成功后 play 等待恢复信号 */
export const M3U8_RECOVERY_CONFIRM_MS = 3000

// ============================================
// 错误处理配置
// ============================================

/** 播放活跃保护窗口：刚确认活跃时瞬态错误降级为 IGNORE */
export const PLAYBACK_ACTIVE_PROTECTION_MS = 8000

/** 播放会话确认窗口：isPlaybackConfirmed 检查用 */
export const PLAYBACK_CONFIRM_WINDOW_MS = 3000

/** ✅ v2.1.3 新增：STREAM_PENDING 延迟恢复确认窗口 */
export const STREAM_PENDING_RECOVERY_DELAY_MS = 2000

// ============================================
// 重试策略配置
// ============================================

/** 默认最大重试次数 */
export const DEFAULT_MAX_RETRY_COUNT = 5

// ============================================
// 常量导出分组
// ============================================

/**
 * HealthMonitor 相关常量集合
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

/**
 * M3u8 探测恢复相关常量集合
 */
export const M3U8_PROBE_CONSTANTS = {
  PROBE_TIMEOUT_MS: M3U8_PROBE_TIMEOUT_MS,
  OBSERVE_WINDOW_MS: M3U8_OBSERVE_WINDOW_MS,
  RECOVERY_CONFIRM_MS: M3U8_RECOVERY_CONFIRM_MS,
}

/**
 * 错误处理相关常量集合
 */
export const ERROR_HANDLER_CONSTANTS = {
  PLAYBACK_ACTIVE_PROTECTION_MS,
  PLAYBACK_CONFIRM_WINDOW_MS,
  DEFAULT_MAX_RETRY_COUNT,
}