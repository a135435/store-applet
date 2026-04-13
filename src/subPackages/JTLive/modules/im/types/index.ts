/**
 * @module modules/im/types
 * @description IM 类型定义统一导出 - 配置、消息、TIM SDK 类型
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 2.0.0
 *
 * @description
 * IM Module 类型定义统一导出（重构版）。
 * v2.0.0 优化：从 6 个文件合并为 3 个文件。
 *
 * @exports
 * - config.ts: SDK配置 + API类型
 * - message.ts: 消息 + 评论 + Store类型
 * - tim.ts: TIM SDK类型（保留，外部依赖）
 *
 * @note
 * TIMMessage 与 message.ts 中的 TIMMessage 可能冲突，
 * 如需使用 TIM SDK 类型，请单独导入为 TIMSDKMessage。
 *
 * @example
 * ```ts
 * import { SDKConfig, CommentItem, IMMessagePayload } from '@/subPackages/JTLive/modules/im/types'
 *
 * // SDK 配置
 * const config: SDKConfig = {
 *   SDKAppID: 123456,
 *   userID: 'user-1',
 *   userSig: 'xxx',
 *   imGroupId: 'group-1'
 * }
 *
 * // 评论项
 * const comment: CommentItem = {
 *   id: '1',
 *   comment: '测试评论',
 *   nickname: '用户',
 *   img: 'avatar.png'
 * }
 * ```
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
