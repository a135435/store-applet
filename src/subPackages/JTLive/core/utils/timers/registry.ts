/**
 * @module core/utils/timers/registry
 * @description 全局定时器注册中心 - 统一管理所有定时器的创建、清除和追踪
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 提供全局定时器的统一管理机制，支持 setTimeout、setInterval、requestAnimationFrame
 * 和自定义定时器的注册、清除和追踪。采用命名空间隔离不同模块的定时器，
 * 支持内存泄漏检测和统计分析。
 *
 * @features
 * - 命名空间隔离：TimerNamespace 支持 ROOM/PLAYER/IM/UI/PRODUCT/CORE/NETWORK/USER
 * - 定时器类型：TIMEOUT/INTERVAL/ANIMATION_FRAME/CUSTOM 四种类型
 * - 单例模式：GlobalTimerRegistry.getInstance() 获取全局唯一实例
 * - 自动注册：setTimeout/setInterval/requestAnimationFrame 自动注册元数据
 * - 批量清除：clearAll 支持按命名空间/类型批量清除
 * - 内存泄漏检测：detectMemoryLeaks 检测超过 5 分钟未清除的定时器
 * - 统计信息：getStats 获取定时器数量统计
 * - 跨平台兼容：兼容 Node.js、小程序、浏览器环境
 *
 * @class GlobalTimerRegistry
 * - getInstance: 获取单例实例
 * - setTimeout: 创建超时定时器（自动注册元数据）
 * - setInterval: 创建间隔定时器（自动注册元数据）
 * - requestAnimationFrame: 创建动画帧定时器
 * - registerCustom: 注册自定义定时器
 * - clearTimeout/clearInterval/cancelAnimationFrame: 清除定时器
 * - clearAll: 批量清除定时器（支持命名空间/类型过滤）
 * - unregister: 取消注册（根据类型自动调用对应清除方法）
 * - getStats: 获取统计信息
 * - detectMemoryLeaks: 检测内存泄漏
 *
 * @example
 * ```ts
 * import { globalTimerRegistry, TimerNamespace } from './registry'
 *
 * // 创建定时器
 * const timerId = globalTimerRegistry.setTimeout(
 *   TimerNamespace.PLAYER,
 *   () => console.log('播放器超时'),
 *   5000,
 *   '播放器超时检测'
 * )
 *
 * // 创建间隔定时器
 * const intervalId = globalTimerRegistry.setInterval(
 *   TimerNamespace.IM,
 *   () => console.log('IM心跳'),
 *   3000,
 *   'IM心跳检测'
 * )
 *
 * // 清除指定命名空间的定时器
 * globalTimerRegistry.clearAll({ namespace: TimerNamespace.PLAYER })
 *
 * // 检测内存泄漏
 * const leaks = globalTimerRegistry.detectMemoryLeaks()
 * if (leaks.length > 0) {
 *   console.warn('发现内存泄漏:', leaks)
 * }
 * ```
 */

// ============================================
// 类型定义
// ============================================

// 跨平台 Timer ID 类型（兼容 Node.js 和小程序环境）
export type TimerId = ReturnType<typeof setTimeout> | number
export type IntervalId = ReturnType<typeof setInterval> | number

export enum TimerNamespace {
  ROOM = 'room',
  PLAYER = 'player',
  IM = 'im',
  UI = 'ui',
  PRODUCT = 'product',
  CORE = 'core',
  NETWORK = 'network',
  USER = 'user',
}

export enum RegistryTimerType {
  TIMEOUT = 'timeout',
  INTERVAL = 'interval',
  ANIMATION_FRAME = 'animation_frame',
  CUSTOM = 'custom',
}

export interface TimerMetadata {
  namespace: TimerNamespace
  type: RegistryTimerType
  id: TimerId | IntervalId | string
  handler: (...args: any[]) => any
  createdAt: number
  description?: string
  cleared: boolean
}

