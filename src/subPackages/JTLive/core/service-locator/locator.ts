/**
 * Service Locator - 服务定位器
 *
 * @description
 * 统一管理所有单例服务和适配器的创建、获取和销毁。
 * 支持：
 * - 自动单例模式
 * - 依赖注入
 * - 统一生命周期管理
 * - 引用计数
 *
 * @remarks
 * v2.1.0 重构：统一 AdapterManager 到 ServiceLocator
 * - 合并适配器管理功能
 * - 统一的服务注册和获取接口
 * - 简化依赖注入流程
 *
 * @example
 * ```ts
 * // 注册适配器（新功能）
 * import { registerAdapter, getAdapter } from '@jiuwei/livecore-core'
 *
 * registerAdapter('http', myHttpAdapter)
 * const http = getAdapter<IHTTPAdapter>('http')
 *
 * // 注册服务
 * ServiceLocator.register('MessageDispatcher', () => {
 *   return MessageDispatcher.getInstance()
 * })
 *
 * // 获取服务
 * const dispatcher = ServiceLocator.get<MessageDispatcher>('MessageDispatcher')
 *
 * // 销毁服务
 * ServiceLocator.destroy('MessageDispatcher')
 *
 * // 销毁所有服务
 * ServiceLocator.destroyAll()
 * ```
 *
 * @author LiveCore Team
 * @version 2.1.0
 */

import type { IHttpAdapter, IIMAdapter, IUserStoreAdapter } from '../adapters/types'

// 导出类型定义，供外部使用
export type ServiceFactory<T> = () => T
export type ServiceDestructor<T> = (service: T) => void | Promise<void>

/**
 * 服务元数据
 * @internal
 */
interface ServiceMetadata<T> {
  /** 服务实例 */
  instance: T | null
  /** 工厂函数 */
  factory: ServiceFactory<T>
  /** 析构函数 */
  destructor?: ServiceDestructor<T>
  /** 创建时间 */
  createdAt: number
}

/**
 * Service Locator 类
 *
 * @description
 * 统一管理所有单例服务和适配器，支持：
 * - 服务注册
 * - 服务获取（懒加载）
 * - 服务销毁
 * - 引用计数
 * - 适配器管理（v2.1.0 新增）
 */
export class ServiceLocator {
  /** 服务注册表 */
  private static services = new Map<string, ServiceMetadata<any>>()

  /** 服务别名（用于兼容性） */
  private static aliases = new Map<string, string>()

  /**
   * 注册服务
   *
   * @param key - 服务键
   * @param factory - 工厂函数
   * @param destructor - 可选的析构函数
   * @param options - 可选配置
   * @param options.silent - 静默模式，覆盖已存在的服务时不输出警告
   *
   * @example
   * ```ts
   * ServiceLocator.register('MessageDispatcher', () => {
   *   return MessageDispatcher.getInstance()
   * }, (instance) => {
   *   instance.destroy()
   * })
   *
   * // 静默覆盖（适用于适配器重新注册场景）
   * ServiceLocator.register('HTTPAdapter', () => newAdapter, undefined, { silent: true })
   * ```
   */
  static register<T>(
    key: string,
    factory: ServiceFactory<T>,
    destructor?: ServiceDestructor<T>,
    options?: { silent?: boolean },
  ): void {
    const silent = options?.silent ?? false

    if (this.services.has(key) && !silent) {
      console.warn(`服务 "${key}" 已存在，将被覆盖`)
    }

    this.services.set(key, {
      instance: null,
      factory,
      destructor,
      createdAt: Date.now(),
    })

    console.debug(`已注册服务: ${key}`)
  }

  /**
   * 注册服务别名
   *
   * @param alias - 别名
   * @param key - 原服务键
   *
   * @example
   * ```ts
   * ServiceLocator.registerAlias('IMDispatcher', 'MessageDispatcher')
   * const dispatcher = ServiceLocator.get('IMDispatcher') // 实际获取 MessageDispatcher
   * ```
   */
  static registerAlias(alias: string, key: string): void {
    if (!this.services.has(key)) {
      throw new Error(`[ServiceLocator] 无法注册别名 "${alias}" -> "${key}"：目标服务不存在`)
    }

    this.aliases.set(alias, key)
    console.debug(`已注册别名: ${alias} -> ${key}`)
  }

