/**
 * @module constants/timing
 * @description 时间窗口与延迟常量
 * @author JTLive Team
 * @date 2026-04-27
 *
 * @description
 * 将分散在代码中的时间常量统一管理，避免：
 * 1. 相同数值在不同位置含义不同
 * 2. 魔法数字难以理解
 * 3. 修改一处需要全局搜索
 */

// ==================== 播放判定窗口 ====================

/** 默认播放守护窗口（毫秒） */
export const DEFAULT_PLAYBACK_GUARD_WINDOW_MS = 3000;

/** 稳定播放判定窗口（毫秒） */
export const STABLE_PLAYBACK_WINDOW_MS = 3000;

/** 健康恢复判定窗口（毫秒） */
export const HEALTH_RECOVERY_WINDOW_MS = 5000;

/** 初始化确认窗口（毫秒） */
export const INIT_CONFIRMED_WINDOW_MS = 5000;

/** 直播稳定恢复最小持续时间（毫秒） */
export const LIVE_STABLE_RECOVERY_MS = 2000;

// ==================== 会话超时 ====================

/** 初始化会话超时（播放器首次加载） */
export const SESSION_TIMEOUT_MS = 8000;

/** 重试会话超时（播放器已重建） */
export const SESSION_TIMEOUT_RETRY_MS = 5000;

// ==================== 冷却时间 ====================

/** 红包强制激活冷却期（毫秒） - 防止并发调用重复触发 */
export const FORCE_ACTIVATION_COOLDOWN_MS = 3000;

/** 非预期暂停恢复信号最大年龄（毫秒） */
export const UNEXPECTED_PAUSE_RECOVERY_SIGNAL_MAX_AGE_MS = 8000;

/** 非预期暂停恢复冷却期（毫秒） */
export const UNEXPECTED_PAUSE_RECOVERY_COOLDOWN_MS = 10000;

// ==================== 延迟时间 ====================

/** 回放切换激活延迟（毫秒） - 等待播放器重建完成 */
export const PLAYBACK_REFRESH_DELAY_MS = 1000;

/** 服务端处理等待时间（毫秒） - 上报后等待服务端处理 */
export const SERVER_PROCESS_WAIT_MS = 2000;

/** 红包队列推进延迟（毫秒） */
export const RED_PACKET_ADVANCE_DELAY_MS = 500;

// ==================== 真机判定窗口 ====================

/** 真机首播等待窗口（毫秒） - 弱网下首帧可能延迟 */
export const REAL_DEVICE_FIRST_PLAY_WINDOW_MS = 30000;

/** 真机稳定判定窗口（毫秒） - 已确认播放后更快检测 */
export const REAL_DEVICE_STABLE_WINDOW_MS = 15000;

/** 真机恢复判定窗口（毫秒） - 平衡恢复时间和检测灵敏度 */
export const REAL_DEVICE_RECOVERY_WINDOW_MS = 25000;

/** 真机健康监视窗口（毫秒） */
export const REAL_DEVICE_HEALTH_MONITOR_WINDOW_MS = 25000;

/** 真机默认窗口（毫秒） - 非真机 m3u8 场景 */
export const REAL_DEVICE_DEFAULT_WINDOW_MS = 20000;

// ==================== 调试日志节流 ====================

/** 播放状态正常日志节流（毫秒） */
export const PLAYBACK_STATUS_NORMAL_LOG_THROTTLE_MS = 10000;

/** 播放状态异常日志节流（毫秒） */
export const PLAYBACK_STATUS_ABNORMAL_LOG_THROTTLE_MS = 3000;

/** 播放事件调试日志节流（毫秒） */
export const PLAYBACK_EVENT_DEBUG_THROTTLE_MS = 3000;

/** 健康监视调试日志节流（毫秒） */
export const HEALTH_MONITOR_DEBUG_THROTTLE_MS = 3000;

// ==================== 健康监视相关 ====================

/** 健康哨兵窗口基础值（毫秒） */
export const HEALTH_WATCHDOG_BASE_MS = 5000;

/** 恢复活跃窗口（毫秒） */
export const RECOVERY_ACTIVE_MS = 1000;

/** 健康监视信号容差（毫秒） - m3u8 直播场景信号抖动缓冲 */
export const HEALTH_MONITOR_SIGNAL_GRACE_MS = 3000;

/** 活动源探测超时（毫秒）- 弱网用户需要更多余量完成 HEAD→GET 降级探测 */
export const ACTIVE_SOURCE_PROBE_TIMEOUT_MS = 5000;

/** 活动源探测观察窗口（毫秒）- 同步 STALL_RECOVERY_WAIT_MS = 3000 */
export const ACTIVE_SOURCE_PROBE_OBSERVE_MS = 3000;

/** 活动源探测恢复窗口（毫秒） */
export const ACTIVE_SOURCE_PROBE_RECOVERY_MS = 3000;

// ==================== 初始化轮询 ====================

/** 初始待定轮询宽限期（毫秒） */
export const INITIAL_PENDING_POLLING_GRACE_MS = 60000;
