/**
 * @module modules/im/core/message-dispatcher
 * @description IM 消息分发器 - 接收 IM 消息并路由至对应处理器
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 3.1.0
 *
 * @description
 * 负责接收 IM SDK 消息并路由至对应的处理器，遵循 Clean Architecture 原则。
 * 不直接访问 Store，通过依赖注入和回调机制实现解耦。
 *
 * @features
 * - 单例模式：全局唯一实例，避免重复创建
 * - 依赖注入：不直接访问 Store，遵循 DIP（依赖倒置原则）
 * - 标准Payload：统一消息数据结构 IMMessagePayload，简化处理逻辑
 * - 两阶段去重：v3.1.2 性能优化，快速检查ID + 仅冲突时计算内容摘要
 * - 实时分发：v3.1.0 移除批量缓冲，使用 nextTick 优化性能
 * - 控制消息队列：v3.2.0 控制消息独立队列，确保不丢失
 * - 生命周期管理：init/destroy/reset 支持重复进入直播间
 * - 内存泄漏防护：完整清理监听器、处理器、去重集合
 *
 * @class MessageDispatcher
 * - getInstance: 获取单例实例
 * - init: 初始化并绑定 IM 适配器
 * - initDependencies: 注入依赖（解耦 Store）
 * - initControlQueue: 初始化控制消息队列
 * - registerHandler: 注册消息处理器
 * - registerHandlers: 批量注册处理器
 * - unregisterHandler: 移除处理器
 * - clearHandlers: 清空所有处理器
 * - processMessages: 处理接收到的消息列表
 * - destroy: 销毁分发器
 * - reset: 重置销毁状态
 *
 * @remarks
 * v3.1.0 优化：
 * - 移除批量缓冲机制，简化代码逻辑
 * - 实时分发消息，确保低延迟
 * - 使用 nextTick 在 Store 层优化 DOM 更新
 * - 保留去重策略，防止重复消息
 *
 * @example
 * ```ts
 * import { MessageDispatcher, useMessageDispatcher } from '@/subPackages/JTLive/modules/im/core/message-dispatcher'
 *
 * // 使用 Hook 封装
 * const dispatcher = useMessageDispatcher()
 *
 * // 初始化依赖
 * dispatcher.initDependencies({
 *   getShoppingCartEnable: () => liveCourseDetailReactive.shoppingCartEnable,
 *   getStreamerInfo: () => ({ id, name, avatar }),
 *   getCurrentUserNickname: () => currentUser.nickname,
 *   getCurrentGroupId: () => liveCourseDetailReactive.imGroupId,
 * })
 *
 * // 注册处理器
 * dispatcher.registerHandler(CommentTypeEnum.comment, (payload) => {
 *   commentStore.addComment(payload)
 * })
 *
 * // 初始化
 * dispatcher.init(imAdapter)
 *
 * // 销毁
 * dispatcher.destroy()
 * ```
 */

import type { IIMAdapter as IMAdapter } from '../../../core/adapters/types'
import type { IMMessagePayload, MessageDispatcherDependencies, MessageHandler, TIMMessage } from '../types'

import { nextTick } from 'vue'
import { ControlMessageQueue } from '../../../core/queue'
import { isControlMessage } from '../constants/comment'
import { MessageParser } from '../parsers'

// ============================================
// 类型守卫
// ============================================

/**
 * 判断是否为批量处理器
 *
 * @param handler 消息处理器
 * @returns 是否为批量处理器
 */
function isBatchHandler(
  handler: MessageHandler,
): handler is (payloads: IMMessagePayload[]) => void {
  return handler.length >= 2
}

/**
 * 消息处理器注册表项
 */
interface HandlerEntry {
  handler: MessageHandler
  isBatch?: boolean
}

// ============================================
// MessageDispatcher 类
// ============================================

/**
 * IM 消息分发器类
 *
 * @description
 * 单例模式，全局唯一实例。负责：
 * - 接收 IM SDK 的消息事件
 * - 解析 TIM 消息为标准 Payload
 * - 路由分发到对应的处理器
 * - 管理处理器的生命周期
 * - v3.1.0: 实时分发消息，无延迟
 * - v3.1.0: 统一消息去重
 *
 * @example
 * ```ts
 * const dispatcher = MessageDispatcher.getInstance()
 * dispatcher.init(imAdapter)
 * dispatcher.registerHandler(1, (payload) => {
 *   console.log('收到评论:', payload.comment)
 * })
 * ```
 */
