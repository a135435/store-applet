/**
 * CleanupManager - 统一清理管理器
 *
 * @description
 * 管理 LiveCore 所有模块的清理逻辑，解决分散的 onUnmounted 问题
 *
 * @features
 * - 三阶段清理：PRE_STOP → STOP → RESET
 * - 并行执行：阶段内处理器并行执行
 * - 超时保护：防止单个处理器阻塞
 * - 错误隔离：单个处理器失败不影响其他
 * - 防重复：自动防止重复清理
 *
 * @module core/cleanup/manager
 */

import { globalTimerRegistry, TimerNamespace } from '../utils/timers/registry'

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 清理阶段枚举
 */
export enum CleanupPhase {
  /** 阶段 1: 准备停止 */
  PRE_STOP = 'pre_stop',
  /** 阶段 2: 停止服务 */
  STOP = 'stop',
  /** 阶段 3: 重置状态 */
  RESET = 'reset',
}

/**
 * 超时状态
 */
export interface TimeoutState {
  timedOut: boolean
}

/**
 * 清理原因
 */
export type CleanupReason = 'user_leave' | 'room_switch' | 'page_unload' | 'page_hide' | 'error'

/**
 * 清理上下文
 */
export interface CleanupContext {
  roomId: string
  timestamp: number
  reason: CleanupReason
  data?: Record<string, unknown>
}

/**
 * 清理处理器接口
 */
export interface ICleanupHandler {
  id: string
  cleanup: (phase: CleanupPhase, context: CleanupContext) => Promise<void> | void
  priority?: number
  description?: string
}

/**
 * 清理错误详情
 */
export interface CleanupError {
  handlerId: string
  phase: CleanupPhase
  error: Error
}

/**
 * 阶段清理结果
 */
export interface PhaseCleanupResult {
  phase: CleanupPhase
  success: number
  failed: number
  errors: CleanupError[]
  duration: number
}

/**
 * 清理结果
 */
export interface CleanupResult {
  success: number
  failed: number
  errors: CleanupError[]
  duration: number
  phases?: PhaseCleanupResult[]
}

/**
 * 清理管理器配置
 */
export interface CleanupManagerConfig {
  parallel: boolean
  timeout: number
  verbose: boolean
}

// ============================================================================
// CleanupManager 类
// ============================================================================

class CleanupManager {
  private config: CleanupManagerConfig
  private handlers = new Map<CleanupPhase, ICleanupHandler[]>()
  private isCleaning = false
  private cleanupLockTimeout: ReturnType<typeof setTimeout> | null = null

  constructor(config: Partial<CleanupManagerConfig> = {}) {
    this.config = {
      parallel: true,
      timeout: 5000,
      verbose: true,
      ...config,
    }
    console.debug('[CleanupManager] 初始化完成', this.config)
  }

  register(phase: CleanupPhase, handler: ICleanupHandler): void {
    if (!this.handlers.has(phase)) {
      this.handlers.set(phase, [])
    }
    const handlers = this.handlers.get(phase)!
    handlers.push(handler)
    handlers.sort((a, b) => (a.priority || 100) - (b.priority || 100))
    console.debug(`[CleanupManager] 注册处理器: ${phase} / ${handler.id}`)
  }

  async cleanup(context: CleanupContext): Promise<CleanupResult> {
    const startTime = Date.now()
    const result: CleanupResult = {
      success: 0,
      failed: 0,
      errors: [],
      duration: 0,
      phases: [],
    }

    if (this.isCleaning) {
      console.warn('[CleanupManager] 清理正在进行，跳过重复调用')
      return result
    }

    this.isCleaning = true
    this.cleanupLockTimeout = setTimeout(() => {
      if (this.isCleaning) {
        console.error('[CleanupManager] 清理超时，强制释放锁')
        this.isCleaning = false
      }
    }, 30000)

    try {
      for (const phase of [CleanupPhase.PRE_STOP, CleanupPhase.STOP, CleanupPhase.RESET]) {
        const phaseStart = Date.now()
        console.debug(`[CleanupManager] >>>>>>>>>>>>> ${phase}: 开始执行`)
        const phaseResult = await this.executePhase(phase, context)
        const phaseDuration = Date.now() - phaseStart
        result.phases!.push({ phase, ...phaseResult, duration: phaseDuration })
        result.success += phaseResult.success
        result.failed += phaseResult.failed
        result.errors.push(...phaseResult.errors)
        console.debug(`[CleanupManager] ${phase}: 完成`, { success: phaseResult.success, failed: phaseResult.failed })
      }
      result.duration = Date.now() - startTime
      return result
    }
    catch (err) {
      console.error('[CleanupManager] 清理失败:', err)
      throw err
    }
    finally {
      if (this.cleanupLockTimeout) {
        clearTimeout(this.cleanupLockTimeout)
        this.cleanupLockTimeout = null
      }
      this.isCleaning = false
    }
  }

