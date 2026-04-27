/**
 * @module modules/player/services/M3u8LiveRuntimeState
 * @description 小程序直播 m3u8 运行时状态机
 * @author JTLive Team
 * @date 2026-04-26
 *
 * @description
 * 参考真机验证 Demo，把 m3u8 真直播链路的运行时状态收敛为显式枚举，
 * 方便后续继续从 useLiveRoomPage 中剥离“状态判断 + overlay + 重试”混合逻辑。
 */

export type M3u8LiveRuntimeState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'buffering'
  | 'retrying'
  | 'failed';

export type M3u8LiveRuntimeEvent =
  | 'reset'
  | 'init-start'
  | 'stream-pending'
  | 'play'
  | 'pause'
  | 'waiting'
  | 'retry-start'
  | 'recovering'
  | 'fatal';

/**
 * 解析 m3u8 真直播运行时状态迁移。
 *
 * @description
 * 这里故意保持“轻状态机”：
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
    case 'reset':
      return 'idle';
    case 'init-start':
    case 'stream-pending':
      return 'loading';
    case 'play':
      return 'playing';
    case 'pause':
    case 'waiting':
      return current === 'retrying' ? current : 'buffering';
    case 'retry-start':
    case 'recovering':
      return 'retrying';
    case 'fatal':
      return 'failed';
    default:
      return current;
  }
}
