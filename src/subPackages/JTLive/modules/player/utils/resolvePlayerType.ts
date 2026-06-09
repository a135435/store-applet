/**
 * @module modules/player/utils/resolvePlayerType
 * @description 播放器能力类型统一判断函数
 * @author JTLive Team
 * @date 2026-04-17
 * @version 1.0.0
 *
 * @description
 * 统一播放器能力判断逻辑，供各层复用：
 * - useLiveInit: 初始化时判断
 * - useLiveRoomPage: 页面层判断
 * - LiveRoomContent: 页面层组件分流前的能力判断
 *
 * @design
 * 播放器类型判断优先级：
 * 1. MP4 格式 → VIDEO（小程序页面层再分流到 Mp4PlaybackPlayer）
 * 2. M3U8 格式 → VIDEO（小程序直播依赖 video 承载）
 * 3. FLV 格式 + enableFlvLivePlayer → LIVE_PLAYER（由 FORCE_CONVERT_FLV_TO_M3U8 配置控制）
 * 4. 真直播模式（playType=1 非循环）→ VIDEO（小程序直播链路仍是 video-based）
 * 5. 循环模式 → VIDEO（回放链路需要 video 事件能力）
 * 6. 默认 → VIDEO（安全选择）
 *
 * @note
 * 当前项目中：
 * - FORCE_CONVERT_FLV_TO_M3U8=true（默认）: FLV→M3U8，使用 <video> 播放
 * - FORCE_CONVERT_FLV_TO_M3U8=false: 保留 FLV，使用 <live-player> 播放（低延迟，需资质）
 * - BasePlayer 负责直播链路，Mp4PlaybackPlayer 负责 mp4 回放链路
 */

import { PlayerType } from '../types'

// ============================================
// 静态正则表达式常量（避免重复创建）
// ============================================

/** MP4 格式正则 */
const MP4_REGEX = /\.mp4(?=([?#]|$))/i
/** M3U8 格式正则 */
const M3U8_REGEX = /\.m3u8(?=([?#]|$))/i
/** FLV 格式正则 */
const FLV_REGEX = /\.flv(?=([?#]|$))/i

/**
 * 播放器类型判断参数
 */
export interface ResolvePlayerTypeOptions {
  /** 媒体地址 */
  mediaSrc: string
  /** 播放类型（0=录播，1=直播） */
  playType: number
  /** 是否循环模式 */
  isStreamCycleMode: boolean
  /** 是否启用 FLV live-player 模式（由 FORCE_CONVERT_FLV_TO_M3U8 配置取反） */
  enableFlvLivePlayer?: boolean
}

/**
 * 判断是否为 MP4 格式
 *
 * @param src - 媒体地址
 * @returns 是否为 MP4 格式
 */
export function isMp4Src(src: string): boolean {
  return MP4_REGEX.test((src || '').toLowerCase())
}

/**
 * 判断是否为 M3U8 格式
 *
 * @param src - 媒体地址
 * @returns 是否为 M3U8 格式
 */
export function isM3u8Src(src: string): boolean {
  return M3U8_REGEX.test((src || '').toLowerCase())
}

/**
 * 判断是否为 FLV 格式
 *
 * @param src - 媒体地址
 * @returns 是否为 FLV 格式
 */
export function isFlvSrc(src: string): boolean {
  return FLV_REGEX.test((src || '').toLowerCase())
}

/**
 * 播放地址格式转换：FLV → M3U8
 *
 * @param src - 原始播放地址
 * @param forceConvert - 是否强制转换，默认 true
 * @returns 转换后的地址（forceConvert 为 false 时原样返回）
 */
export function normalizePlaybackSrc(src: string, forceConvert: boolean = true): string {
  if (!src || !forceConvert) return src
  return src.replace(/\.flv(?=([?#]|$))/i, '.m3u8')
}

/**
 * 统一播放器能力判断函数
 *
 * @description
 * 根据媒体地址格式和播放模式判断播放器能力类型。
 * 当前函数只负责判断应否走 VIDEO 能力，不负责页面层最终组件分流：
 * 1. 小程序直播 m3u8 仍需 VIDEO 承载
 * 2. mp4 回放也需 VIDEO 事件能力，但最终由 Mp4PlaybackPlayer 接管
 * 3. LIVE_PLAYER 不适合作为当前主链路的默认能力
 *
 * @param options - 判断参数
 * @returns 播放器类型
 *
 * @example
 * ```typescript
 * const playerType = resolvePlayerType({
 *   mediaSrc: 'https://example.com/live.flv',
 *   playType: 1,
 *   isStreamCycleMode: false
 * })
 * // 返回 PlayerType.VIDEO
 * ```
 */
export function resolvePlayerType(options: ResolvePlayerTypeOptions): PlayerType {
  const { mediaSrc, playType, isStreamCycleMode, enableFlvLivePlayer } = options
  const src = (mediaSrc || '').toLowerCase()

  // ✅ 1. MP4 格式使用 VIDEO（live-player 不支持 MP4）
  if (isMp4Src(src)) {
    return PlayerType.VIDEO
  }

  // ✅ 2. M3U8 格式使用 VIDEO（兼容性更好）
  if (isM3u8Src(src)) {
    return PlayerType.VIDEO
  }

  // ✅ 3. FLV 格式 + 启用 live-player 模式 → LIVE_PLAYER
  if (isFlvSrc(src) && enableFlvLivePlayer) {
    return PlayerType.LIVE_PLAYER
  }

  // ✅ 4. 真直播模式（playType=1 非循环）：小程序直播链路仍以 VIDEO 能力为主
  if (playType === 1 && !isStreamCycleMode) {
    return PlayerType.VIDEO
  }

  // ✅ 5. 循环模式使用 VIDEO（支持 timeupdate 事件）
  if (isStreamCycleMode) {
    return PlayerType.VIDEO
  }

  // ✅ 6. 默认使用 VIDEO（安全选择，支持所有场景）
  return PlayerType.VIDEO
}

/**
 * 判断当前是否为"回放类"模式（录播 或 直播回放）
 *
 * @description
 * 这类模式下进度由 timeupdate 事件驱动，tick() 仅累加上报计时。
 *
 * @param playType - 播放类型
 * @param hasLivePlayback - 是否有直播回放
 * @returns 是否为回放类模式
 */
export function isPlaybackLikeMode(playType: number, hasLivePlayback: number): boolean {
  // 录播（playType=0）
  if (playType === 0) {
    return true
  }
  // 直播回放（playType=1 + hasLivePlayback=1）
  if (playType === 1 && hasLivePlayback === 1) {
    return true
  }
  return false
}

/**
 * 判断当前是否为真直播模式
 *
 * @description
 * 真直播模式下：
 * - 进度由 tick() 主定时器驱动
 * - handleTimeUpdate 跳过处理
 * - 播放器强制自动播放
 *
 * @param playType - 播放类型
 * @param isStreamCycleMode - 是否循环模式
 * @returns 是否为真直播模式
 */
export function isTrueLiveMode(playType: number, isStreamCycleMode: boolean): boolean {
  return playType === 1 && !isStreamCycleMode
}