export interface ClearOptions {
  namespace?: TimerNamespace
  type?: RegistryTimerType
  debug?: boolean
}

export interface TimerStats {
  total: number
  byNamespace: Record<TimerNamespace, number>
  byType: Record<RegistryTimerType, number>
  cleared: number
}

// ============================================
// 全局定时器注册中心类
// ============================================

export class GlobalTimerRegistry {
  private static instance: GlobalTimerRegistry | null = null
  private timers: Map<TimerId | IntervalId | string, TimerMetadata>
  private nativeAPI: {
    setTimeout: typeof setTimeout
    setInterval: typeof setInterval
    clearTimeout: typeof clearTimeout
    clearInterval: typeof clearInterval
    requestAnimationFrame: typeof requestAnimationFrame | undefined | any
    cancelAnimationFrame: typeof cancelAnimationFrame | undefined | any
  }

  private constructor() {
    this.timers = new Map()
    const globalObj = (typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : {})) as any

    this.nativeAPI = {
      setTimeout: setTimeout ? setTimeout.bind(globalObj) : globalObj.setTimeout?.bind(globalObj),
      setInterval: setInterval ? setInterval.bind(globalObj) : globalObj.setInterval?.bind(globalObj),
      clearTimeout: clearTimeout ? clearTimeout.bind(globalObj) : globalObj.clearTimeout?.bind(globalObj),
      clearInterval: clearInterval ? clearInterval.bind(globalObj) : globalObj.clearInterval?.bind(globalObj),
      requestAnimationFrame: typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame.bind(globalObj) : globalObj.requestAnimationFrame?.bind(globalObj),
      cancelAnimationFrame: typeof cancelAnimationFrame !== 'undefined' ? cancelAnimationFrame.bind(globalObj) : globalObj.cancelAnimationFrame?.bind(globalObj),
    }
  }

  static getInstance(): GlobalTimerRegistry {
    if (!GlobalTimerRegistry.instance) {
      GlobalTimerRegistry.instance = new GlobalTimerRegistry()
    }
    return GlobalTimerRegistry.instance
  }

  setTimeout<T extends (...args: any[]) => any>(
    namespace: TimerNamespace,
    handler: T,
    delay: number,
    description?: string,
  ): ReturnType<typeof setTimeout> {
    const timerId = this.nativeAPI.setTimeout(() => {
      this.markAsCleared(timerId)
      handler()
    }, delay)

    this.registerMetadata({
      namespace,
      type: RegistryTimerType.TIMEOUT,
      id: timerId,
      handler,
      createdAt: Date.now(),
      description,
      cleared: false,
    })

    return timerId
  }

  setInterval<T extends (...args: any[]) => any>(
    namespace: TimerNamespace,
    handler: T,
    interval: number,
    description?: string,
  ): IntervalId {
    const timerId = this.nativeAPI.setInterval(handler, interval) as IntervalId

    this.registerMetadata({
      namespace,
      type: RegistryTimerType.INTERVAL,
      id: timerId,
      handler,
      createdAt: Date.now(),
      description,
      cleared: false,
    })

    return timerId
  }

  requestAnimationFrame<T extends () => void>(
    namespace: TimerNamespace,
    handler: T,
    description?: string,
  ): ReturnType<typeof requestAnimationFrame> {
    if (typeof this.nativeAPI.requestAnimationFrame !== 'function') {
      return this.setTimeout(namespace, handler, 16, description || 'RAF fallback') as any
    }

    const frameId = this.nativeAPI.requestAnimationFrame(() => {
      this.markAsCleared(frameId as any)
      handler()
    })

    this.registerMetadata({
      namespace,
      type: RegistryTimerType.ANIMATION_FRAME,
      id: frameId as any,
      handler,
      createdAt: Date.now(),
      description,
      cleared: false,
    })

    return frameId
  }

  registerCustom(
    namespace: TimerNamespace,
    id: string | number,
    handler: () => void,
    description?: string,
  ): void {
    this.registerMetadata({
      namespace,
      type: RegistryTimerType.CUSTOM,
      id,
      handler,
      createdAt: Date.now(),
      description,
      cleared: false,
    })
  }

  clearTimeout(timerId: TimerId): void {
    this.nativeAPI.clearTimeout(timerId)
    this.timers.delete(timerId)
  }

  clearInterval(timerId: IntervalId): void {
    this.nativeAPI.clearInterval(timerId)
    this.timers.delete(timerId)
  }

  cancelAnimationFrame(frameId: ReturnType<typeof requestAnimationFrame>): void {
    if (typeof this.nativeAPI.cancelAnimationFrame === 'function') {
      this.nativeAPI.cancelAnimationFrame(frameId)
    }
    else {
      this.nativeAPI.clearTimeout(frameId as any)
    }
    this.timers.delete(frameId as any)
  }

  clearCustom(id: string | number): void {
    const metadata = this.timers.get(id)
    if (metadata?.type === RegistryTimerType.CUSTOM) {
      metadata.handler()
      this.timers.delete(id)
    }
  }

  unregister(id: TimerId | IntervalId | string): void {
    const metadata = this.timers.get(id)
    if (!metadata) return

    switch (metadata.type) {
      case RegistryTimerType.TIMEOUT:
        this.clearTimeout(id as TimerId)
        break
      case RegistryTimerType.INTERVAL:
        this.clearInterval(id as IntervalId)
        break
      case RegistryTimerType.ANIMATION_FRAME:
        this.cancelAnimationFrame(id as ReturnType<typeof requestAnimationFrame>)
        break
      case RegistryTimerType.CUSTOM:
        this.clearCustom(id as string | number)
        break
    }
  }

  clearAll(options: ClearOptions = {}): void {
    const { namespace, type, debug = false } = options
    let clearedCount = 0
    const toDelete: Array<TimerId | IntervalId | string> = []

    this.timers.forEach((metadata, id) => {
      if (namespace && metadata.namespace !== namespace) return
      if (type && metadata.type !== type) return
      toDelete.push(id)
    })

    toDelete.forEach((id) => {
      this.unregister(id)
      clearedCount++
    })

    if (debug) {
      console.log(`[GlobalTimerRegistry] 清除了 ${clearedCount} 个定时器`)
    }
  }

  private registerMetadata(metadata: TimerMetadata): void {
    this.timers.set(metadata.id, metadata)
  }

  private markAsCleared(id: TimerId | IntervalId | string): void {
    const metadata = this.timers.get(id)
    if (metadata) {
      metadata.cleared = true
      this.timers.delete(id)
    }
  }

  getStats(): TimerStats {
    const stats: TimerStats = {
      total: this.timers.size,
      byNamespace: {} as Record<TimerNamespace, number>,
      byType: {} as Record<RegistryTimerType, number>,
      cleared: 0,
    }

    Object.values(TimerNamespace).forEach((ns) => {
      stats.byNamespace[ns] = 0
    })
    Object.values(RegistryTimerType).forEach((type) => {
      stats.byType[type] = 0
    })

    this.timers.forEach((metadata) => {
      stats.byNamespace[metadata.namespace]++
      stats.byType[metadata.type]++
      if (metadata.cleared) stats.cleared++
    })

    return stats
  }

  getTimers(): TimerMetadata[] {
    return Array.from(this.timers.values())
  }

  hasActiveTimers(): boolean {
    return this.timers.size > 0
  }

  detectMemoryLeaks(): TimerMetadata[] {
    const FIVE_MINUTES = 5 * 60 * 1000
    const now = Date.now()
    const leaks: TimerMetadata[] = []

    this.timers.forEach((metadata) => {
      if (!metadata.cleared && now - metadata.createdAt > FIVE_MINUTES) {
        leaks.push(metadata)
      }
    })

    return leaks
  }
}

export const globalTimerRegistry = GlobalTimerRegistry.getInstance()

export default GlobalTimerRegistry
