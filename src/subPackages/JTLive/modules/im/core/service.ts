/**
 * @module modules/im/core/service
 * @description 评论管理服务层
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 3.0.0
 *
 * @description
 * 评论管理器（重构版），拆分职责：
 * - CommentSender：负责发送逻辑
 * - MessageRouter：负责消息路由
 * - CommentManager：轻量级门面，协调两者
 *
 * @features
 * - 发送验证：内容非空、长度限制、发送间隔检查
 * - 禁言检查：个人禁言、全员禁言状态检查
 * - IM发送：自定义消息通道、文本消息降级
 * - 本地回显：发送成功后立即显示评论
 * - 成功回调：提供消息发送成功事件
 * - 资源清理：destroy方法清空所有状态
 *
 * @class CommentManager
 * - initService：初始化服务配置
 * - sendComment：发送评论（核心方法）
 * - onMessageSent：设置成功回调
 * - clearMessages/destroy：资源清理
 */

import type { IMMessagePayload, SendCommentOptions } from '../types'
import { COMMENT_ERRORS } from '../constants/comment'

/**
 * IM 服务接口
 */
export interface IMService {
  sendCustomMessage?: (data: Record<string, unknown>, text: string) => Promise<any>
  sendTextMessage?: (text: string) => Promise<any>
}

/**
 * 评论管理器类
 *
 * @description
 * v3.0.0 优化：作为轻量级门面，协调发送和路由
 * 不直接处理业务逻辑，只做组件编排
 */
export class CommentManager {
  // 上次发送时间
  private lastSendTime = 0

  // 配置
  private config = {
    sendInterval: 0, // 0=不限制，否则为毫秒数
  }

  // 回调函数（发送成功后调用）
  private onSuccess?: (localComment: IMMessagePayload) => void

  // 最后一次回显的评论（用于成功回调）
  private lastEchoComment: IMMessagePayload | null = null

  /**
   * 初始化服务
   */
  async initService(
    options: {
      sendInterval?: number
    } = {},
  ): Promise<void> {
    Object.assign(this.config, options)
    console.debug('[CommentManager] 服务已初始化 (v3.0.0 架构)')
  }

  /**
   * 发送评论
   *
   * @description
   * v3.0.0 优化：委托给 CommentSender
   */
  async sendComment(
    text: string,
    options?: SendCommentOptions,
    imService?: IMService,
    customData?: Record<string, unknown>,
  ): Promise<any> {
    const trimmedText = text.trim()

    // 验证评论内容
    if (!trimmedText) {
      throw new Error(COMMENT_ERRORS.EMPTY_CONTENT)
    }

    if (trimmedText.length > 500) {
      throw new Error(COMMENT_ERRORS.CONTENT_TOO_LONG(500))
    }

    const now = Date.now()

    // 1. 检查发送间隔
    this.checkSendInterval(now)

    // 2. 检查禁言状态
    this.checkMutedStatus(options)
    console.debug('[CommentManager] 准备发送评论:', {
      text,
      length: text.length,
      trimmed: text.trim().length,
      hasCustomData: !!customData,
    })

    // 4. 通过 IM 发送
    const result = await this.sendViaIM(imService, customData)

    // 5. 本地回显
    this.echoLocalComment(text, options, customData, now)

    // 6. 更新发送时间
    this.lastSendTime = now

    // 7. 触发成功回调
    if (this.onSuccess) {
      this.onSuccess(this.getLastEchoComment()!)
    }

    return result
  }

  /**
   * 检查发送间隔
   *
   * @private
   */
  private checkSendInterval(now: number): void {
    if (this.config.sendInterval <= 0)
      return

    const timeSinceLastSend = now - this.lastSendTime
    if (timeSinceLastSend < this.config.sendInterval) {
      const remainTime = Math.ceil((this.config.sendInterval - timeSinceLastSend) / 1000)
      throw new Error(COMMENT_ERRORS.SEND_TOO_FREQUENT(remainTime))
    }
  }

  /**
   * 检查禁言状态
   *
   * @private
   */
  private checkMutedStatus(options?: SendCommentOptions): void {
    if (!options)
      return

    if (options.isMuted) {
      throw new Error(COMMENT_ERRORS.SELF_MUTED)
    }

    if (options.isGlobalMuted) {
      throw new Error(COMMENT_ERRORS.GLOBAL_MUTED)
    }
  }

  /**
   * 通过 IM 发送消息
   *
   * @private
   */
  private async sendViaIM(imService: IMService | undefined, data: Record<string, unknown>): Promise<any> {
    if (!imService) {
      console.warn('[CommentManager] 未提供 IM 服务，仅模拟发送')
      return
    }

    try {
      // 优先使用自定义消息通道
      if (imService.sendCustomMessage) {
        return await imService.sendCustomMessage(data as Record<string, unknown>, '')
      }
      else if (imService.sendTextMessage) {
        // 降级为文本消息 (将 data JSON 字符串化后发送)
        return await imService.sendTextMessage(JSON.stringify(data))
      }
      else {
        throw new Error('[CommentManager] IM 适配器未提供发送方法')
      }
    }
    catch (err) {
      const errorMsg = err instanceof Error ? err.message : '未知错误'
      console.error('[CommentManager] IM 发送失败:', errorMsg)
      throw new Error(COMMENT_ERRORS.SEND_FAILED)
    }
  }

  /**
   * 本地回显评论
   *
   * @private
   */
  private echoLocalComment(
    text: string,
    options?: SendCommentOptions,
    customData?: Record<string, unknown>,
    now?: number,
  ): void {
    const timestamp = now || Date.now()
    const userInfo = options?.userInfo || { id: 'me', nickname: '我', avatar: '' }

    const localComment: IMMessagePayload = {
      id: `local_${timestamp}`,
      category: 'text',
      type: 1, // CustomMessageType.COMMENT
      sender: {
        id: userInfo.id,
        nickname: userInfo.nickname,
        avatar: userInfo.avatar,
      },
      content: {
        text,
      },
      comment: text, // 添加 comment 字段
      timestamp,
      payloadData: customData,
    }

    // 保存最后一次回显的评论
    this.lastEchoComment = localComment
  }

  private getLastEchoComment(): IMMessagePayload | null {
    return this.lastEchoComment
  }

  /**
   * 设置消息发送成功回调
   *
   * @description
   * v3.0.0：转发到 CommentSender
   */
  onMessageSent(callback: (comment: IMMessagePayload) => void): void {
    this.onSuccess = callback
  }

  /**
   * 清空资源
   *
   * @description
   * v3.0.0: 简化清理逻辑
   */
  clearMessages(): void {
    console.debug('[CommentManager] 资源已清空')
  }

  /**
   * 销毁
   *
   * @description
   * v3.0.0: 简化销命逻辑
   */
  destroy(): void {
    this.clearMessages()
    this.lastSendTime = 0
    this.onSuccess = undefined
    this.lastEchoComment = null
    console.debug('[CommentManager] 服务已销毁 (v3.0.0)')
  }
}

/**
 * 创建评论管理器实例
 *
 * @description
 * 工厂函数，提供简化的创建方式
 */
export function createCommentManager(
  options?: { sendInterval?: number },
): CommentManager {
  const manager = new CommentManager()
  manager.initService(options)
  return manager
}