  /**
   * 获取服务（懒加载 + 类型安全）
   *
   * @template T - 服务类型
   * @param key - 服务键
   * @returns 服务实例
   *
   * @example
   * ```ts
   * // 类型安全的使用方式
   * const dispatcher = ServiceLocator.get<MessageDispatcher>('MessageDispatcher')
   * const http = ServiceLocator.get<IHTTPAdapter>('HTTPAdapter')
   *
   * // ⚠️ 不推荐：失去类型安全
   * const service = ServiceLocator.get('MessageDispatcher') as any
   * ```
   */
  static get<T>(key: string): T {
    // 解析别名
    const actualKey = this.aliases.get(key) || key

    const metadata = this.services.get(actualKey)
    if (!metadata) {
      throw new Error(`[ServiceLocator] 服务 "${actualKey}" 未注册`)
    }

    // 懒加载：如果实例不存在，创建它
    if (!metadata.instance) {
      console.debug(`创建服务实例: ${actualKey}`)
      metadata.instance = metadata.factory()
    }

    return metadata.instance as T
  }

  /**
   * 检查服务是否存在
   *
   * @param key - 服务键
   * @returns 是否存在
   */
  static has(key: string): boolean {
    const actualKey = this.aliases.get(key) || key
    return this.services.has(actualKey)
  }

  /**
   * 检查服务实例是否已创建
   *
   * @param key - 服务键
   * @returns 是否已创建
   */
  static isCreated(key: string): boolean {
    const actualKey = this.aliases.get(key) || key
    const metadata = this.services.get(actualKey)
    return metadata?.instance !== null && metadata?.instance !== undefined
  }

  /**
   * 销毁服务
   *
   * @param key - 服务键
   *
   * @example
   * ```ts
   * ServiceLocator.destroy('MessageDispatcher')
   * ```
   */
  static destroy(key: string): void {
    const actualKey = this.aliases.get(key) || key
    const metadata = this.services.get(actualKey)

    if (!metadata) {
      console.warn(`无法销毁服务 "${actualKey}"：服务不存在`)
      return
    }

    // 调用析构函数
    if (metadata.instance && metadata.destructor) {
      try {
        metadata.destructor(metadata.instance)
        console.debug(`已调用析构函数: ${actualKey}`)
      }
      catch (error) {
        console.error(`析构函数执行失败 (${actualKey}):`, error)
      }
    }

    // 清除实例
    metadata.instance = null
    console.debug(`已销毁服务: ${actualKey}`)
  }

  /**
   * 销毁所有服务
   *
   * @example
   * ```ts
   * ServiceLocator.destroyAll()
   * ```
   */
  static destroyAll(): void {
    const keys = Array.from(this.services.keys())

    console.debug(`销毁所有服务 (${keys.length} 个)`)

    keys.forEach((key) => {
      this.destroy(key)
    })
  }

  /**
   * 重置 Service Locator（清空所有服务）
   *
   * @example
   * ```ts
   * ServiceLocator.reset()
   * ```
   */
  static reset(): void {
    console.warn('重置所有服务')
    this.destroyAll()
    this.services.clear()
    this.aliases.clear()
  }

  /**
   * 获取服务信息
   *
   * @param key - 服务键
   * @returns 服务信息
   */
  static getServiceInfo(key: string): {
    isCreated: boolean
    createdAt: number
    age: number
  } | null {
    const actualKey = this.aliases.get(key) || key
    const metadata = this.services.get(actualKey)

    if (!metadata) {
      return null
    }

    return {
      isCreated: metadata.instance !== null,
      createdAt: metadata.createdAt,
      age: Date.now() - metadata.createdAt,
    }
  }

  /**
   * 获取所有已注册的服务键
   *
   * @returns 服务键数组
   */
  static getServiceKeys(): string[] {
    return Array.from(this.services.keys())
  }

