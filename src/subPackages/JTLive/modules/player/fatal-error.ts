/**
 * 播放器致命错误判断工具
 *
 * @description
 * 统一的播放器致命错误判断逻辑，用于错误处理和重试机制
 *
 * @module modules/player/utils/fatal-error
 * @version 1.0.0
 * @author LiveCore Team
 */

// ============================================
// 常量定义
// ============================================

/**
 * 致命错误模式列表
 *
 * @description
 * 以下错误被认为是致命的，无法通过重试恢复：
 * - fragparsingerror: HLS 片段解析错误（流格式问题）
 * - manifesterror: HLS 清单解析错误（流源问题）
 * - decodeerror: 视频解码失败（编码格式不支持）
 * - formaterror: 视频格式不支持（容器格式问题）
 * - mediaerror: 媒体错误（当 details 包含致命信息时）
 * - networkerror: 网络错误（流不可达）
 *
 * @see {@link isFatalError}
 */
export const FATAL_ERROR_PATTERNS = [
  'fragparsingerror', // HLS 片段解析错误
  'manifesterror', // HLS 清单解析错误
  'decodeerror', // 解码错误
  'formaterror', // 格式错误
  'mediaerror', // 媒体错误
  'networkerror', // 网络错误
] as const

/**
 * 非致命错误模式列表（白名单）
 *
 * @description
 * 即使匹配了致命错误模式，如果同时也匹配了以下模式，则视为非致命错误（可重试）：
 * - bufferseekoverhole: HLS 缓冲空洞，通常可以通过重试或 seek 恢复
 * - bufferstallederror: 缓冲停滞，播放器通常会自动恢复
 * - buffernudgeonstall: 缓冲微调，播放器通常会自动恢复
 * - levelloadtimeout: 播放列表加载超时，可通过重试恢复
 * - levelloaderror: 播放列表加载错误，可通过重试恢复
 * - manifestloadtimeout: 清单加载超时，可通过重试恢复
 * - manifestloaderror: 清单加载错误，可通过重试恢复
 * - fragloadtimeout: 分片加载超时，可通过重试恢复
 *
 * ⚠️ fragparsingerror 已移除 — 它是真正的解析失败，需要触发业务层重试或致命错误处理
 */
export const NON_FATAL_PATTERNS = [
  'bufferseekoverhole',
  'bufferstallederror',
  'buffernudgeonstall',
  'levelloadtimeout',
  'levelloaderror',
  'manifestloadtimeout',
  'manifestloaderror',
  'fragloadtimeout',
  // v1.1.0 新增：直播场景常见瞬态错误
  'fragloaderror', // 单个分片加载失败，可重试
  'sourcebuffer', // SourceBuffer 操作失败，可重试
] as const

/**
 * 致命错误代码列表
 *
 * @description
 * 标准的播放器错误代码，用于快速判断致命错误
 */
export const FATAL_ERROR_CODES = [
  'DECODE_ERROR', // 视频解码失败
  'FORMAT_ERROR', // 视频格式不支持
  'AUTH_FAILED', // 权限验证失败
] as const

// ============================================
// 类型定义
// ============================================

/**
 * 致命错误模式类型
 */
export type FatalErrorPattern = (typeof FATAL_ERROR_PATTERNS)[number]

/**
 * 致命错误代码类型
 */
export type FatalErrorCode = (typeof FATAL_ERROR_CODES)[number]

// ============================================
// 工具函数
// ============================================

/**
 * 判断错误消息是否包含致命错误
 *
 * @description
 * 检查错误消息（转换为小写）是否包含任何致命错误模式
 *
 * @param errorMsg - 错误消息
 * @returns 是否为致命错误
 *
 * @example
 * ```typescript
 * isFatalError('fragparsingerror: invalid segment')  // true
 * isFatalError('network timeout')                   // false
 * isFatalError('')                                  // false
 * ```
 */
export function isFatalErrorByMessage(errorMsg: string): boolean {
  if (!errorMsg)
    return false

  const lowerMsg = String(errorMsg).toLowerCase()

  // 1. 检查非致命白名单（优先排除）
  if (NON_FATAL_PATTERNS.some(pattern => lowerMsg.includes(pattern))) {
    return false
  }

  // 2. 检查致命错误模式
  return FATAL_ERROR_PATTERNS.some(pattern => lowerMsg.includes(pattern))
}

/**
 * 判断错误代码是否为致命错误
 *
 * @description
 * 检查错误代码是否在致命错误代码列表中
 *
 * @param errorCode - 错误代码
 * @returns 是否为致命错误
 *
 * @example
 * ```typescript
 * isFatalErrorCode('DECODE_ERROR')  // true
 * isFatalErrorCode('NETWORK_ERROR') // false
 * isFatalErrorCode('')              // false
 * ```
 */
export function isFatalErrorCode(errorCode: string): boolean {
  if (!errorCode)
    return false

  const upperCode = String(errorCode).toUpperCase()
  return FATAL_ERROR_CODES.includes(upperCode as FatalErrorCode)
}