export class MessageDispatcher {
  // 单例实例
  private static instance: MessageDispatcher

  // IM 适配器
  private imAdapter: IMAdapter | null = null

  // 绑定的消息处理函数（用于移除监听）
  private boundHandleMessageReceived: ((messages: unknown) => void) | null = null

  // 消息处理器注册表 (number 类型 -> HandlerEntry)
  private handlers = new Map<number, HandlerEntry>()

  // 监听器追踪（用于内存泄漏检测）
  private listenerRefs = new WeakMap<object, Set<number>>()

  // 清理状态标记
  private isDestroyed = false

  // ============================================
  // v3.0.0 新增：依赖注入（解耦 RoomStore）
  // ============================================

  /** 依赖注入对象 */
  private dependencies: MessageDispatcherDependencies | null = null

  // ============================================
  // v3.0.0 新增：解析器工厂（替代庞大的 parseMessage 方法）
  // ============================================

  /** 消息解析器 */
  private parser: MessageParser

  // ============================================
  // v3.1.0 优化：统一去重机制
  // ============================================

  // 消息去重集合（存储消息 ID）
  private messageIds = new Set<string>()
  // 去重配置
  /**
   * 去重配置（v3.2.0 优化）
   *
   * 场景：实时消息 + 重连
   * - 重连时 SDK 会补发断线期间消息（通常几十条）
   * - 不需要缓存太多 ID
   */
  private readonly MAX_DEDUP_SIZE = 500 // 最多缓存 500 个去重 ID（原 2000）
  private readonly DEDUP_CLEANUP_SIZE = 100 // 每次清理 100 个 ID（原 500）

  // ============================================
  // v3.2.0 新增：控制消息独立队列
  // ============================================

  /** 控制消息队列（确保不丢失） */
  private controlMessageQueue: ControlMessageQueue | null = null

  // 私有构造函数（单例模式）
  private constructor() {
    // 绑定方法引用，用于后续移除监听
    this.boundHandleMessageReceived = this.processMessages.bind(this)

    // 初始化消息解析器
    this.parser = new MessageParser()
    console.debug('[MessageDispatcher] 消息解析器已初始化')
  }

  // ============================================
  // v3.1.2 新增：两阶段去重（性能优化）
  // ============================================

  /** 已知的消息 ID 集合（快速检查，O(1)） */
  private knownMessageIds = new Set<string>()

  /**
   * 构建消息内容摘要
   *
   * @description
   * 仅在 ID 冲突时调用，避免对正常消息的性能开销
   *
   * @param msg - TIM 消息对象
   * @returns 内容摘要字符串
   * @private
   */
  private buildContentHash(msg: TIMMessage): string {
    try {
      if (msg.type === 'TIMTextElem' && msg.payload?.text) {
        // 文本消息：使用文本内容
        return msg.payload.text.substring(0, 50)
      }
      else if (msg.payload?.data) {
        // 自定义消息：使用序列化数据的前 50 字符
        const dataStr = typeof msg.payload.data === 'string'
          ? msg.payload.data
          : JSON.stringify(msg.payload.data)
        return dataStr.substring(0, 50)
      }
    }
    catch {
      // 忽略序列化错误
    }
    return ''
  }

  /**
   * 检查消息是否为重复消息（两阶段去重）
   *
   * @description
   * v3.1.2 性能优化：两阶段去重策略
   * - 第一阶段：快速检查 ID（O(1)，无额外开销）
   * - 第二阶段：仅在 ID 冲突时计算内容摘要
   *
   * @param msg - TIM 消息对象
   * @returns true=重复消息应丢弃，false=新消息应保留
   * @private
   */
  private isDuplicateMessage(msg: TIMMessage): boolean {
    const msgId = msg.ID

    // 第一阶段：快速检查 - ID 是否见过？
    if (!this.knownMessageIds.has(msgId)) {
      // ID 首次出现，直接放行（正常情况，99%+ 的消息走这里）
      this.knownMessageIds.add(msgId)
      this.messageIds.add(msgId) // 保持兼容
      return false
    }

    // 第二阶段：ID 冲突 - 需要进一步检查内容
    // 场景：主播快速发送多条消息，IM SDK 分配了相同 ID
    const contentHash = this.buildContentHash(msg)
    const dedupKey = `${msgId}|${contentHash}`

    if (this.messageIds.has(dedupKey)) {
      // 内容也相同，真正的重复消息
      return true
    }

    // 内容不同，是新消息（放行）
    this.messageIds.add(dedupKey)
    return false
  }

