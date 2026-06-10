/**
 * @module modules/player/strategies/createPlaybackStrategy
 * @description 播放策略工厂（v4.0.0）
 * @date 2026-05-24
 *
 * 根据 URL 格式 + 平台 + 播放类型选择策略：
 * 1. 小程序 + 真直播 + FLV → MpLiveFlvPlaybackStrategy
 * 2. 小程序 + 真直播 + m3u8/FLV(转m3u8) → MpLiveM3u8PlaybackStrategy
 * 3. 小程序 + 直播回放 + mp4 → MpLiveReplayMp4PlaybackStrategy
 * 4. 其他 → MpLiveReplayMp4PlaybackStrategy（通用回放）
 */

import { MpLiveM3u8PlaybackStrategy } from './MpLiveM3u8PlaybackStrategy'
import { MpLiveFlvPlaybackStrategy } from './MpLiveFlvPlaybackStrategy'
import { MpLiveReplayMp4PlaybackStrategy } from './MpLiveReplayMp4PlaybackStrategy'
import type { PlaybackStrategy, CreatePlaybackStrategyOptions } from './types'

const MP4_REGEX = /\.mp4(?=([?#]|$))/i
const M3U8_REGEX = /\.m3u8(?=([?#]|$))/i
const FLV_REGEX = /\.flv(?=([?#]|$))/i

export function createPlaybackStrategy(options: CreatePlaybackStrategyOptions): PlaybackStrategy {
  const src = (options.mediaSrc || '').toLowerCase()
  const isMiniProgram = options.platform === 'mp-weixin'
  const isMp4 = MP4_REGEX.test(src)
  const isM3u8 = M3U8_REGEX.test(src)
  const isFlv = FLV_REGEX.test(src)
  const isTrueLive = options.playType === 1 && options.hasLivePlayback !== 1
  const isLiveReplay = options.playType === 1 && options.hasLivePlayback === 1

  // 小程序真直播 FLV（不转 m3u8，走 live-player）
  if (isMiniProgram && isTrueLive && isFlv && !isM3u8) {
    return MpLiveFlvPlaybackStrategy
  }

  // 小程序真直播 m3u8（纯 m3u8 流走 video 组件）
  if (isMiniProgram && isTrueLive && isM3u8) {
    return MpLiveM3u8PlaybackStrategy
  }

  // 小程序直播回放 mp4
  if (isMiniProgram && isLiveReplay && isMp4) {
    return MpLiveReplayMp4PlaybackStrategy
  }

  // 其他场景统一走 mp4 回放策略
  return MpLiveReplayMp4PlaybackStrategy
}
