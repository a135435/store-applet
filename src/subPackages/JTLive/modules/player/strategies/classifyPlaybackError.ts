/**
 * @module modules/player/strategies/classifyPlaybackError
 * @description 播放错误分级工厂函数（v4.0.0）
 * @date 2026-05-24
 *
 * 统一 m3u8/FLV/mp4 三种策略的错误分级逻辑，
 * 仅 ignore 关键词列表不同，fatal/retry 逻辑共享。
 */

type ErrorInput = { code?: string | number; message?: string; errMsg?: string }
type ErrorLevel = 'ignore' | 'retry' | 'fatal'

const FATAL_CODE_SET = new Set([3, 4, '3', '4'])
const FATAL_KEYWORDS = ['decode', 'format', 'src_not_supported', 'not_supported']

/**
 * 创建错误分级器
 * @param ignoreKeywords 触发 ignore 级别的关键词列表
 */
export function createErrorClassifier(ignoreKeywords: string[]): (error: ErrorInput) => ErrorLevel {
  return function classify(error: ErrorInput): ErrorLevel {
    const msg = String(error.message || error.errMsg || '').toLowerCase()

    if (ignoreKeywords.some(kw => msg.includes(kw))) return 'ignore'

    if (FATAL_CODE_SET.has(error.code) || FATAL_KEYWORDS.some(kw => msg.includes(kw))) return 'fatal'

    return 'retry'
  }
}

/** m3u8 HLS 缓冲波动关键词 */
export const classifyM3u8Error = createErrorClassifier([
  'bufferstallederror', 'bufferappenderror', 'bufferfullerror',
  'levelloadtimeout', 'fragloadtimeout', 'levelloaderror',
  'manifestloaderror', 'fragloaderror',
  'bufferseekoverhole', 'buffernudgeonstall',
])

/** FLV live-player 缓冲波动关键词 */
export const classifyFlvError = createErrorClassifier([
  'bufferstallederror', 'bufferappenderror',
  'levelloadtimeout', 'fragloadtimeout',
])

/** mp4 回放缓冲波动关键词 */
export const classifyMp4Error = createErrorClassifier([
  'bufferstallederror', 'bufferseekoverhole', 'buffernudgeonstall',
])