  // ============================================
  // 适配器管理方法 ⭐ v2.1.0 新增
  // ============================================

  /**
   * 注册适配器（便捷方法）
   *
   * @param key - 适配器键
   * @param adapter - 适配器实例
   * @param options - 可选配置
   * @param options.silent - 静默模式，覆盖已存在的适配器时不输出警告（默认 true）
   *
   * @description
   * 适配器重新注册是常见场景（如页面切换、房间切换），默认使用静默模式避免日志污染
   *
   * @example
   * ```ts
   * import { httpAdapter } from './adapters/uni-http-adapter'
   * ServiceLocator.registerAdapter('HTTPAdapter', httpAdapter)
   *
   * // 显式显示警告（调试场景）
   * ServiceLocator.registerAdapter('HTTPAdapter', newAdapter, { silent: false })
   * ```
   */
  static registerAdapter<T>(key: string, adapter: T, options?: { silent?: boolean }): void {
    // 默认静默模式（适配器重新注册是常见场景）
    const silent = options?.silent ?? true
    // 注册为服务，但适配器不需要特殊的销毁逻辑
    this.register(key, () => adapter, undefined, { silent })
  }

  /**
   * 获取适配器（便捷方法 + 类型安全）
   *
   * @template T - 适配器类型（必须实现对应的接口）
   * @param key - 适配器键
   * @returns 适配器实例
   *
   * @example
   * ```ts
   * // 推荐方式：使用泛型确保类型安全
   * const http = ServiceLocator.getAdapter<IHTTPAdapter>('HTTPAdapter')
   * const im = ServiceLocator.getAdapter<IIMAdapter>('IMAdapter')
   *
   * // 便捷函数（等效于上面）
   * import { getAdapter } from '@jiuwei/livecore-core'
   * const http = getAdapter<IHTTPAdapter>('http')
   *
   * // ⚠️ 不推荐：失去类型安全
   * const http = ServiceLocator.getAdapter('HTTPAdapter') as any
   * ```
   */
  static getAdapter<T>(key: string): T | null {
    // ✅ v2.1.2: 服务不存在时返回 null，而不是抛出错误
    // 这与类型签名 T | null 保持一致
    if (!this.has(key)) {
      return null
    }
    return this.get<T>(key)
  }

  /**
   * 获取必需的适配器（不存在则抛出错误）
   *
   * @param key - 适配器键
   * @returns 适配器实例
   * @throws 适配器不存在时抛出错误
   *
   * @example
   * ```ts
   * const http = ServiceLocator.getRequiredAdapter<IHTTPAdapter>('HTTPAdapter')
   * ```
   */
  static getRequiredAdapter<T>(key: string): T {
    const adapter = this.getAdapter<T>(key)
    if (!adapter) {
      throw new Error(`[ServiceLocator] 适配器 "${key}" 不存在。请先使用 registerAdapter() 注册此适配器。`)
    }
    return adapter
  }

  /**
   * 清空所有适配器（便捷方法）
   *
   * @example
   * ```ts
   * ServiceLocator.clearAdapters()
   * ```
   */
  static clearAdapters(): void {
    const adapterKeys = [
      ServiceKeys.HTTP_ADAPTER,
      ServiceKeys.IM_ADAPTER,
      ServiceKeys.USER_STORE_ADAPTER,
    ]
    adapterKeys.forEach(key => this.destroy(key))
    console.debug('已清空所有适配器')
  }
}

// ============================================
// 预定义服务键常量
// ============================================

/**
 * 服务键常量
 *
 * @description
 * 统一管理所有服务键，避免硬编码字符串
 */
