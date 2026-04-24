/**
 * @module modules/im/parsers
 * @description IM 消息解析器
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 负责将 TIM SDK 原始消息解析为标准化的 IMMessagePayload 格式。
 * 支持的消息类型：
 * - TIMTextElem: 文本消息
 * - TIMCustomElem: 自定义消息（评论、控制消息、营销消息等）
 *
 * @features
 * - 类型解析：文本消息、自定义消息、兜底消息
 * - 类型标准化：字符串类型映射到数字类型
 * - 依赖注入：通过 setDependencies 注入上下文依赖
 * - 安全解析：JSON 解析失败时返回 null
 * - 字段映射：nickname/memberId/img/comment 等字段标准化
 * - 扩展字段：支持 title/status/duration/count 等业务字段
 *
 * @class MessageParser
 * - setDependencies: 设置依赖对象
 * - parse: 解析消息（返回 IMMessagePayload 数组）
 * - parseTextMessage: 解析文本消息
 * - parseCustomMessage: 解析自定义消息
 * - parseFallbackMessage: 解析兜底消息
 */

import type {
  IMMessagePayload,
  MessageDispatcherDependencies,
  TIMMessage,
} from '../types'
import { COMMENT_TYPE_MAP, CommentTypeEnum } from '../constants/comment'
import { CommentUserEnum } from '@/services/api/S/comments'

export type ParsedMessage = IMMessagePayload

function safeParseJSON(value?: string): Record<string, any> | null {
  if (!value)
    return null

  try {
    return JSON.parse(value)
  }
  catch {
    return null
  }
}

function normalizeType(rawType: unknown): number | string {
  if (typeof rawType === 'number') {
    return rawType
  }

  if (typeof rawType === 'string') {
    const asNumber = Number(rawType)
    if (!Number.isNaN(asNumber)) {
      return asNumber
    }
    return COMMENT_TYPE_MAP[rawType] || rawType
  }

  return CommentTypeEnum.comment
}

function createBasePayload(message: TIMMessage): IMMessagePayload {
  return {
    id: String(message.ID || `${message.from}-${message.time}`),
    category: 'custom',
    type: CommentTypeEnum.comment,
    sender: {
      id: String(message.from || ''),
      nickname: message.nick,
      avatar: message.avatar,
    },
    content: {},
    timestamp: Number(message.time || 0) * 1000 || Date.now(),
    raw: message,
  }
}

export class MessageParser {
  private dependencies: MessageDispatcherDependencies | null = null

  setDependencies(dependencies: MessageDispatcherDependencies | null): void {
    this.dependencies = dependencies
  }

  parse(message: TIMMessage): IMMessagePayload[] {
    if (!message) {
      return []
    }

    if (message.type === 'TIMTextElem') {
      return [this.parseTextMessage(message)]
    }

    if (message.type === 'TIMCustomElem') {
      return this.parseCustomMessage(message)
    }

    return [this.parseFallbackMessage(message)]
  }

  private parseTextMessage(message: TIMMessage): IMMessagePayload {
    const payload = createBasePayload(message)
    const text = String(message.payload?.text || '')

    return {
      ...payload,
      category: 'text',
      type: COMMENT_TYPE_MAP.text,
      comment: text,
      nickname: message.nick,
      memberId: payload.sender.id,
      img: message.avatar,
      content: {
        text,
      },
    }
  }

  private parseCustomMessage(message: TIMMessage): IMMessagePayload[] {
    const customData = safeParseJSON(message.payload?.data)
      || safeParseJSON(message.payload?.userDefinedField)

    if (!customData) {
      return [this.parseFallbackMessage(message)]
    }

    const payload = createBasePayload(message)
    const type = normalizeType(customData.type ?? customData.msgType ?? customData.messageType)
    const nickname = customData.nickName || customData.nickname || message.nick
    const memberId = String(customData.memberId || customData.sender || message.from || '')
    const img = (customData.img && customData.img !== '0')
      ? customData.img
      : (customData.avatar && customData.avatar !== '0')
        ? customData.avatar
        : (message.avatar && message.avatar !== '0')
          ? message.avatar
          : ''
    const comment = customData.comment || customData.text || customData.content || ''
    // 支持两种字段名：groupMgrId 和 groupMgrId
    const groupMgrId = customData.groupMgrId ?? customData.groupMgrId ?? customData.groupMgrID

    // 根据 groupMgrId 计算 level（兼容旧逻辑）
    // CommentUserEnum: Streamer=100, StreamMgr=200
    const numericId = Number(groupMgrId)
    const level = customData.level ?? (
      numericId === CommentUserEnum.Streamer ? 0 : // 主播
      numericId === CommentUserEnum.StreamMgr ? 2 : // 管理员
      1 // 普通观众
    )

    return [{
      ...payload,
      category: 'custom',
      type,
      businessType: typeof type === 'number' ? type : undefined,
      comment,
      memberId,
      nickname,
      img,
      groupMgrId,
      level,
      payloadData: customData,
      sender: {
        id: memberId,
        nickname,
        avatar: img,
      },
      content: {
        text: typeof comment === 'string' ? comment : undefined,
        data: customData,
      },
      title: customData.title,
      status: customData.status,
      duration: customData.duration,
      count: customData.count,
      amount: customData.amount,
      reason: customData.reason,
      targetUserId: customData.targetUserId,
      goodsId: customData.goodsId,
      productId: customData.productId,
      explainStatus: customData.explainStatus,
      packetId: customData.packetId,
      lotteryId: customData.lotteryId,
      couponId: customData.couponId,
      welfareId: customData.welfareId,
      points: customData.points,
      // 评论引用字段
      atReceiver: customData.atReceiver,
      atContent: customData.atContent,
    }]
  }

  private parseFallbackMessage(message: TIMMessage): IMMessagePayload {
    const payload = createBasePayload(message)
    const text = String(message.payload?.text || message.payload?.data || '')

    return {
      ...payload,
      category: 'system',
      type: COMMENT_TYPE_MAP.system,
      comment: text,
      nickname: message.nick,
      memberId: payload.sender.id,
      img: message.avatar,
      content: {
        text,
        data: {
          dependencies: this.dependencies ? 'ready' : 'empty',
        },
      },
    }
  }
}

export function parseIMMessage(message: TIMMessage): ParsedMessage[] {
  return new MessageParser().parse(message)
}
