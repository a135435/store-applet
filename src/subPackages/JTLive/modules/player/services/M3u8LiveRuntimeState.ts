/**
 * @module modules/player/services/M3u8LiveRuntimeState
 * @description 小程序直播 m3u8 运行时状态机
 * @author JTLive Team
 * @date 2026-04-26
 * @version 2.0.0
 *
 * @description
 * 参考真机验证 Demo，把 m3u8 真直播链路的运行时状态收敛为显式枚举，
 * 方便后续继续从 useLiveRoomPage 中剥离”状态判断 + overlay + 重试”混合逻辑。
 *
 * @changes v2.0.0
 *   - ✅ 新增枚举常量定义，便于 switch case 和常量引用
 *   - ✅ 保持原有字符串 union 类型，确保向后兼容
 */

// ============================================
// m3u8 直播运行时状态枚举（常量定义）
// ============================================

/**
 * m3u8 直播运行时状态枚举值
 * 用于常量引用和 switch case
 */
export const M3u8LiveRuntimeStateValues = {
  IDLE: 'idle',
  LOADING: 'loading',
  PLAYING: 'playing',
  BUFFERING: 'buffering',
  RETRYING: 'retrying',
  FAILED: 'failed',
} as const

/**
 * m3u8 直播运行时状态类型
 * 保持字符串 union 类型，确保向后兼容
 */
export type M3u8LiveRuntimeState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'buffering'
  | 'retrying'
  | 'failed'

// ============================================
// m3u8 直播运行时事件枚举（常量定义）
// ============================================

/**
 * m3u8 直播运行时事件枚举值
 * 用于常量引用和 switch case
 */
export const M3u8LiveRuntimeEventValues = {
  RESET: 'reset',
  INIT_START: 'init-start',
  STREAM_PENDING: 'stream-pending',
  PLAY: 'play',
  PAUSE: 'pause',
  WAITING: 'waiting',
  RETRY_START: 'retry-start',
  RECOVERING: 'recovering',
  FATAL: 'fatal',
} as const

/**
 * m3u8 直播运行时事件类型
 * 保持字符串 union 类型，确保向后兼容
 */
export type M3u8LiveRuntimeEvent =
  | 'reset'
  | 'init-start'
  | 'stream-pending'
  | 'play'
  | 'pause'
  | 'waiting'
  | 'retry-start'
  | 'recovering'
  | 'fatal'

/**
 * 解析 m3u8 真直播运行时状态迁移。
 *
 * @description
 * 这里故意保持”轻状态机”：
 * - 只收敛页面层真正关心的播放阶段
 * - 不把 HealthMonitor 的内部状态一比一映射进来
 *
 * 这样可以避免页面层继续被底层恢复细节绑死。
 */
export function resolveM3u8LiveRuntimeState(
  current: M3u8LiveRuntimeState,
  event: M3u8LiveRuntimeEvent
): M3u8LiveRuntimeState {
  switch (event) {
    case M3u8LiveRuntimeEventValues.RESET:
      return M3u8LiveRuntimeStateValues.IDLE;
    case M3u8LiveRuntimeEventValues.INIT_START:
    case M3u8LiveRuntimeEventValues.STREAM_PENDING:
      return M3u8LiveRuntimeStateValues.LOADING;
    case M3u8LiveRuntimeEventValues.PLAY:
      return M3u8LiveRuntimeStateValues.PLAYING;
    case M3u8LiveRuntimeEventValues.PAUSE:
    case M3u8LiveRuntimeEventValues.WAITING:
      return current === M3u8LiveRuntimeStateValues.RETRYING ? current : M3u8LiveRuntimeStateValues.BUFFERING;
    case M3u8LiveRuntimeEventValues.RETRY_START:
    case M3u8LiveRuntimeEventValues.RECOVERING:
      return M3u8LiveRuntimeStateValues.RETRYING;
    case M3u8LiveRuntimeEventValues.FATAL:
      return M3u8LiveRuntimeStateValues.FAILED;
    default:
      return current;
  }
}