  /**
   * 获取单例实例
   *
   * @returns MessageDispatcher 实例
   *
   * @example
   * ```ts
   * const dispatcher = MessageDispatcher.getInstance()
   * ```
   */
  public static getInstance(): MessageDispatcher {
    if (!MessageDispatcher.instance) {
      MessageDispatcher.instance = new MessageDispatcher()
    }
    return MessageDispatcher.instance
  }

  /**
   * 初始化并绑定 IM 适配器
   *
   * @param adapter - IM 适配器实例（支持 onMessage/offMessage 接口）
   *
   * @remarks
   * 如果已经初始化过，会先自动清理旧的监听器再绑定新的
   *
   * @example
   * ```ts
   * dispatcher.init(imAdapter)
   * ```
   */
  public init(adapter: IMAdapter): void {
    if (!adapter) {
      console.warn('[MessageDispatcher] init: adapter 为空，跳过初始化')
      return
    }

    // 如果已经销毁，重置状态
    if (this.isDestroyed) {
      this.reset()
    }

    // 如果已经初始化过，先解绑
    if (this.imAdapter) {
      this._cleanupAdapter()
    }

    this.imAdapter = adapter
    this.isDestroyed = false

    // 监听消息事件（使用 IM 适配器的 onMessage 接口）
    if (this.imAdapter.onMessage && typeof this.imAdapter.onMessage === 'function') {
      this.imAdapter.onMessage(this.boundHandleMessageReceived!)
      console.debug('[MessageDispatcher] 已初始化并监听消息事件')
    }
    else {
      console.warn('[MessageDispatcher] init: adapter 不支持 onMessage 接口')
    }
  }

  /**
   * 注入依赖（解耦具体页面状态容器）
   *
   * @param deps - 依赖对象
   *
   * @remarks
   * v3.0.0 新增：遵循依赖倒置原则 (DIP)
   * 通过依赖注入解耦对页面上下文或模块状态的直接访问
   *
   * ✅ 修复：如果已销毁，自动重置状态，支持重复进入直播间
   *
   * @example
   * ```ts
   * dispatcher.initDependencies({
   *   getShoppingCartEnable: () => liveCourseDetailReactive.shoppingCartEnable,
   *   getStreamerInfo: () => ({
   *     id: liveCourseDetailReactive.streamerId,
   *     name: liveCourseDetailReactive.streamerName,
   *     avatar: liveCourseDetailReactive.streamerImg,
   *   }),
   *   getCurrentUserNickname: () => currentUser.nickname || '',
   *   getCurrentGroupId: () => liveCourseDetailReactive.imGroupId || '',
   * })
   * ```
   */
  public initDependencies(deps: MessageDispatcherDependencies): void {
    // ✅ 修复：如果已销毁，自动重置状态，支持重复进入
    if (this.isDestroyed) {
      console.warn('[MessageDispatcher] initDependencies: 检测到已销毁状态，自动重置')
      this.reset()
    }

    this.dependencies = deps
    // 注入依赖到解析器
    this.parser.setDependencies(deps)
    console.debug('[MessageDispatcher] 依赖注入完成')
  }

  /**
   * 更新当前群组 ID
   *
   * @deprecated v3.2.0 - 群组ID现在通过依赖注入管理，此方法仅用于日志记录
   * 实际群组ID从 ConnectionStore 通过 getCurrentGroupId() 依赖注入获取
   *
   * @description
   * v3.2.0 优化：通过依赖注入更新群组ID
   * 此方法保留以保持 API 兼容性，实际从 ConnectionStore 读取
   *
   * @param groupId 群组 ID
   */
  public updateGroupId(groupId: string): void {
    // v3.2.0: 群组ID由依赖注入管理，此方法仅用于日志
    console.debug('[MessageDispatcher] 群组ID已更新(通过依赖注入):', groupId)
  }

