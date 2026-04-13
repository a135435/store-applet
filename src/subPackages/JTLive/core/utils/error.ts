/**
 * @module core/utils/error
 * @description 错误处理工具 - 统一的错误处理和包装机制
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 提供统一的错误处理和包装机制，用于异步函数的错误捕获和上下文增强。
 * 支持模块/方法标识、错误码、附加数据、重新抛出等配置。
 *
 * @features
 * - 异步包装：wrapAsync 捕获异步函数错误并增强上下文
 * - 上下文错误：createContextualError 创建带上下文的错误
 * - 网络判断：isNetworkError 判断是否为网络错误
 * - 错误日志：自动打印结构化错误日志
 * - 可配置性：WrapAsyncOptions 支持多种配置
 *
 * @interface WrapAsyncOptions
 * - module: 模块名称（用于日志）
 * - method: 方法名称（用于日志）
 * - code: 错误代码
 * - data: 附加数据
 * - rethrow: 是否重新抛出错误（默认 false）
 *
 * @function wrapAsync
 * - 包装异步函数，统一处理错误
 * - 打印结构化错误日志
 * - 支持重新抛出或静默处理
 *
 * @function createContextualError
 * - 创建带上下文的错误
 * - 支持 cause（原始错误）链
 *
 * @function isNetworkError
 * - 判断是否为网络错误
 * - 检测 network/timeout/fetch/abort 关键词
 *
 * @example
 * ```ts
 * import { wrapAsync, createContextualError, isNetworkError } from '@/subPackages/JTLive/core/utils/error'
 *
 * // 包装异步函数
 * const result = await wrapAsync(
 *   async () => fetchData(),
 *   { module: 'DataService', method: 'fetch', code: 'FETCH_FAILED' }
 * )
 *
 * // 创建带上下文的错误
 * throw createContextualError('请求失败', { url: '/api/data' }, originalError)
 *
 * // 判断网络错误
 * if (isNetworkError(error)) {
 *   // 处理网络错误
 * }
 * ```
 */


/**
 * 错误包装选项
 */
export interface WrapAsyncOptions {
  /** 模块名称 */
  module?: string
  /** 方法名称 */
  method?: string
  /** 错误代码 */
  code?: string
  /** 附加数据 */
  data?: Record<string, any>
  /** 是否重新抛出错误 */
  rethrow?: boolean
}

/**
 * 包装异步函数，统一处理错误
 *
 * @param fn 要执行的异步函数
 * @param options 错误处理选项
 */
export async function wrapAsync<T>(
  fn: () => Promise<T>,
  options: WrapAsyncOptions = {},
): Promise<T> {
  const { module, method, code, data, rethrow = false } = options

  try {
    return await fn()
  }
  catch (error: unknown) {
    const errorInfo = {
      module,
      method,
      code: code || 'UNKNOWN_ERROR',
      data,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    }

    console.error(`[${module || 'Unknown'}][${method || 'Unknown'}] 错误:`, errorInfo)

    if (rethrow) {
      throw error
    }

    // 返回 undefined 但保持类型安全
    return undefined as T
  }
}

/**
 * 创建带上下文的错误
 */
export function createContextualError(
  message: string,
  context: Record<string, any> = {},
  cause?: Error,
): Error {
  const error = new Error(message)
  Object.assign(error, { context, cause })
  return error
}

/**
 * 判断是否为网络错误
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    return (
      message.includes('network')
      || message.includes('timeout')
      || message.includes('fetch')
      || message.includes('abort')
    )
  }
  return false
}
