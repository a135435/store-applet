/**
 * @module modules/player/playerConstants
 * @description 播放器模块统一常量配置（v4.0.0）
 * @date 2026-05-24
 *
 * @changes v4.0.0
 *   - 新增 LivePlayerStateCode 状态码常量
 *   - 新增 FLV_LOADING_CONFIRM_MS
 *   - 删除所有 @deprecated 旧常量
 *   - 删除 HEALTH_MONITOR_CONSTANTS / M3U8_PROBE_CONSTANTS 分组导出
 */

// ============================================
// live-player statechange 状态码
// ============================================

/** live-player @statechange 状态码 */
export const LivePlayerStateCode = {
  CONNECTING: 2001,
  FIRST_FRAME: 2003,
  PLAY: 2004,
  PAUSE: 2006,
  LOADING: 2007,
  RESUME: 2008,
} as const

/** live-player 严重错误码 */
export const LivePlayerCriticalErrorCodes = [-2301, 2101, 2102, 3001, 3002, 3003, 3005] as const

// ============================================
// 卡顿检测与恢复配置
// ============================================

/** m3u8 waiting 后短观察窗：先等 3s 观察是否自动恢复 */
export const STALL_RECOVERY_WAIT_MS = 3000

/** m3u8 probe 成功后 play 恢复确认超时 */
export const STALL_CONFIRM_MS = 3000

/** FLV 2007(Loading) 后等待 2004/2008 恢复信号的超时 */
export const FLV_LOADING_CONFIRM_MS = 12000

// ============================================
// 自动重试配置
// ============================================

/** 最大自动重试次数 */
export const MAX_AUTO_RETRY = 5

/** 退避延迟序列（2s / 4s / 8s / 16s / 20s） */
export const RETRY_DELAYS_MS = [2000, 4000, 8000, 16000, 20000]

// ============================================
// 协议切换（flv / m3u8）配置
// ============================================

/**
 * 协议切换后起播稳定窗口（毫秒）。
 * 切换协议会触发 playerKey++ 强制 BasePlayer 重挂载，此窗口内锁定 isSwitchingFormat，
 * 等待原生 context 重建与起播稳定，防止连点 / 与 retry、线路切换交错导致 src 与 context 类型错配。
 */
export const FORMAT_SWITCH_STABILIZE_MS = 800

// ============================================
// sourceProbe 探测配置
// ============================================

/** 主动探测超时时间（5s：弱网用户需要更多余量完成 HEAD→GET 降级探测） */
export const M3U8_PROBE_TIMEOUT_MS = 5000

// ============================================
// 错误处理配置
// ============================================

/** 播放会话确认超时（init 场景） */
export const SESSION_TIMEOUT_MS = 8000

/** 播放会话确认超时（retry 场景） */
export const SESSION_TIMEOUT_RETRY_MS = 4000

/** 会话确认轮询间隔 */
export const SESSION_POLL_INTERVAL_MS = 200

/** 默认最大重试次数 */
export const DEFAULT_MAX_RETRY_COUNT = 3

// ============================================
// mp4 回放策略配置
// ============================================

/** mp4 timeupdate 连续信号恢复要求 */
export const MP4_TIMEUPDATE_RECOVERY_STREAK = 2

/** mp4 timeupdate 连续信号窗口 */
export const MP4_TIMEUPDATE_STREAK_WINDOW_MS = 1500

// ============================================
// 向后兼容别名
// ============================================

/** @deprecated 使用 FLV_LOADING_CONFIRM_MS 或 STALL_CONFIRM_MS */
export const LOADING_CONFIRM_MS = FLV_LOADING_CONFIRM_MS