  // ============================================
  // v3.2.0 新增：控制消息队列管理
  // ============================================

  /**
   * 初始化控制消息队列
   *
   * @description
   * 为控制消息创建独立的处理队列，确保不丢失。
   * 必须在注册处理器之前调用。
   *
   * @param handler - 控制消息处理函数
   *
   * @example
   * ```ts
   * const controlHandler = new ControlMessageHandler();
   * dispatcher.initControlQueue((payload) => controlHandler.handle(payload));
   * ```
   */
  public initControlQueue(handler: (payload: IMMessagePayload) => void): void {
    if (this.controlMessageQueue) {
      // 已存在，更新处理器
      this.controlMessageQueue.setHandler(handler)
      console.debug('[MessageDispatcher] 控制消息队列处理器已更新')
      return
    }

    this.controlMessageQueue = new ControlMessageQueue(handler)
    console.debug('[MessageDispatcher] 控制消息队列已初始化')
  }

  /**
   * 清空控制消息队列
   *
   * @description
   * 在清理或重置时调用，清空队列中的待处理消息。
   */
  public clearControlQueue(): void {
    if (this.controlMessageQueue) {
      this.controlMessageQueue.clear()
      console.debug('[MessageDispatcher] 控制消息队列已清空')
    }
  }

  /**
   * 获取控制消息队列状态
   *
   * @returns 队列状态信息
   */
  public getControlQueueStats(): { queueLength: number, processing: boolean } | null {
    if (!this.controlMessageQueue) {
      return null
    }
    return this.controlMessageQueue.getStats()
  }

  /**
   * 清理适配器监听器
   * @private
   */
  private _cleanupAdapter(): void {
    if (this.imAdapter && this.boundHandleMessageReceived) {
      try {
        if (this.imAdapter.offMessage && typeof this.imAdapter.offMessage === 'function') {
          this.imAdapter.offMessage(this.boundHandleMessageReceived)
          console.debug('[MessageDispatcher] 已清理旧的事件监听器')
        }
      }
      catch (error) {
        console.error('[MessageDispatcher] 清理监听器失败:', error)
      }
    }
  }

  /**
   * 销毁消息分发器
   *
   * @remarks
   * v3.1.0 优化：完整清理所有资源，防止内存泄漏：
   * - 移除 IM 事件监听器
   * - 清空所有注册的处理器
   * - 清理监听器引用
   * - 清空去重集合
   * - 标记销毁状态
   *
   * @example
   * ```ts
   * // 在组件卸载时调用
   * onUnmounted(() => {
   *   dispatcher.destroy()
   * })
   * ```
   */
  public destroy(): void {
    if (this.isDestroyed) {
      console.warn('[MessageDispatcher] 已经销毁，无需重复调用')
      return
    }

    // 1. 移除 IM 事件监听器
    if (this.imAdapter && this.boundHandleMessageReceived) {
      try {
        if (this.imAdapter.offMessage && typeof this.imAdapter.offMessage === 'function') {
          this.imAdapter.offMessage(this.boundHandleMessageReceived)
          console.debug('[MessageDispatcher] 已移除 IM 事件监听器')
        }
      }
      catch (error) {
        console.error('[MessageDispatcher] 移除监听器失败:', error)
      }
    }

    // 2. 清空所有注册的处理器
    const handlerCount = this.handlers.size
    this.handlers.clear()
    if (handlerCount > 0) {
      console.debug(`[MessageDispatcher] 已清理 ${handlerCount} 个消息处理器`)
    }

    // 3. 清理监听器引用
    this.listenerRefs = new WeakMap()

    // 4. 清理去重集合
    const dedupSize = this.messageIds.size
    this.messageIds.clear()
    this.knownMessageIds.clear() // v3.1.2: 清理 ID 快速检查集合
    if (dedupSize > 0) {
      console.debug(`[MessageDispatcher] 清理去重集合: ${dedupSize} 个 ID`)
    }

    // 5. 清空控制消息队列
    if (this.controlMessageQueue) {
      const stats = this.controlMessageQueue.getStats()
      this.controlMessageQueue.clear()
      if (stats.queueLength > 0) {
        console.debug(`[MessageDispatcher] 清空控制消息队列: ${stats.queueLength} 条待处理`)
      }
    }

    // 6. 清空适配器引用
    this.imAdapter = null

    // 7. 清空依赖注入（防止导航离开再返回时使用旧数据）
    this.dependencies = null
    this.parser.setDependencies(null as any) // 清空解析器依赖

    // 8. 标记为已销毁
    this.isDestroyed = true

    console.debug('[MessageDispatcher] 已完整销毁所有资源')
  }

