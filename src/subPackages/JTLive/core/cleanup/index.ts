/**
 * @module core/cleanup
 * @description 清理系统模块统一导出
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 本模块是 JTLive Core 的清理系统，提供：
 * 1. 统一清理管理器（CleanupManager）：管理所有模块的清理逻辑
 * 2. 三阶段清理：PRE_STOP → STOP → RESET
 * 3. 并行执行：阶段内处理器并行执行，提升清理效率
 * 4. 超时保护：防止单个处理器阻塞整体清理流程
 * 5. 错误隔离：单个处理器失败不影响其他处理器
 * 6. 防重复机制：自动防止重复清理
 *
 * @exports
 * - cleanupManager: 清理管理器单例
 * - shouldSkipCleanup: 判断是否应该跳过清理
 * - CleanupPhase: 清理阶段枚举（PRE_STOP, STOP, RESET）
 * - BaseCleanupHandler: 清理处理器基类
 * - createCleanupContext: 创建清理上下文
 * - isCleanupSuccessful: 判断清理是否成功
 * - getCleanupSuccessRate: 获取清理成功率
 *
 * @example
 * ```ts
 * import {
 *   cleanupManager,
 *   CleanupPhase,
 *   BaseCleanupHandler,
 *   createCleanupContext
 * } from '@/subPackages/JTLive/core/cleanup'
 *
 * // 1. 定义清理处理器
 * class MyCleanupHandler extends BaseCleanupHandler {
 *   id = 'my-cleanup-handler'
 *   priority = 100
 *
 *   async cleanup(phase, context) {
 *     if (phase === CleanupPhase.STOP) {
 *       // 执行清理逻辑
 *       console.log('清理中...', context.roomId)
 *     }
 *   }
 * }
 *
 * // 2. 注册处理器
 * cleanupManager.register(CleanupPhase.STOP, new MyCleanupHandler())
 *
 * // 3. 执行清理
 * const context = createCleanupContext('room-123', 'user_leave')
 * const result = await cleanupManager.cleanup(context)
 *
 * // 4. 检查结果
 * if (isCleanupSuccessful(result)) {
 *   console.log('清理成功')
 * }
 * ```
 */

export { cleanupManager } from './manager'

export {
  type CleanupContext,
  type CleanupError,
  type CleanupManagerConfig,
  CleanupPhase,
  type CleanupReason,
  type CleanupResult,
  type ICleanupHandler,
  type PhaseCleanupResult,
} from './types'
