/**
 * 错误处理工具
 *
 * @description
 * 提供统一的错误处理和包装机制
 *
 * @version 1.0.0
 * @date 2026-04-02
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
