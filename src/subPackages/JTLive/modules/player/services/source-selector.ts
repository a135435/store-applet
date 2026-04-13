/**
 * @module modules/player/services/source-selector
 * @description 播放源选择器
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 根据播放地址和环境选择合适的播放器类型。
 * 分析 URL 格式（FLV/M3U8/RTMP）并结合播放模式决定使用 live-player 或 video。
 *
 * @features
 * - URL 分析：检测 .flv/.m3u8/rtmp:// 格式
 * - 类型决策：decidePlayerType 函数返回播放器类型
 * - 模式支持：支持 live/rtc/video 等播放模式
 * - 环境适配：根据 enableLivePlayer 配置决定
 * - 自动降级：M3U8 强制使用 video，FLV/RTMP 优先 live-player
 *
 * @function decidePlayerType
 * @param url: 播放地址
 * @param mode: 播放模式
 * @param enableLivePlayer: 是否启用 live-player
 * @returns: PlayerType (VIDEO 或 LIVE_PLAYER)
 *
 * @decision-rules
 * 1. M3U8 格式 → 强制使用 video
 * 2. RTMP/FLV + enableLivePlayer → 使用 live-player
 * 3. RTC 模式 + enableLivePlayer → 使用 live-player
 * 4. 默认 → 使用 video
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