  /**
   * 重置销毁状态（用于重新初始化）
   *
   * @remarks
   * ✅ 优化：允许在任何状态下调用，更加健壮
   * - 即使未销毁也可以调用（用于状态重置）
   * - 重新进入直播间前调用，确保状态干净
   *
   * @example
   * ```ts
   * // 重新进入直播间前，先重置状态
   * dispatcher.reset()
   * dispatcher.init(newAdapter)
   * ```
   */
  public reset(): void {
    if (this.isDestroyed) {
      this.isDestroyed = false
      console.debug('[MessageDispatcher] 已重置销毁状态')
    }
    else {
      console.debug('[MessageDispatcher] reset: 当前未销毁，仅标记状态')
    }

    // ✅ 确保清理旧的适配器监听器（如果存在）
    if (this.imAdapter && this.boundHandleMessageReceived) {
      try {
        if (this.imAdapter.offMessage && typeof this.imAdapter.offMessage === 'function') {
          this.imAdapter.offMessage(this.boundHandleMessageReceived)
          console.debug('[MessageDispatcher] reset: 已清理旧的适配器监听器')
        }
      }
      catch (error) {
        console.error('[MessageDispatcher] reset: 清理监听器失败:', error)
      }
    }

    // ✅ 清空旧的适配器引用
    this.imAdapter = null

    // ⚠️ 注意：不清空 dependencies
    // reset() 的职责是重置销毁状态，允许重新初始化
    // dependencies 应该只在 destroy() 中清空（完全销毁）
    // 重新初始化时会调用 setDependencies() 设置新依赖
  }

  /**
   * 注册消息处理器
   *
   * @param type - 消息类型（number）
   * @param handler - 消息处理器
   * @param context - 可选的上下文对象，用于追踪监听器所有权
   *
   * @remarks
   * 支持传入 context 参数用于追踪监听器所有者，
   * 方便调试内存泄漏问题
   *
   * ✅ 修复：如果已销毁，自动重置状态，支持重复进入直播间
   *
   * @example
   * ```ts
   * // 在 Hook 层注册处理器
   * dispatcher.registerHandler(
   *   CommentTypeEnum.comment,
   *   (payload) => {
   *     commentStore.addComment(payload)
   *   },
   *   componentInstance // 可选：传入组件实例用于追踪
   * )
   * ```
   */
  public registerHandler(type: number, handler: MessageHandler, context?: object, isBatch?: boolean): void {
    // ✅ 修复：如果已销毁，自动重置状态，支持重复进入
    if (this.isDestroyed) {
      console.warn('[MessageDispatcher] 检测到已销毁状态，自动重置以支持重新初始化')
      this.reset()
    }

    this.handlers.set(type, { handler, isBatch })

    // 追踪监听器所有者（用于内存泄漏检测）
    if (context) {
      if (!this.listenerRefs.has(context)) {
        this.listenerRefs.set(context, new Set())
      }
      this.listenerRefs.get(context)!.add(type)
    }
  }

  /**
   * 批量注册消息处理器
   *
   * @param types - 消息类型数组
   * @param handler - 消息处理器
   * @param isBatch - 是否为批量处理器
   *
   * @example
   * ```ts
   * // 批量注册评论相关处理器
   * dispatcher.registerHandlers(
   *   [CommentTypeEnum.comment, CommentTypeEnum.delete],
   *   (payload) => commentStore.addComment(payload)
   * )
   * ```
   */
  public registerHandlers(types: number[], handler: MessageHandler, isBatch?: boolean): void {
    types.forEach(type => this.registerHandler(type, handler, undefined, isBatch))
  }

