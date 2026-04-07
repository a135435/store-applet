/**
 * @module core/cleanup/types
 * @description 清理系统类型定义和工具函数
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 本模块定义清理系统的核心类型和工具函数：
 * 1. 类型重导出：从 manager.ts 重导出所有类型
 * 2. 工具函数：创建清理上下文、判断清理结果等
 * 3. 基类：BaseCleanupHandler 提供清理处理器的基础实现
 *
 * @exports
 * - Types: CleanupContext, CleanupError, CleanupManagerConfig, CleanupResult, ICleanupHandler, PhaseCleanupResult
 * - Enums: CleanupPhase, CleanupReason
 * - Utils: createCleanupContext, isCleanupSuccessful, getCleanupSuccessRate
 * - Base: BaseCleanupHandler, CleanupHandlerConfig
 */

import type { CleanupContext, CleanupPhase, ICleanupHandler } from './manager'

export type {
  CleanupContext,
  CleanupError,
  CleanupManagerConfig,
  CleanupResult,
  ICleanupHandler,
  PhaseCleanupResult,
} from './manager'

export { CleanupPhase, type CleanupReason } from './manager'

// ============================================================================
// 工具函数
// ============================================================================

export function createCleanupContext(
  roomId: string,
  reason: 'user_leave' | 'room_switch' | 'page_unload' | 'error' = 'user_leave',
  data?: Record<string, unknown>,
): CleanupContext {
  return {
    roomId,
    timestamp: Date.now(),
    reason,
    data,
  }
}

export function isCleanupSuccessful(result: import('./manager').CleanupResult): boolean {
  return result.failed === 0
}

export function getCleanupSuccessRate(result: import('./manager').CleanupResult): number {
  const total = result.success + result.failed
  return total > 0 ? result.success / total : 1
}

// ============================================================================
// 基类
// ============================================================================

export abstract class BaseCleanupHandler implements ICleanupHandler {
  abstract id: string
  priority: number = 100
  description?: string

  async cleanup(_phase: CleanupPhase, _context: CleanupContext): Promise<void> {
    // 默认空实现
  }
}

export interface CleanupHandlerConfig {
  priority?: number
  description?: string
  enabled?: boolean
}