/**
 * 综合判断是否为致命错误
 *
 * @description
 * 综合错误代码、错误消息和 fatal 标记来判断是否为致命错误
 *
 * 判断优先级：
 * 1. 显式 fatal 标记（最高优先级）
 * 2. 错误代码匹配
 * 3. 错误消息匹配
 *
 * @param error - 错误对象
 * @returns 是否为致命错误
 *
 * @example
 * ```typescript
 * const error1 = { code: 'DECODE_ERROR', fatal: false }
 * isFatalError(error1)  // true (错误代码匹配)
 *
 * const error2 = { code: 'NETWORK_ERROR', errMsg: 'fragparsingerror' }
 * isFatalError(error2)  // true (错误消息匹配)
 *
 * const error3 = { code: 'NETWORK_ERROR', fatal: true }
 * isFatalError(error3)  // true (显式标记)
 *
 * const error4 = { code: 'NETWORK_ERROR', errMsg: 'timeout' }
 * isFatalError(error4)  // false (无致命特征)
 * ```
 */
export function isFatalError(error: {
  code?: string | number
  errMsg?: string
  message?: string
  fatal?: boolean
  details?: string
}): boolean {
  return isFatalErrorWithContext(error, { isStreamStartRetryPeriod: false })
}

/**
 * 综合判断是否为致命错误（带上下文）
 *
 * @description
 * 在特定上下文中判断错误是否为致命错误：
 * - 推流开始重试期：404 和临时网络错误不应被视为致命
 * - 其他时期：正常判断致命错误
 *
 * 判断优先级：
 * 1. 显式 fatal 标记（最高优先级）
 * 2. 错误代码匹配（排除部分网络错误）
 * 3. 错误消息匹配（排除推流延迟期间的 404）
 *
 * @param error - 错误对象
 * @param context - 上下文信息
 * @returns 是否为致命错误
 *
 * @example
 * ```typescript
 * // 404 错误永远不是致命错误（可重试）
 * const error1 = { errMsg: 'HLS error, type: networkError, details: manifestLoadError, response: {"code":404}' }
 * isFatalErrorWithContext(error1, { isStreamStartRetryPeriod: true })  // false
 * isFatalErrorWithContext(error1, { isStreamStartRetryPeriod: false })  // false
 *
 * // 解码错误始终是致命错误
 * const error2 = { code: 'DECODE_ERROR' }
 * isFatalErrorWithContext(error2, { isStreamStartRetryPeriod: true })  // true
 * ```
 */
export function isFatalErrorWithContext(
  error: {
    code?: string | number
    errMsg?: string
    message?: string
    fatal?: boolean
    details?: string
  },
  context: {
    /** 是否处于推流开始重试期 */
    isStreamStartRetryPeriod?: boolean
  },
): boolean {
  // 1. 检查显式标记（最高优先级）
  if (error.fatal === true) {
    return true
  }

  // 2. 检查错误消息和详情（优先于错误代码检查）
  const errorMsg = String(error.errMsg || error.message || '').toLowerCase()
  const errorDetails = String(error.details || '').toLowerCase()
  const fullErrorText = `${errorMsg} ${errorDetails}`

  // 3. 404 错误永远不是致命错误（可重试）
  // 无论是否在重试期，404 都应该通过重试机制处理
  if (fullErrorText.includes('404')) {
    return false
  }

  // 4. 检查错误代码
  if (error.code && isFatalErrorCode(String(error.code))) {
    return true
  }

  // 5. 推流开始重试期：特殊处理网络错误
  if (context.isStreamStartRetryPeriod) {
    // 推流刚开始时，以下错误是正常的（推流有延迟）：
    // - manifestLoadError + networkError：推流还未就绪
    // - 单纯的网络超时：可能需要等待更长时间
    const isStreamStartNormalError
      = (fullErrorText.includes('networkerror') && fullErrorText.includes('manifestloaderror'))
        || (fullErrorText.includes('networkerror') && fullErrorText.includes('timeout'))

    if (isStreamStartNormalError) {
      return false // 推流延迟期间的正常错误，不视为致命
    }
  }

  return isFatalErrorByMessage(fullErrorText)
}

/**
 * 获取致命错误的可读描述
 *
 * @description
 * 根据错误消息返回对应的可读描述
 *
 * @param errorMsg - 错误消息
 * @returns 错误描述，如果不是致命错误则返回 null
 *
 * @example
 * ```typescript
 * getFatalErrorDescription('fragparsingerror: invalid segment')
 * // 返回: 'HLS 片段解析错误'
 *
 * getFatalErrorDescription('decodeerror')
 * // 返回: '解码错误'
 *
 * getFatalErrorDescription('network timeout')
 * // 返回: null
 * ```
 */
export function getFatalErrorDescription(errorMsg: string): string | null {
  if (!errorMsg)
    return null

  const lowerMsg = String(errorMsg).toLowerCase()

  const descriptions: Record<string, string> = {
    fragparsingerror: 'HLS 片段解析错误',
    manifesterror: 'HLS 清单解析错误',
    decodeerror: '解码错误',
    formaterror: '格式错误',
    mediaerror: '媒体错误',
    networkerror: '网络错误',
  }

  for (const [pattern, description] of Object.entries(descriptions)) {
    if (lowerMsg.includes(pattern)) {
      return description
    }
  }

  return null
}

