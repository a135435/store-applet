/**
 * 播放源选择器
 *
 * @description
 * 根据播放地址和环境选择合适的播放器类型
 *
 * @version 1.0.0
 * @date 2026-04-02
 */

import { PlayerType } from '../types'

/**
 * 播放模式类型（从 types.ts 导入，避免重复定义）
 */
import type { PlayMode } from '../types'

/**
 * 根据播放地址和模式决定播放器类型
 *
 * @param url 播放地址
 * @param mode 播放模式
 * @param enableLivePlayer 是否启用 live-player
 */
export function decidePlayerType(
  url: string,
  mode: PlayMode,
  enableLivePlayer: boolean,
): PlayerType {
  // 检查 URL 格式
  const isFLV = url.includes('.flv')
  const isM3U8 = url.includes('.m3u8')
  const isRTMP = url.startsWith('rtmp://')

  // M3U8 格式强制使用 video
  if (isM3U8) {
    return PlayerType.VIDEO
  }

  // RTMP 和 FLV 使用 live-player（如果启用）
  if ((isRTMP || isFLV) && enableLivePlayer) {
    return PlayerType.LIVE_PLAYER
  }

  // RTC 模式使用 live-player
  if (mode === 'rtc' && enableLivePlayer) {
    return PlayerType.LIVE_PLAYER
  }

  // 默认使用 video
  return PlayerType.VIDEO
}
