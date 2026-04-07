/**
 * IM Module - 类型定义统一导出（重构版）
 *
 * @description
 * v2.0.0 优化：从 6 个文件合并为 3 个文件
 * - config.ts: SDK 配置 + API 类型
 * - message.ts: 消息 + 评论 + Store 类型
 * - tim.ts: TIM SDK 类型（保留，外部依赖）
 *
 * @author LiveCore Team
 * @version 2.0.0
 */

// ============================================
// 配置类型
// ============================================
export * from './config'

// ============================================
// 消息类型
// ============================================
export * from './message'

// ============================================
// TIM SDK 类型
// ============================================
// 注意：TIMMessage 与 message.ts 中的 TIMMessage 可能冲突
// 如需使用 TIM SDK 类型，请单独导入
export type {
  TIMChatInstance,
  TIMEventType,
  TIMMessageListResponse,
  TIMNetworkState,
  TIMResponse,
  TIMSDK,
  TIMMessage as TIMSDKMessage,
} from './tim'