export const ServiceKeys = {
  /** IM 消息分发器 */
  MESSAGE_DISPATCHER: 'MessageDispatcher',
  /** 评论管理器 */
  COMMENT_MANAGER: 'CommentManager',
  /** 定时器管理器 */
  TIMER_MANAGER: 'TimerManager',
  /** IM 连接管理器 */
  IM_CONNECTION: 'IMConnection',
  /** 虚拟列表管理器 */
  VIRTUAL_LIST: 'VirtualList',

  // ============================================
  // 适配器服务键 ⭐ v2.1.0 新增
  // ============================================
  /** HTTP 适配器 */
  HTTP_ADAPTER: 'HTTPAdapter',
  /** IM 适配器 */
  IM_ADAPTER: 'IMAdapter',
  /** UserStore 适配器 */
  USER_STORE_ADAPTER: 'UserStoreAdapter',
} as const

/**
 * 服务键类型
 */
export type ServiceKey = typeof ServiceKeys[keyof typeof ServiceKeys]

// ============================================
// 适配器便捷函数 (v2.1.0 新增)
// ============================================

/**
 * 旧键名到新键名的映射
 * 支持旧 API ('im', 'http') 向新 API ('IMAdapter', 'HTTPAdapter') 的兼容
 */
const LEGACY_KEY_MAP: Record<string, string> = {
  http: ServiceKeys.HTTP_ADAPTER,
  im: ServiceKeys.IM_ADAPTER,
  userStore: ServiceKeys.USER_STORE_ADAPTER,
}

/**
 * 注册适配器 (便捷函数)
 *
 * @description
 * 支持旧键名 ('im', 'http') 和新键名 ('IMAdapter', 'HTTPAdapter')
 * 当使用旧键名注册时，会自动创建别名以支持两种方式查找
 *
 * 适配器重新注册是常见场景（如页面切换、房间切换），默认使用静默模式
 *
 * @param key - 适配器键名
 * @param adapter - 适配器实例
 * @param options - 可选配置
 * @param options.silent - 静默模式，覆盖时不输出警告（默认 true）
 *
 * @example
 * ```ts
 * import { registerAdapter } from '@jiuwei/livecore-core'
 * // 旧键名 (推荐 - 简短)
 * registerAdapter('im', myIMAdapter)
 * registerAdapter('http', myHttpAdapter)
 * // 新键名 (显式)
 * registerAdapter('IMAdapter', myIMAdapter)
 *
 * // 调试时显示警告
 * registerAdapter('http', newAdapter, { silent: false })
 * ```
 */
export function registerAdapter<T>(key: string, adapter: T, options?: { silent?: boolean }): void {
  // 映射旧键名到新键名
  const serviceKey = LEGACY_KEY_MAP[key] || key

  // 先注册适配器（必须先注册服务，才能创建别名）
  ServiceLocator.registerAdapter(serviceKey, adapter, options)

  // 如果使用旧键名注册，创建别名以支持直接查找
  if (key !== serviceKey) {
    ServiceLocator.registerAlias(key, serviceKey)
  }
}

/**
 * 获取适配器 (便捷函数)
 *
 * @description
 * 支持旧键名 ('im', 'http') 和新键名 ('IMAdapter', 'HTTPAdapter')
 *
 * @example
 * ```ts
 * import { getAdapter, type IHttpAdapter } from '@jiuwei/livecore-core'
 * // 旧键名 (推荐 - 简短)
 * const http = getAdapter<IHttpAdapter>('http')
 * const im = getAdapter<IIMAdapter>('im')
 * ```
 */
export function getAdapter<T>(key: string): T | null {
  // 映射旧键名到新键名
  const serviceKey = LEGACY_KEY_MAP[key] || key
  return ServiceLocator.getAdapter<T>(serviceKey)
}

/**
 * 获取必需的适配器 (便捷函数)
 *
 * @description
 * 支持旧键名 ('im', 'http') 和新键名 ('IMAdapter', 'HTTPAdapter')
 *
 * @example
 * ```ts
 * import { getRequiredAdapter, type IHttpAdapter } from '@jiuwei/livecore-core'
 * // 旧键名 (推荐 - 简短)
 * const http = getRequiredAdapter<IHttpAdapter>('http')
 * const im = getRequiredAdapter<IIMAdapter>('im')
 * ```
 */