// ============================================
// 强制刷新错误检测
// ============================================

/**
 * 检查是否为 bufferSeekOverHole 错误
 *
 * @description
 * 这种错误通常发生在 HLS 流中，表示缓冲区寻址越界（跳过了空洞）。
 * 此类错误通常需要销毁并重新创建播放器才能恢复。
 *
 * @param error - 错误对象
 */
export function isBufferSeekOverHoleError(error: { errMsg?: string, message?: string }): boolean {
  const msg = String(error.errMsg || error.message || '').toLowerCase()
  return msg.includes('bufferseekoverhole')
}

/**
 * 检查是否为 fragLoadTimeOut 错误
 *
 * @description
 * 这种错误通常发生在 HLS 流中，表示分片加载超时。
 * 在网络不稳定的情况下，这可能导致播放卡死，通常需要销毁并重新创建播放器才能恢复。
 *
 * @param error - 错误对象
 */
export function isFragLoadTimeOutError(error: { errMsg?: string, message?: string }): boolean {
  const msg = String(error.errMsg || error.message || '').toLowerCase()
  return msg.includes('fragloadtimeout')
}

/**
 * 检查是否为 levelLoadError 错误
 *
 * @description
 * 这种错误通常发生在 HLS 流中，表示加载播放列表（m3u8）失败。
 * 如果是 404 错误，通常意味着流地址失效或文件未生成。
 * 强制销毁并重新创建播放器可以清理底层缓存，避免假死循环。
 *
 * @param error - 错误对象
 */
export function isLevelLoadError(error: { errMsg?: string, message?: string }): boolean {
  const msg = String(error.errMsg || error.message || '').toLowerCase()
  return msg.includes('levelloaderror') || msg.includes('manifestloaderror')
}

/**
 * 检查是否为 PIPELINE_ERROR_EXTERNAL_RENDERER_FAILED (code 4)
 *
 * @description
 * 这是一个 Android 平台的视频渲染错误，通常发生在应用后台切换或 Surface 销毁时。
 * 此错误需要强制重建播放器组件（销毁重建）才能恢复。
 */
export function isPipelineError(error: { code?: string | number, errMsg?: string, message?: string }): boolean {
  const code = Number(error.code)
  const msg = String(error.errMsg || error.message || '').toUpperCase()
  return code === 4 || msg.includes('PIPELINE_ERROR_EXTERNAL_RENDERER_FAILED')
}

/**
 * 判断是否为通用网络波动错误（非真正的致命错误）
 *
 * @description
 * 直播场景中，短暂的 HTTP 超时、连接重置等都会产生 networkError，
 * 但它们本质上可通过重试恢复。只有真正的解码/格式错误才不可恢复。
 *
 * 判定规则：
 * - 包含 networkError 但不包含 decodeerror/formaterror → 网络波动
 * - 纯超时（timeout 但无具体解析错误） → 网络波动
 * - HTTP 状态码类错误（404、502、503 等）→ 网络波动
 *
 * @param error - 错误对象
 * @returns 是否为通用网络波动错误
 */
export function isGenericNetworkError(error: { errMsg?: string, message?: string, details?: string, code?: string | number }): boolean {
  const msg = String(error.errMsg || error.message || '').toLowerCase()
  const details = String(error.details || '').toLowerCase()
  const fullText = `${msg} ${details}`

  // 解码/格式错误不是网络波动
  if (fullText.includes('decodeerror') || fullText.includes('formaterror') || fullText.includes('fragparsingerror')) {
    return false
  }

  // 包含 networkError 但不含解码/格式错误 → 网络波动
  if (fullText.includes('networkerror')) {
    return true
  }

  // 纯超时类错误
  if (fullText.includes('timeout') && !fullText.includes('decode')) {
    return true
  }

  // HTTP 状态码类错误（仅在 response/status 上下文中匹配，避免误匹配错误码如 -45001）
  if (/["'\s:](4\d\d|5\d\d)\b/.test(fullText)) {
    return true
  }

  return false
}

/**
 * 检查是否需要强制销毁播放器并重新创建的错误
 *
 * @description
 * 包含 bufferSeekOverHole, fragLoadTimeOut, levelLoadError 和 PIPELINE_ERROR 等顽固性错误。
 * 这些错误仅靠简单的 retry() 往往无法恢复，必须销毁 VideoContext 才能彻底解决。
 *
 * @param error - 错误对象
 * @returns 是否需要强制刷新播放器
 */
export function isForceReloadError(error: { code?: string | number, errMsg?: string, message?: string, details?: string }): boolean {
  return (
    isBufferSeekOverHoleError(error)
    || isFragLoadTimeOutError(error)
    || isLevelLoadError(error)
    || isPipelineError(error)
  )
}
