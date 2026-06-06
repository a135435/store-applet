/**
 * @module modules/watch/index
 * @description 观看时长系统模块导出
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 */

// 类型定义
export * from './types'

// 状态机
export { WatchSessionEngine } from './WatchSessionEngine'

// 播放器门禁适配器
export { PlayerWatchGate } from './PlayerWatchGate'
export type {
  ExternalResumeCheckResult,
  ResumeCheckCode,
  ResumeCheckResult,
  ResumeCheckScene,
} from './PlayerWatchGate'

// 上报器
export { WatchReporter } from './WatchReporter'
export { WatchReportQueue } from './WatchReportQueue'
export type {
  WatchReportTask,
  WatchReportTaskSource,
  WatchReportTaskStatus,
  WatchReportStorage,
} from './WatchReportQueue'

// 编排器
export { WatchLifecycleOrchestrator } from './WatchLifecycleOrchestrator'