  private async executePhase(
    phase: CleanupPhase,
    context: CleanupContext,
  ): Promise<{ success: number, failed: number, errors: CleanupError[] }> {
    const handlers = this.handlers.get(phase)
    if (!handlers || handlers.length === 0) {
      return { success: 0, failed: 0, errors: [] }
    }

    const promises = handlers.map((handler) => {
      const timeoutState: TimeoutState = { timedOut: false }
      let timeoutReject: ((error: Error) => void) | null = null
      const timeoutPromise = new Promise<void>((_, reject) => {
        timeoutReject = reject
      })

      const timeoutId = globalTimerRegistry.setTimeout(
        TimerNamespace.CORE,
        () => {
          timeoutState.timedOut = true
          const error = new Error(`[CleanupManager] ${handler.id} 执行超时`)
          error.name = 'TimeoutError'
          if (timeoutReject)
            timeoutReject(error)
        },
        this.config.timeout,
        `CleanupManager - ${handler.id}`,
      )

      const executePromise = this.safeExecute(handler, phase, context, timeoutState)
      return Promise.race([executePromise, timeoutPromise]).finally(() => {
        globalTimerRegistry.clearTimeout(timeoutId)
        timeoutReject = null
      })
    })

    const results = await Promise.allSettled(promises)
    let success = 0
    let failed = 0
    const errors: CleanupError[] = []

    results.forEach((r, index) => {
      if (r.status === 'fulfilled') {
        success++
      }
      else {
        failed++
        const error = r.reason instanceof Error ? r.reason : new Error(String(r.reason))
        errors.push({ handlerId: handlers[index].id, phase, error })
      }
    })

    return { success, failed, errors }
  }

  private async safeExecute(
    handler: ICleanupHandler,
    phase: CleanupPhase,
    context: CleanupContext,
    timeoutState?: TimeoutState,
  ): Promise<void> {
    if (timeoutState?.timedOut) {
      const error = new Error(`[CleanupManager] ${handler.id} 已被取消`)
      error.name = 'AbortError'
      throw error
    }

    try {
      await handler.cleanup(phase, context)
      if (timeoutState?.timedOut) {
        console.warn(`[CleanupManager] ${phase}: ${handler.id} 执行完成但已被标记为超时`)
        return
      }
      console.debug(`[CleanupManager] ${phase}: ${handler.id} 完成`)
    }
    catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err
      }
      console.error(`[CleanupManager] ${phase}: ${handler.id} 失败:`, err)
      throw err
    }
  }

  unregister(phase: CleanupPhase, handlerId: string): void {
    const handlers = this.handlers.get(phase)
    if (handlers) {
      const index = handlers.findIndex(h => h.id === handlerId)
      if (index !== -1) {
        handlers.splice(index, 1)
      }
    }
  }

  clear(): void {
    this.handlers.clear()
  }

  resetLock(): void {
    if (this.isCleaning) {
      this.isCleaning = false
    }
    if (this.cleanupLockTimeout) {
      clearTimeout(this.cleanupLockTimeout)
      this.cleanupLockTimeout = null
    }
  }

  getHandlerCount(phase?: CleanupPhase): number {
    if (phase) {
      return this.handlers.get(phase)?.length || 0
    }
    let total = 0
    for (const handlers of this.handlers.values()) {
      total += handlers.length
    }
    return total
  }
}

// ============================================================================
// 公共工具函数
// ============================================================================

/**
 * 判断是否应该跳过清理
 */
export function shouldSkipCleanup(
  phase: CleanupPhase,
  context: CleanupContext,
): boolean {
  if (context.reason === 'page_unload') {
    return false
  }
  if (context.reason === 'page_hide') {
    return phase !== CleanupPhase.PRE_STOP
  }
  return false
}

// ============================================================================
// 单例导出
// ============================================================================

export const cleanupManager = new CleanupManager()