  /**
   * 移除消息处理器
   *
   * @param type - 消息类型
   *
   * @example
   * ```ts
   * dispatcher.unregisterHandler(CommentTypeEnum.comment)
   * ```
   */
  public unregisterHandler(type: number): void {
    this.handlers.delete(type)
  }

  /**
   * 清空所有处理器
   *
   * @example
   * ```ts
   * dispatcher.clearHandlers()
   * ```
   */
  public clearHandlers(): void {
    this.handlers.clear()
    console.debug('[MessageDispatcher] 清空所有处理器')
  }

  /**
   * 处理接收到的消息列表
   *
   * @param messages - TIM SDK 返回的 Message[] 数组
   *
   * @remarks
   * v3.1.0 优化：实时分发消息，无延迟
   * - 解析每条消息并立即分发
   * - 统一去重，防止重复消息
   * - 使用 nextTick 在 Store 层优化 DOM 更新
   *
   * @public
   * 可以在外部调用（例如获取历史消息后）
   *
   * @example
   * ```ts
   * // 处理实时消息
   * dispatcher.processMessages(messages)
   *
   * // 处理历史消息
   * const historyMessages = await imsdk.getGroupHistoryMessages(groupId)
   * dispatcher.processMessages(historyMessages)
   * ```
   */
  public processMessages(messages: unknown): void {
    if (!Array.isArray(messages) || messages.length === 0) {
      return
    }

    const timMessages = messages as TIMMessage[]

    // 批量消息处理（不输出日志，避免干扰）

    // 去重过滤
    const uniqueMessages = timMessages.filter((msg) => {
      // 1. 群组消息过滤：只处理当前群组的消息（通过依赖注入获取）
      const targetGroupId = this.dependencies?.getCurrentGroupId?.() || ''

      if (targetGroupId) {
        // A. 群组消息：必须匹配当前群组 ID
        if (msg.conversationType === 'GROUP' && msg.to !== targetGroupId) {
          return false
        }

        // B. C2C 消息：在直播间模式下，忽略非自定义 C2C 消息（如普通文本私聊）
        if (msg.conversationType === 'C2C' && msg.type !== 'TIMCustomElem') {
          return false
        }
      }

      // 2. 去重检查 - v3.1.2 优化：两阶段去重
      // 第一阶段：快速检查 ID（O(1)，无额外开销）
      // 第二阶段：仅在 ID 冲突时计算内容摘要
      if (this.isDuplicateMessage(msg)) {
        return false
      }

      return true
    })

    // 定期清理去重集合（LRU 策略）
    // ✅ v3.3.0 修复：同时清理 knownMessageIds 和 messageIds，保持一致性
    if (this.knownMessageIds.size > this.MAX_DEDUP_SIZE) {
      // 1. 从 knownMessageIds 中清理旧 ID
      const idsToDelete = Array.from(this.knownMessageIds).slice(0, this.DEDUP_CLEANUP_SIZE)
      idsToDelete.forEach((id) => {
        this.knownMessageIds.delete(id)

        // 2. 同时清理 messageIds 中以该 ID 开头的复合键
        // 例如：删除 "msg123" 时，也要删除 "msg123|contentHash1", "msg123|contentHash2" 等
        for (const key of this.messageIds) {
          if (key.startsWith(`${id}|`)) {
            this.messageIds.delete(key)
          }
        }
      })

      console.debug(`[MessageDispatcher] 清理去重集合: ${idsToDelete.length} 个 ID + 关联复合键`)
    }

    // ✅ 优化：收集所有 payload 后批量分发
    const allPayloads: IMMessagePayload[] = []

    uniqueMessages.forEach((msg) => {
      const payloads = this.parser.parse(msg)
      allPayloads.push(...payloads)
    })

    // 批量分发所有 payload
    if (allPayloads.length > 0) {
      this.dispatchMessages(allPayloads)
    }
  }

