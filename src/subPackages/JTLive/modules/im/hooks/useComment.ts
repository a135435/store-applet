/**
 * @module modules/im/hooks/useComment
 * @description 评论管理 Hook
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 3.1.0
 *
 * @description
 * 提供评论消息的访问和发送功能，封装 CommentStore 和 CommentManager。
 *
 * @features
 * - 状态访问：消息列表、消息数量、禁言状态、置顶消息
 * - 评论发送：内容验证、禁言检查、IM发送、本地回显
 * - 批量添加：支持批量添加消息到列表
 * - 禁言控制：设置全员/个人禁言状态
 * - 批处理配置：启用/禁用批处理、设置阈值
 * - 敏感词处理：识别敏感词拦截错误并提示
 *
 * @returns UseCommentReturn
 * - messages: 消息列表
 * - messageCount: 消息数量
 * - textMessages: 文本消息列表
 * - systemMessages: 系统消息列表
 * - latestMessage: 最新消息
 * - canSend: 是否可发送
 * - isGlobalMuted/isSelfMuted: 禁言状态
 * - sendComment: 发送评论方法
 * - addMessage/addMessages: 添加消息方法
 */

import type { ComputedRef, Ref } from 'vue'
import type { IMService } from '../core/service'
import type { Comment } from '../types'
import { storeToRefs } from 'pinia'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { CommentUserEnum } from '@/services/api/S/comments'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

import { getAdapter, ServiceLocator } from '../../../core/service-locator/locator'
import { COMMENT_CONFIG, COMMENT_ERRORS, CommentTypeEnum } from '../constants/comment'
import { CommentManager } from '../core/service'
import { useCommentStore } from '../stores/comment'

/**
 * useComment Hook 返回值
 */
export interface UseCommentReturn {
  // 状态
  messages: Ref<Comment[]>
  messageCount: ComputedRef<number>
  textMessages: ComputedRef<Comment[]>
  systemMessages: ComputedRef<Comment[]>
  latestMessage: ComputedRef<Comment | null>
  canSend: ComputedRef<boolean>
  isGlobalMuted: Ref<boolean>
  isSelfMuted: Ref<boolean>
  pinnedMessage: Ref<Comment | null>
  isBatchProcessingEnabled: Ref<boolean>
  batchProcessingThreshold: Ref<number>
  // 方法
  sendComment: (text: string, customData?: Record<string, unknown>) => Promise<void>
  addMessage: (message: Comment) => void
  addMessages: (messages: Comment[]) => void
  clearMessages: () => void
  setGlobalMuted: (muted: boolean) => void
  setSelfMuted: (muted: boolean) => void
  setBatchProcessingEnabled: (enabled: boolean) => void
  setBatchProcessingThreshold: (threshold: number) => void
}

/**
 * useComment Hook
 */