export function getRequiredAdapter<T>(key: string): T {
  // 映射旧键名到新键名
  const serviceKey = LEGACY_KEY_MAP[key] || key
  return ServiceLocator.getRequiredAdapter<T>(serviceKey)
}

/**
 * 清空所有适配器 (便捷函数)
 *
 * @description
 * ServiceLocator.clearAdapters 的便捷函数
 *
 * @example
 * ```ts
 * import { clearAdapters } from '@jiuwei/livecore-core'
 * clearAdapters()
 * ```
 */
export function clearAdapters(): void {
  ServiceLocator.clearAdapters()
}

/**
 * 注销适配器 (便捷函数)
 *
 * @description
 * 删除单个适配器。与 clearAdapters() 不同，这个只删除指定的适配器。
 *
 * @param key - 适配器键名
 *
 * @example
 * ```ts
 * import { unregisterAdapter } from '@jiuwei/livecore-core'
 * unregisterAdapter('im')
 * ```
 */
export function unregisterAdapter(key: string): void {
  const serviceKey = LEGACY_KEY_MAP[key] || key
  ServiceLocator.destroy(serviceKey)
}

// ============================================
// 适配器安全获取函数 ⭐ v2.1.1 新增
// ============================================

/**
 * 获取 HTTP 适配器（安全版本，失败返回 null）
 *
 * @description
 * 优先使用提供的适配器，否则从服务定位器获取。
 * 如果获取失败，返回 null 而不是抛出错误。
 * 适用于可选适配器场景。
 *
 * @param providedAdapter - 提供的适配器（可选）
 * @returns HTTP 适配器或 null
 *
 * @example
 * ```ts
 * // 直接使用
 * const http = getHTTPAdapter()
 * if (!http) {
 *   console.error('HTTP 适配器不可用')
 *   return
 * }
 *
 * // 提供适配器
 * const http = getHTTPAdapter(myHttpAdapter)
 * ```
 */
export function getHTTPAdapter(providedAdapter?: IHttpAdapter): IHttpAdapter | null {
  if (providedAdapter)
    return providedAdapter

  try {
    return getAdapter<IHttpAdapter>('http')
  }
  catch (err) {
    console.error('[ServiceLocator] 获取 HTTP 适配器失败:', err)
    return null
  }
}

/**
 * 获取 IM 适配器（安全版本，失败返回 null）
 *
 * @description
 * 优先使用提供的适配器，否则从服务定位器获取。
 * 如果获取失败，返回 null 而不是抛出错误。
 * 适用于可选适配器场景。
 *
 * @param providedAdapter - 提供的适配器（可选）
 * @returns IM 适配器或 null
 *
 * @example
 * ```ts
 * const im = getIMAdapter()
 * if (!im) {
 *   console.error('IM 适配器不可用')
 *   return
 * }
 * ```
 */
export function getIMAdapter(providedAdapter?: IIMAdapter): IIMAdapter | null {
  if (providedAdapter)
    return providedAdapter

  try {
    return getAdapter<IIMAdapter>('im')
  }
  catch (err) {
    console.error('[ServiceLocator] 获取 IM 适配器失败:', err)
    return null
  }
}

/**
 * 获取 UserStore 适配器（安全版本，失败返回 null）
 *
 * @description
 * 优先使用提供的适配器，否则从服务定位器获取。
 * 如果获取失败，返回 null 而不是抛出错误。
 * 适用于可选适配器场景。
 *
 * @param providedAdapter - 提供的适配器（可选）
 * @returns UserStore 适配器或 null
 *
 * @example
 * ```ts
 * const userStore = getUserStoreAdapter()
 * if (!userStore) {
 *   console.error('UserStore 适配器不可用')
 *   return
 * }
 * ```
 */
export function getUserStoreAdapter(providedAdapter?: IUserStoreAdapter): IUserStoreAdapter | null {
  if (providedAdapter)
    return providedAdapter

  try {
    return getAdapter<IUserStoreAdapter>('userStore')
  }
  catch (err) {
    console.error('[ServiceLocator] 获取 UserStore 适配器失败:', err)
    return null
  }
}