  /**
   * 批量分发消息（优化性能）
   *
   * @description
   * v3.2.0 优化：分离控制消息和评论消息
   * - 控制消息 → ControlMessageQueue（优先处理、队列缓存、不丢失）
   * - 评论消息 → 现有流程（限流、缓冲）
   *
   * @param payloads - 解析后的消息 Payload 数组
   * @private
   */
  private dispatchMessages(payloads: IMMessagePayload[]): void {
    if (payloads.length === 0) {
      console.warn('[MessageDispatcher] dispatchMessages 提前退出：payloads 为空')
      return
    }

    // ============================================
    // v3.3.0 优化：合并遍历，同时完成分类和统计
    // ============================================

    const controlPayloads: IMMessagePayload[] = []
    const commentPayloads: IMMessagePayload[] = []
    const typeBreakdown: Record<number, number> = {}

    for (const payload of payloads) {
      const type = payload.type as number

      // 统计类型（仅调试模式需要）
      typeBreakdown[type] = (typeBreakdown[type] || 0) + 1

      // 分类消息
      if (isControlMessage(type)) {
        controlPayloads.push(payload)
      }
      else {
        commentPayloads.push(payload)
      }
    }

    console.debug('[MessageDispatcher] dispatchMessages 完成:', {
      totalCount: payloads.length,
      typeBreakdown,
      controlCount: controlPayloads.length,
      commentCount: commentPayloads.length,
    })

    // 1. 控制消息 → 独立队列（优先处理）
    if (controlPayloads.length > 0 && this.controlMessageQueue) {
      this.controlMessageQueue.enqueueBatch(controlPayloads)
    }

    // 2. 评论消息 → 现有流程
    if (commentPayloads.length > 0) {
      this.dispatchCommentMessages(commentPayloads)
    }
  }

  /**
   * 分发评论消息（现有逻辑）
   *
   * @description
   * 评论消息走现有流程，按类型分组后调用处理器。
   * 支持批量处理和单条处理。
   *
   * @param payloads - 评论消息 Payload 数组
   * @private
   */
  private dispatchCommentMessages(payloads: IMMessagePayload[]): void {
    // 按消息类型分组
    const grouped = new Map<number, IMMessagePayload[]>()
    payloads.forEach((payload) => {
      const type = payload.type as number
      if (!grouped.has(type)) {
        grouped.set(type, [])
      }
      grouped.get(type)!.push(payload)
    })

    console.debug('[MessageDispatcher] 评论消息分组结果:', {
      groupCount: grouped.size,
      groups: Array.from(grouped.entries()).map(([type, msgs]) => ({
        type,
        count: msgs.length,
      })),
    })

    // 批量调用处理器（按类型）
    grouped.forEach((typePayloads, type) => {
      const entry = this.handlers.get(type)

      if (entry) {
        const { handler, isBatch } = entry
        try {
          // ✅ v3.2.0 优化：智能判断处理方式
          if (isBatch === true || isBatchHandler(handler)) {
            // 真正的批量处理：一次性传递所有该类型的消息
            const batchHandler = handler as (payloads: IMMessagePayload[]) => void
            batchHandler(typePayloads)
          }
          else {
            // ✅ v3.2.0 修复：直接逐条调用，不使用 dispatchBatches（避免与缓冲机制冲突）
            const singleHandler = handler as (payload: IMMessagePayload) => void
            typePayloads.forEach((payload) => {
              try {
                singleHandler(payload)
              }
              catch (error) {
                console.error('[MessageDispatcher] 单条处理失败:', {
                  error,
                  payloadId: payload.id,
                })
              }
            })
          }
        }
        catch (error) {
          console.error('[MessageDispatcher] 处理器调用失败:', {
            error,
            type,
            count: typePayloads.length,
          })
        }
      }
    })
  }
}

// ============================================
// Hook 封装
// ============================================

/**
 * Hook 封装：获取 MessageDispatcher 单例
 *
 * @description
 * 便捷的 Hook 函数，用于在 Vue 组件中获取 MessageDispatcher 实例
 *
 * @returns MessageDispatcher 实例
 *
 * @example
 * ```ts
 * import { useMessageDispatcher } from '@livecore/core'
 *
 * const dispatcher = useMessageDispatcher()
 *
 * // 注册处理器
 * dispatcher.registerHandler(
 *   CommentTypeEnum.comment,
 *   (payload) => {
 *     commentStore.addComment(payload)
 *   }
 * )
 *
 * // 初始化
 * dispatcher.init(imAdapter)
 * ```
 */
export function useMessageDispatcher() {
  const dispatcher = MessageDispatcher.getInstance()
  return dispatcher
}