export function useComment(): UseCommentReturn {
  const commentStore = useCommentStore()
  const userStore = useUserStoreWithoutSetup()
  const { liveRoomConfigReactive } = useLiveRoomPageContext()

  const {
    messages,
    messageCount,
    textMessages,
    systemMessages,
    latestMessage,
    canSendComment,
    isGlobalMuted,
    isSelfMuted,
    pinnedMessage,
    isBatchProcessingEnabled,
    batchProcessingThreshold,
  } = storeToRefs(commentStore)

  /**
   * 获取或初始化评论管理器
   *
   * @description
   * v3.1.0 优化：使用 ServiceLocator 管理单例
   */
  async function getCommentManager(): Promise<CommentManager> {
    // 检查是否已注册
    if (!ServiceLocator.has('commentManager')) {
      const manager = new CommentManager()
      await manager.initService({ sendInterval: COMMENT_CONFIG.INTERVALS.SEND_INTERVAL })

      // 注册服务并提供销毁方法
      ServiceLocator.register(
        'commentManager',
        () => manager,
        m => m.destroy(),
      )
    }

    // get 方法会自动增加引用计数
    return ServiceLocator.get<CommentManager>('commentManager')
  }

  /**
   * 验证评论内容
   */
  const validateComment = (text: string): void => {
    const trimmed = text?.trim() ?? ''

    if (!trimmed) {
      throw new Error(COMMENT_ERRORS.EMPTY_CONTENT)
    }

    const maxLength = COMMENT_CONFIG.LIMITS.MAX_TEXT_LENGTH
    if (trimmed.length > maxLength) {
      throw new Error(COMMENT_ERRORS.CONTENT_TOO_LONG(maxLength))
    }
  }

  /**
   * 发送评论
   */
  async function sendComment(text: string, customData?: Record<string, unknown>): Promise<void> {
    validateComment(text)

    if (!canSendComment.value) {
      const reason = isGlobalMuted.value ? COMMENT_ERRORS.GLOBAL_MUTED : COMMENT_ERRORS.SELF_MUTED
      throw new Error(reason)
    }

    const manager = await getCommentManager()
    const imAdapter = getAdapter('im') as unknown as IMService

    try {
      // 构造符合新协议的数据
      // 协议格式: { id, comment, type, direction, nickName/name?, memberId?, groupMgrId?, level?, ... }
      // groupMgrId: 100=主播(Streamer), 200=管理员(StreamMgr)
      const currentUser = userStore.userInfo || {}
      const userRoleType = liveRoomConfigReactive?.roleType ?? RoleTypeEnum.Member

      // 根据用户角色计算 groupMgrId
      const groupMgrId = userRoleType === RoleTypeEnum.Streamer
        ? CommentUserEnum.Streamer
        : userRoleType === RoleTypeEnum.StreamMgr || userRoleType === RoleTypeEnum.Admin
          ? CommentUserEnum.StreamMgr
          : undefined

      // 根据 groupMgrId 计算 level（兼容旧逻辑）
      const level = groupMgrId === CommentUserEnum.Streamer ? 0
        : groupMgrId === CommentUserEnum.StreamMgr ? 2
        : 1

      const protocolData: Record<string, unknown> = {
        memberId: currentUser?.id || currentUser?.userId || '',
        comment: text,
        nickName: currentUser?.nickname || currentUser?.name || currentUser?.nickName || 'Guest',
        level,
        groupMgrId,
        type: CommentTypeEnum.comment,
      }


      // 使用 manager 发送评论
      // 底层逻辑：调用 imAdapter.sendCustomMessage 发送自定义消息
      const imResponse = await manager.sendComment(text, undefined, imAdapter, protocolData)

      // 尝试从响应中获取消息 ID
      // 腾讯云 IM SDK 返回格式: { code: 0, data: { message: { ID: 'xxx' } } }
      const realMessageId = imResponse?.data?.message?.ID || String(Date.now())

      console.log('[useComment] 评论发送成功', {
        text,
        protocolData,
        hasCustomData: !!customData,
        messageId: realMessageId,
      })

      // 手动添加本地消息到列表，确保自己发送的消息立即可见
      const localComment: Comment = {
        id: realMessageId,
        type: CommentTypeEnum.comment,
        nickname: currentUser?.nickname || currentUser?.name || currentUser?.nickName || 'Guest',
        comment: text,
        img: currentUser?.avatarImg || currentUser?.avatar || currentUser?.img || '',
        memberId: currentUser?.id || currentUser?.userId || '',
        groupMgrId,
        level,
        createTime: new Date().toISOString(),
        courseId: '',
        isDeleted: false,
        customData,
      }
      commentStore.addMessage(localComment)
    }
    catch (err: unknown) {
      let errorMsg = err instanceof Error ? err.message : COMMENT_ERRORS.SEND_FAILED

      // 处理腾讯云 IM 敏感词拦截 (参考云端审核报错)
      const errString = String(err instanceof Error ? err.message : err)
      if (errString.includes('secure check error') || errString.includes('80001') || errString.includes('beat word')) {
        errorMsg = '评论包含敏感词汇'
      }

      console.error('[useComment] 发送评论失败:', {
        error: err,
        message: errorMsg,
        text,
        canSend: canSendComment.value,
        isGlobalMuted: isGlobalMuted.value,
        isSelfMuted: isSelfMuted.value,
        messageCount: commentStore.messages.length,
      })

      throw new Error(errorMsg)
    }
  }

  return {
    // 状态
    messages,
    messageCount,
    textMessages,
    systemMessages,
    latestMessage,
    canSend: canSendComment,
    isGlobalMuted,
    isSelfMuted,
    pinnedMessage,
    isBatchProcessingEnabled,
    batchProcessingThreshold,

    // 方法
    sendComment,
    addMessage: commentStore.addMessage,
    addMessages: commentStore.addMessages,
    clearMessages: commentStore.clearMessages,
    setGlobalMuted: commentStore.setGlobalMuted,
    setSelfMuted: commentStore.setSelfMuted,
    setBatchProcessingEnabled: commentStore.setBatchProcessingEnabled,
    setBatchProcessingThreshold: commentStore.setBatchProcessingThreshold,
  }
}
