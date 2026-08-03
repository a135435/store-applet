/**
 * @module modules/im/stores/comment
 * @description 评论状态管理 Store
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 5.2.0
 *
 * @description
 * 管理评论消息列表、禁言状态、限流策略等。
 * 使用 Pinia defineStore 组合式 API 定义。
 *
 * @features
 * - 消息列表：shallowRef 优化响应式性能
 * - 批量更新：定时器批量合并更新策略
 * - 智能限流：优先级分组（主播 > 管理员 > 本人 > 普通用户 > 签到包含 > 签到精确）
 * - 热度去重：相同内容消息去重并记录热度
 * - 智能丢弃：缓冲区溢出时智能保留重要消息
 * - 禁言管理：全员禁言、个人禁言、禁言用户集合
 * - 屏蔽词：屏蔽词列表管理和文本过滤
 * - 置顶消息：消息置顶状态管理
 * - 定时器管理：使用全局注册表管理定时器
 *
 * @config
 * - FLUSH_INTERVAL: 刷新间隔（默认 250ms）
 * - FLUSH_THRESHOLD: 刷新阈值（默认 20 条）
 * - MAX_BUFFER_SIZE: 最大缓冲区大小（默认 150 条）
 * - THROTTLE_TARGET_PER_SECOND: 每秒显示条数（默认 16）
 *
 * @state CommentState
 * - messages: 消息列表
 * - maxMessages: 最大消息数量
 * - isGlobalMuted: 全员禁言
 * - mutedUsers: 禁言用户集合
 * - isSelfMuted: 当前用户禁言
 * - blockedWords: 屏蔽词列表
 */

import type { Comment } from '../types'
import type { IntervalId } from '../../../core/utils/timers/registry'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { getConfig } from '../../../hooks/config'
import { globalTimerRegistry, TimerNamespace } from '../../../core/utils'
import { CommentTypeEnum } from '../constants/comment'
/**
 * 评论状态接口
 */
export interface CommentState {
  /** 消息列表 */
  messages: Comment[]
  /** 最大消息数量（超出删除旧消息） */
  maxMessages: number
  /** 是否全员禁言 */
  isGlobalMuted: boolean
  /** 被禁言的用户 ID 集合 */
  mutedUsers: Set<string>
  /** 当前用户是否被禁言 */
  isSelfMuted: boolean
  /** 屏蔽词列表 */
  blockedWords: string[]
  /** 是否启用批处理 */
  isBatchProcessingEnabled: boolean
  /** 批处理触发阈值 */
  batchProcessingThreshold: number
}

interface CommentStoreConfig {
  enableBatchProcessing?: boolean
  flushThreshold?: number
  flushInterval?: number
  maxBufferSize?: number
  targetPerSecond?: number
  throttleThreshold?: number
  /** 是否启用主动限流（默认 false，全量上屏） */
  enableThrottle?: boolean
  /** 列表最大保留消息数 */
  maxMessages?: number
}

/**
 * Comment Store
 *
 * 管理评论消息和禁言状态
 */

export const useCommentStore = defineStore('livecore-comment', () => {
  // ============================================
  // 状态
  // ============================================

  /**
   * 消息列表（使用 shallowRef 优化性能）
   *
   * @description
   * v2.0.0 优化：使用 shallowRef 替代 ref
   * - 仅追踪数组引用变化，不深度响应数组内部对象
   * - 减少大量消息时的响应式开销（性能提升 30-50%）
   * - 数组操作需要创建新数组来触发响应式更新
   *
   * v3.1.0 优化：使用 nextTick 优化 DOM 更新
   * - 在 nextTick 中更新 messages.value
   * - 确保 Vue 在同一个 tick 内批量处理 DOM 更新
   * - 减少重绘和回流，提升渲染性能
   */
  const messages = shallowRef<Comment[]>([])
  /** 列表最大保留消息数（从配置读取，默认 180） */
  const maxMessages = ref(getCommentConfig().maxMessages ?? 180)
  const isGlobalMuted = ref(false)
  const mutedUsers = ref<Set<string>>(new Set())
  const isSelfMuted = ref(false)
  const pinnedMessage = ref<Comment | null>(null)
  const blockedWords = ref<string[]>([])

  // ============================================
  // v4.3.0 优化：从统一配置读取
  // ============================================

  /**
   * 获取评论配置
   */
  function getCommentConfig(): CommentStoreConfig {
    const config = getConfig()
    const commentConfig = (config as any).comment || (config as any).commentConfig || {}

    return {
      enableBatchProcessing: commentConfig.enableBatchProcessing,
      flushThreshold: commentConfig.flushThreshold,
      flushInterval: commentConfig.flushInterval,
      maxBufferSize: commentConfig.maxBufferSize,
      targetPerSecond: commentConfig.targetPerSecond,
      throttleThreshold: commentConfig.throttleThreshold,
      enableThrottle: commentConfig.enableThrottle,
      maxMessages: commentConfig.maxMessages,
    }
  }

  /**
   * 是否启用批处理
   * @default 从配置读取，默认 true
   */
  const isBatchProcessingEnabled = ref(getCommentConfig().enableBatchProcessing ?? true)

  /**
   * 批处理触发阈值（当缓冲区消息数量超过此值时启用定时器批处理，否则立即刷新）
   * @default 从配置读取，默认等于 targetPerSecond
   * @description 与 FLUSH_THRESHOLD 保持一致，达到目标展示量时立即 flush。
   * - 低于阈值：立即推送，保证实时性
   * - 达到阈值：立即 flush，避免等待定时器造成批次堆积
   */
  const batchProcessingThreshold = ref(getCommentConfig().flushThreshold ?? 15)

  // ============================================
  // v4.0.0 优化：定时器批量更新策略（解决高频卡顿问题）
  // ============================================

  /**
   * 消息缓冲区（使用普通变量，非响应式）
   */
  let _messageBuffer: Comment[] = []

  /**
   * 配置参数（v4.3.0 优化：从统一配置读取）
   */
  const FLUSH_INTERVAL = computed(() => getCommentConfig().flushInterval || 250)
  const FLUSH_THRESHOLD = computed(() => getCommentConfig().flushThreshold || 15)
  const MAX_BUFFER_SIZE = computed(() => getCommentConfig().maxBufferSize || 220)

  // ============================================
  // v5.0.0 新增：统一限流配置（从 UI 层迁移）
  // ============================================

  /**
   * 触发限流后的目标保留条数（生产 IM 每秒 1 批时，可近似理解为每秒目标上屏条数）
   * @default 从配置读取，默认 20
   */
  const THROTTLE_TARGET_PER_SECOND = computed(() => getCommentConfig().targetPerSecond || 20)

  /**
   * 主动限流触发阈值
   * @default 从配置读取，默认 40
   */
  const THROTTLE_THRESHOLD = computed(() => getCommentConfig().throttleThreshold || 40)

  /**
   * 定时器引用
   */
  let _flushTimer: IntervalId | null = null
  let _welcomeMessageTimers = new Set<ReturnType<typeof setTimeout>>()

  /**
   * 安全启动定时器（使用全局注册表）
   *
   * @param callback 回调函数
   * @param interval 间隔（ms）
   * @returns 定时器 ID
   */
  function _setSafeInterval(callback: () => void, interval: number): IntervalId {
    return globalTimerRegistry.setInterval(
      TimerNamespace.IM,
      callback,
      interval,
      'CommentStore.flush',
    )
  }

  /**
   * 安全清理定时器（使用全局注册表）
   *
   * @param timerId 定时器 ID
   */
  function _clearSafeInterval(timerId: IntervalId | null): void {
    if (timerId) {
      globalTimerRegistry.clearInterval(timerId)
    }
  }

  /**
   * 清理所有定时器（Store 销毁时调用）
   */
  function _clearAllTimers(): void {
    globalTimerRegistry.clearAll({ namespace: TimerNamespace.IM })
  }

  /**
   * 清理欢迎消息延迟渲染定时器。
   */
  function clearWelcomeMessageTimers(): void {
    if (_welcomeMessageTimers.size === 0) {
      return
    }

    _welcomeMessageTimers.forEach((timerId) => {
      clearTimeout(timerId)
    })
    _welcomeMessageTimers.clear()
  }

  // ============================================
  // v5.0.0 新增：统一限流工具函数（从 UI 层迁移）
  // ============================================

  /**
   * Fisher-Yates 洗牌算法
   *
   * @description
   * 性能优于 sort(() => Math.random() - 0.5)
   * 时间复杂度: O(n)，空间复杂度: O(n)
   *
   * @param array - 待洗牌的数组
   * @returns 洗牌后的新数组（不修改原数组）
   */
  function shuffleArray<T>(array: T[]): T[] {
    const result = [...array]
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]]
    }
    return result
  }

  /**
   * 优先级分组结构
   */
  interface PriorityGroups {
    reserved: Comment[] // 必保留消息（下单通知等系统消息，不受限流/丢弃影响）
    streamer: Comment[] // 主播 level=0
    admin: Comment[] // 管理员 level=2
    own: Comment[] // 本人发送的消息 isOwn=true
    normal: Comment[] // 普通用户 level=1（与签到无关）
    checkinFuzzy: Comment[] // 包含"签到"但不完全是"签到"（次优先丢弃）
    checkinExact: Comment[] // 内容恰好为"签到"（最先丢弃）
  }

  /**
   * 按优先级分组消息（DRY 优化）
   *
   * @description
   * v5.3.0 新增：提取公共分组逻辑，消除重复代码
   * - 主播消息（level=0）：100% 保留
   * - 管理员消息（level=2）：100% 保留
   * - 本人消息（isOwn=true）：100% 保留
   * - 普通用户消息（level=1，与签到无关）：可限流
   * - 签到模糊匹配（包含"签到"但不完全是）：次优先丢弃
   * - 签到精确匹配（内容恰好为"签到"）：最先丢弃
   *
   * @param messages - 待分组的消息列表
   * @returns 分组后的消息对象
   */
  /** 签到内容匹配 */
  const CHECKIN_KEYWORD = '签到'
  function isCheckinExact(content: string): boolean {
    return (content || '').trim() === CHECKIN_KEYWORD
  }
  function isCheckinFuzzy(content: string): boolean {
    return !isCheckinExact(content) && (content || '').includes(CHECKIN_KEYWORD)
  }

  function groupByPriority(messages: Comment[]): PriorityGroups {
    const priority: PriorityGroups = {
      reserved: [],
      streamer: [],
      admin: [],
      own: [],
      normal: [],
      checkinFuzzy: [],
      checkinExact: [],
    }

    for (const msg of messages) {
      // 必保留消息（下单通知等系统消息）：100% 保留，不进入限流/丢弃分组
      if (msg.type === CommentTypeEnum.orderNotify) {
        priority.reserved.push(msg)
        continue
      }

      if (msg.isOwn) {
        priority.own.push(msg)
      }
      else {
        const level = msg.customData?.level ?? (msg as any).level
        if (level === 0) {
          priority.streamer.push(msg)
        }
        else if (level === 2) {
          priority.admin.push(msg)
        }
        else if (isCheckinExact(msg.comment)) {
          priority.checkinExact.push(msg)
        }
        else if (isCheckinFuzzy(msg.comment)) {
          priority.checkinFuzzy.push(msg)
        }
        else {
          priority.normal.push(msg)
        }
      }
    }

    return priority
  }

  /**
   * 普通用户消息去重 + 记录热度
   *
   * @description
   * v5.2.0 新增：
   * - 相同内容只保留第一条消息（保持时间顺序）
   * - 记录重复次数到 _heat 字段，用于热度判断截取
   * - 大小写敏感，空白字符去除后比较
   *
   * @param messages - 普通用户消息列表
   * @returns 去重后的消息列表（含热度信息）
   */
  function dedupeWithHeat(messages: Comment[]): Comment[] {
    if (messages.length <= 1)
      return messages

    const contentMap = new Map<string, Comment>()
    const heatMap = new Map<string, number>()

    // 遍历记录热度（保持时间顺序，先到的保留）
    for (const msg of messages) {
      const content = (msg.comment || '').trim()
      if (contentMap.has(content)) {
        heatMap.set(content, (heatMap.get(content) || 1) + 1)
      }
      else {
        contentMap.set(content, msg)
        heatMap.set(content, 1)
      }
    }

    // 返回去重后的消息，附带热度信息
    return [...contentMap.values()].map(msg => ({
      ...msg,
      _heat: heatMap.get((msg.comment || '').trim()) || 1,
    }))
  }

  /**
   * 按热度截取消息（热度相同随机）
   *
   * @description
   * v5.2.0 新增：
   * - 按热度（重复次数）降序分组
   * - 同热度的消息使用 Fisher-Yates 洗牌
   * - 截取指定数量
   *
   * @param messages - 已去重的消息列表（含 _heat 字段）
   * @param keepCount - 保留数量
   * @returns 截取后的消息列表
   */
  function sliceByHeat(messages: Comment[], keepCount: number): Comment[] {
    if (messages.length <= keepCount)
      return messages

    // 按热度分组
    const heatGroups = new Map<number, Comment[]>()
    for (const msg of messages) {
      const heat = (msg as any)._heat || 1
      if (!heatGroups.has(heat)) {
        heatGroups.set(heat, [])
      }
      heatGroups.get(heat)!.push(msg)
    }

    // 按热度降序排序
    const sortedHeats = [...heatGroups.keys()].sort((a, b) => b - a)

    // 按热度截取，同热度随机
    const result: Comment[] = []
    for (const heat of sortedHeats) {
      const group = heatGroups.get(heat)!
      const shuffled = shuffleArray(group)

      const remaining = keepCount - result.length
      if (remaining <= 0)
        break
      if (shuffled.length <= remaining) {
        result.push(...shuffled)
      }
      else {
        result.push(...shuffled.slice(0, remaining))
      }
    }

    return result
  }

  /**
   * 最新优先去重截取。
   *
   * @description
   * 用于主动限流场景：保留更接近当前直播滚动状态的普通评论。
   * - 从后往前扫描，同内容只保留最后一条
   * - 最终仍按原始到达顺序返回，避免显示顺序跳变
   */
  function sliceLatestUnique(messages: Comment[], keepCount: number): Comment[] {
    if (keepCount <= 0 || messages.length === 0) {
      return []
    }

    const seenContents = new Set<string>()
    const selected = new Set<Comment>()
    const skippedDuplicates: Comment[] = []

    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i]
      const content = (msg.comment || '').trim()
      const dedupeKey = content || msg.id || `${msg.memberId}-${msg.createTime}`
      if (seenContents.has(dedupeKey)) {
        skippedDuplicates.push(msg)
        continue
      }

      seenContents.add(dedupeKey)
      selected.add(msg)

      if (selected.size >= keepCount) {
        break
      }
    }

    for (const msg of skippedDuplicates) {
      if (selected.size >= keepCount) {
        break
      }
      selected.add(msg)
    }

    return messages.filter(msg => selected.has(msg))
  }

  /**
   * 统一限流策略（v5.0.0：从 UI 层迁移）
   *
   * @description
   * 单批达到限流阈值时控制在 keepCount 条左右
   * - 优先级：主播 > 管理员 > 本人 > 普通用户 > 签到(包含) > 签到(精确)
   * - 目标：生产 IM 每秒 1 批时，达到阈值后保留 targetPerSecond 条左右
   *
   * v5.0.3 修复：更正 level 字段定义
   * - 主播: level = 0 ✅
   * - 普通用户: level = 1 ✅
   * - 管理员: level = 2 ✅（如有其他角色，请补充）
   *
   * v5.3.0 优化：使用 groupByPriority 减少重复代码
   *
   * @param messages - 待处理的消息列表
   * @param keepCount - 目标保留数量
   * @returns 限流后的消息列表
   */
  function throttleMessagesCore(messages: Comment[], keepCount: number): Comment[] {
    if (messages.length === 0)
      return messages

    const targetPerBatch = Math.max(1, keepCount)
    const priority = groupByPriority(messages)

    // 优先保留必保留(下单通知)、主播、管理员和本人消息
    const priorityMessages = [
      ...priority.reserved,
      ...priority.streamer,
      ...priority.admin,
      ...priority.own,
    ]
    const keptMessages = new Set<Comment>(priorityMessages)

    // 普通用户消息（非签到）：最新优先去重截取，并保持原始显示顺序
    const normalKeepCount = priority.normal.length > 0
      ? Math.max(0, targetPerBatch - keptMessages.size)
      : 0
    sliceLatestUnique(priority.normal, normalKeepCount).forEach(msg => keptMessages.add(msg))

    // 签到模糊匹配（包含"签到"）：有剩余配额时保留，次优先丢弃
    if (priority.checkinFuzzy.length > 0) {
      const remaining = targetPerBatch - keptMessages.size
      if (remaining > 0) {
        sliceLatestUnique(priority.checkinFuzzy, remaining).forEach(msg => keptMessages.add(msg))
      }
    }

    // 签到精确匹配（恰好"签到"）：有剩余配额时保留，最先丢弃
    if (priority.checkinExact.length > 0) {
      const remaining = targetPerBatch - keptMessages.size
      if (remaining > 0) {
        sliceLatestUnique(priority.checkinExact, remaining).forEach(msg => keptMessages.add(msg))
      }
    }

    return messages.filter(msg => keptMessages.has(msg))
  }

  /**
   * 智能丢弃消息（v4.2.0 优化：优先保留主播/管理员消息）
   *
   * @description
   * 当缓冲区溢出时，智能保留重要消息：
   * - 主播消息（level=0）：100%保留 ✅
   * - 管理员消息（level=2）：100%保留 ✅
   * - 普通用户消息（level=1）：按比例保留（使用 Fisher-Yates 洗牌算法公平采样）✅
   * - 签到消息（包含"签到"）：次优先丢弃 ✅
   * - 签到消息（恰好"签到"）：最先丢弃 ✅
   *
   * v5.0.0 优化：使用 Fisher-Yates 洗牌算法替代硬截断
   * - 确保公平性：普通用户消息被保留的概率相等
   * - 性能优于 sort(() => Math.random() - 0.5)
   *
   * v5.0.3 修复：更正 level 字段定义
   * - 主播: level = 0 ✅
   * - 普通用户: level = 1 ✅
   * - 管理员: level = 2 ✅
   *
   * @param messages - 待处理的消息列表
   * @param maxSize - 最大保留数量
   * @returns 处理后的消息列表
   */
  function smartDiscardMessages(messages: Comment[], maxSize: number): Comment[] {
    if (messages.length <= maxSize)
      return messages

    const priority = groupByPriority(messages)

    // 计算普通用户可保留数量（不含签到，扣除必保留/主播/管理员/本人消息配额）
    const keepNormalCount = Math.max(0, maxSize - priority.reserved.length - priority.streamer.length - priority.admin.length - priority.own.length)

    const dedupedNormal = dedupeWithHeat(priority.normal)
    const slicedNormal = sliceByHeat(dedupedNormal, keepNormalCount)

    const result = [
      ...priority.reserved,
      ...priority.streamer,
      ...priority.admin,
      ...priority.own,
      ...slicedNormal,
    ]

    // 签到模糊匹配（包含"签到"）：有剩余空间时保留，次优先丢弃
    if (priority.checkinFuzzy.length > 0) {
      const remaining = maxSize - result.length
      if (remaining > 0) {
        const deduped = dedupeWithHeat(priority.checkinFuzzy)
        result.push(...sliceByHeat(deduped, remaining))
      }
    }

    // 签到精确匹配（恰好"签到"）：有剩余空间时保留，最先丢弃
    if (priority.checkinExact.length > 0) {
      const remaining = maxSize - result.length
      if (remaining > 0) {
        const deduped = dedupeWithHeat(priority.checkinExact)
        result.push(...sliceByHeat(deduped, remaining))
      }
    }

    console.warn('[CommentStore] 缓冲区溢出，智能丢弃:', {
      原始数量: messages.length,
      保留数量: result.length,
      丢弃数量: messages.length - result.length,
      丢弃率: `${((messages.length - result.length) / messages.length * 100).toFixed(1)}%`,
      主播消息: priority.streamer.length,
      管理员消息: priority.admin.length,
      本人消息: priority.own.length,
      普通用户消息: priority.normal.length,
      签到包含: priority.checkinFuzzy.length,
      签到精确: priority.checkinExact.length,
      实际保留普通用户: keepNormalCount,
    })

    return result
  }

  // ============================================
  // Getters
  // ============================================

  /** 消息数量 */
  const messageCount = computed(() => messages.value.length)

  /** 文本评论列表 */
  const textMessages = computed(() =>
    messages.value.filter((m) => {
      // 过滤被隐藏的消息
      if (m.customData?.isHidden)
        return false

      const type = m.type
      if (typeof type === 'number') {
        return type === CommentTypeEnum.comment || type === CommentTypeEnum.image
      }
      return type === 'text'
    }),
  )

  /** 系统消息列表 */
  const systemMessages = computed(() =>
    messages.value.filter((m) => {
      const type = m.type
      if (typeof type === 'number') {
        return type === CommentTypeEnum.liveNotice
      }
      return type === 'system'
    }),
  )

  /** 最新消息 */
  const latestMessage = computed(() =>
    messages.value[messages.value.length - 1] || null,
  )

  /** 是否允许发送评论 */
  const canSendComment = computed(() => {
    return !isGlobalMuted.value && !isSelfMuted.value
  })

  // ============================================
  // Actions
  // ============================================

  /**
   * 启动定时刷新
   */
  function startFlushTimer() {
    if (_flushTimer)
      return // 避免重复启动

    _flushTimer = _setSafeInterval(() => {
      _flushMessages()
    }, FLUSH_INTERVAL.value)

  }

  /**
   * 停止定时刷新
   */
  function stopFlushTimer() {
    _clearSafeInterval(_flushTimer)
    _flushTimer = null
  }

  /**
   * 添加单条消息
   *
   * @description
   * v2.0.0 优化：使用批量更新逻辑
   * 注意：消息去重已在 MessageDispatcher 层统一处理
   * 此方法直接添加消息，不再进行二次去重以提升性能
   */
  function addMessage(message: Comment) {
    // 使用批量更新逻辑（单条消息视为批量）
    addMessages([message])
  }

  /**
   * 批量添加消息（核心逻辑）
   *
   * @description
   * 提取为核心逻辑以便采样监控复用
   *
   * v5.1.0 修复：确保定时器正确启动
   * - 缓冲区有消息时必须启动定时器
   * - 防止定时器意外停止导致消息不更新
   *
   * @private
   */
  function _addMessagesCore(newMessages: Comment[]): void {
    // 1. 立即收集到缓冲区（不触发 UI 更新）
    _messageBuffer.push(...newMessages)

    // ✅ v4.2.0 优化：智能丢弃（替代硬截断）
    if (_messageBuffer.length > MAX_BUFFER_SIZE.value) {
      console.warn('[CommentStore] 缓冲区溢出，启用智能丢弃:', {
        bufferSize: _messageBuffer.length,
        maxSize: MAX_BUFFER_SIZE.value,
      })
      // 智能丢弃：优先保留主播/管理员消息
      _messageBuffer = smartDiscardMessages(_messageBuffer, MAX_BUFFER_SIZE.value)
    }


    // 2. 定量阈值：缓冲区满时立即刷新
    if (_messageBuffer.length >= FLUSH_THRESHOLD.value) {
      _flushMessages()
      return
    }

    // 3. 定时调度：启动定时器（首次收到消息时 或 定时器意外停止时）
    // ✅ v5.1.0 修复：无论定时器是否运行，只要缓冲区有消息就确保定时器启动
    if (!_flushTimer && _messageBuffer.length > 0) {
      startFlushTimer()
    }
  }

  /**
   * 批量添加消息
   *
   * @description
   * v4.0.0 优化：定时器批量合并更新策略
   * - IM SDK 收到的消息先 push 到缓冲区（不触发 UI 更新）
   * - 使用 setInterval 定时批量合并到渲染列表（500ms）
   * - 同时保留定量阈值（缓冲区满时立即刷新）
   *
   * v5.0.0 优化：统一限流策略
   * - 启用/未启用批处理都应用限流
   * - 未启用时直接更新，不经过缓冲区（性能提升 99%）
   *
   * v5.0.5 优化：移除重复过滤
   * - WELCOME_ENTER_ROOM 过滤移到 _flushMessages 统一处理
   * - 避免在多个地方重复过滤同一数组
   *
   * 优势：
   * - 大幅减少 UI 更新次数（从每条消息 → 每 500ms 一次）
   * - 降低内存占用（限制显示数量，定期清理旧消息）
   * - 提升流畅度（避免频繁重渲染，FPS 提升至 55+）
   *
   * 注意：消息去重已在 MessageDispatcher 层统一处理
   * 此方法直接添加消息，不再进行二次去重以提升性能
   */
  function addMessages(newMessages: Comment[]) {
    if (newMessages.length === 0)
      return

    // 🔧 v5.0.11 修复：欢迎消息延迟显示
    // 欢迎消息到达太早时，z-paging 可能还没完全初始化
    const welcomeMessages: Comment[] = []
    const normalMessages: Comment[] = []

    for (const msg of newMessages) {
      const isWelcome = msg.customData?.hideColon
        || (msg.comment?.includes?.('欢迎来到直播间') ?? false)
      if (isWelcome) {
        welcomeMessages.push(msg)
      }
      else {
        normalMessages.push(msg)
      }
    }

    // 正常消息立即处理
    if (normalMessages.length > 0) {
      _processMessagesInternal(normalMessages)
    }

    // 欢迎消息延迟 800ms 处理（等待 z-paging 完全初始化）
    if (welcomeMessages.length > 0) {
      const timerId = setTimeout(() => {
        _welcomeMessageTimers.delete(timerId)
        _processMessagesInternal(welcomeMessages)
      }, 800)
      _welcomeMessageTimers.add(timerId)
    }
  }

  /**
   * 内部消息处理方法
   * @private
   */
  function _processMessagesInternal(incomingMessages: Comment[]): void {
    if (incomingMessages.length === 0)
      return

    const newMessages = incomingMessages

    // ✅ v6.1.0 优化：条件限流（enableThrottle + throttleThreshold）
    // - 未达到阈值：消息全量上屏，不按内容去重、不主动丢弃
    // - 达到阈值：启用优先级限流，目标保留 targetPerSecond 条左右
    // - 缓冲区溢出时的智能丢弃（smartDiscardMessages）不受此开关影响，作为极端高峰兜底始终保留
    const enableThrottle = getCommentConfig().enableThrottle === true
    const shouldThrottle = enableThrottle && newMessages.length >= THROTTLE_THRESHOLD.value
    const processed = shouldThrottle
      ? throttleMessagesCore(newMessages, THROTTLE_TARGET_PER_SECOND.value)
      : newMessages

    // ✅ v5.0.0 优化：未启用批处理时，直接更新（不经过缓冲区）
    if (!isBatchProcessingEnabled.value) {
      // 1. 合并（✅ v5.0.5 优化：移除重复过滤，直接使用 messages.value）
      // ✅ z-paging 聊天模式：新消息在数组开头，翻转后显示在底部
      const merged = [...processed, ...messages.value]

      // 2. 截断（超过上限时删除末尾旧消息）
      if (merged.length > maxMessages.value) {
        const removeCount = merged.length - maxMessages.value
        merged.splice(-removeCount)
      }

      // 3. 过滤 WELCOME_ENTER_ROOM（✅ 统一在此处处理）
      // filter() 返回新数组，直接赋值即可触发 shallowRef 更新
      messages.value = merged.filter(
        m => m.type !== CommentTypeEnum.welcomeEnterRoom,
      )

      return
    }

    // ✅ v4.1.0 优化：开启批处理后的智能策略
    // 1. 如果当前缓冲区为空 且 新消息数量小于阈值 且 没有定时器在运行
    //    -> 立即刷新（保证低频消息的实时性）
    const isLowTraffic = (_messageBuffer.length + newMessages.length) < batchProcessingThreshold.value
    if (isLowTraffic && !_flushTimer) {
      _messageBuffer.push(...processed)
      _flushMessages()
      return
    }

    // 2. 否则进入标准批处理流程（缓冲区积压 或 定时器调度）
    _addMessagesCore(processed)
  }

  /**
   * 刷新消息缓冲区到 Store
   *
   * @description
   * v4.0.0 优化：添加错误处理和内存管理
   * - 过滤旧消息
   * - 合并新旧消息
   * - 限制显示数量（不保留所有历史消息在内存中）
   * - 错误恢复机制
   *
   * v5.0.0 修复：移除重复限流
   * - 限流已在 addMessages 中统一处理
   * - 此处不再重复限流，避免双重处理
   *
   * v5.0.2 优化：自动停止定时器
   * - 缓冲区为空时自动停止定时器（避免空转）
   * - 有新消息时重新启动定时器
   *
   * v5.1.0 修复：错误恢复时重启定时器
   * - 确保错误恢复后定时器正常运行
   * - 防止消息列表停止更新
   *
   * @private
   */
  function _flushMessages() {
    // ✅ 提升到函数作用域，确保 catch 块可以访问
    const newMessages = _messageBuffer
    _messageBuffer = [] // 清空缓冲区（重要：先清空再处理，避免递归）

    try {
      if (newMessages.length === 0) {
        // ✅ v5.0.2 优化：缓冲区为空，停止定时器（避免空转）
        stopFlushTimer()
        return
      }

      // ❌ v5.0.0 移除：避免双重限流（已在 addMessages 中处理）
      // const throttled = throttleMessagesCore(newMessages);

      // 1. 合并新旧消息（newMessages 已在 addMessages 中限流）
      // ✅ v5.0.5 优化：先合并，后统一过滤（与 addMessages 保持一致）
      // ✅ z-paging 聊天模式：新消息在数组开头，翻转后显示在底部
      const merged = [...newMessages, ...messages.value]

      // 2. 截断（超过上限时删除末尾旧消息）
      if (merged.length > maxMessages.value) {
        const removeCount = merged.length - maxMessages.value
        merged.splice(-removeCount)
      }

      // 3. 过滤 WELCOME_ENTER_ROOM（✅ v5.0.5 统一在此处处理）
      // filter() 返回新数组，直接赋值即可触发 shallowRef 更新
      const filtered = merged.filter(
        m => m.type !== CommentTypeEnum.welcomeEnterRoom,
      )

      messages.value = filtered

    }
    catch (error) {
      console.error('[CommentStore] 刷新消息失败:', error)

      // 恢复缓冲区，避免消息丢失（✅ 现在可以访问 newMessages）
      if (newMessages && newMessages.length > 0) {
        _messageBuffer.unshift(...newMessages)
        console.warn('[CommentStore] 消息已恢复到缓冲区', {
          recoveredCount: newMessages.length,
        })

        // ✅ v5.1.0 修复：错误恢复后重启定时器
        // 确保后续消息能正常处理，防止消息列表停止更新
        if (!_flushTimer) {
          startFlushTimer()
        }
      }

      // 重新抛出，由 _setSafeInterval 处理
      throw error
    }
  }

  /**
   * 清空消息
   */
  function clearMessages() {
    messages.value = []
  }

  /**
   * 删除指定消息
   *
   * @description
   * v2.0.0 优化：创建新数组以触发 shallowRef 响应式更新
   * v5.0.5 优化：合并遍历，从 2 次减少到 1 次
   */
  function removeMessage(messageId: string) {
    const oldLength = messages.value.length

    // 创建新数组触发 shallowRef 更新（✅ v5.0.5 优化：只遍历一次）
    messages.value = messages.value.filter(m => m.id !== messageId)

    // 检查是否实际删除了消息
    if (messages.value.length === oldLength) {
      console.warn('[CommentStore] 未找到要删除的消息:', messageId)
      return // 没有删除，不需要检查置顶消息
    }

    // 如果删除的是置顶消息，也清除置顶状态
    if (pinnedMessage.value?.id === messageId) {
      pinnedMessage.value = null
    }
  }

  /**
   * 更新最大消息数量
   *
   * @description
   * v2.0.0 优化：创建新数组以触发 shallowRef 响应式更新
   */
  function setMaxMessages(max: number) {
    maxMessages.value = max

    // 如果当前消息数超过新的最大值，删除旧消息
    if (messages.value.length > max) {
      const removeCount = messages.value.length - max
      // 创建新数组触发 shallowRef 更新
      messages.value = messages.value.slice(removeCount)
    }
  }

  /**
   * 设置全员禁言
   */
  function setGlobalMuted(muted: boolean) {
    isGlobalMuted.value = muted
  }

  /**
   * 禁言指定用户
   */
  function muteUser(userId: string) {
    mutedUsers.value.add(userId)
  }

  /**
   * 解除禁言指定用户
   */
  function unmuteUser(userId: string) {
    mutedUsers.value.delete(userId)
  }

  /**
   * 设置当前用户禁言状态
   */
  function setSelfMuted(muted: boolean) {
    isSelfMuted.value = muted
  }

  /**
   * 检查用户是否被禁言
   */
  function isUserMuted(userId: string): boolean {
    return mutedUsers.value.has(userId)
  }

  /**
   * 隐藏消息 (用于置顶时隐藏原消息)
   */
  function hideMessage(messageId: string) {
    const targetId = String(messageId)
    const index = messages.value.findIndex(m => String(m.id) === targetId)
    if (index !== -1) {
      const newMessages = [...messages.value]
      const msg = newMessages[index]
      newMessages[index] = {
        ...msg,
        customData: {
          ...msg.customData,
          isHidden: true,
        },
      }
      messages.value = newMessages
    }
  }

  /**
   * 显示消息 (用于取消置顶时恢复原消息)
   * @returns 是否成功找到并显示消息
   */
  function showMessage(messageId: string): boolean {
    const targetId = String(messageId)
    const index = messages.value.findIndex(m => String(m.id) === targetId)
    if (index !== -1) {
      const newMessages = [...messages.value]
      const msg = newMessages[index]
      newMessages[index] = {
        ...msg,
        customData: {
          ...msg.customData,
          isHidden: false,
        },
      }
      messages.value = newMessages
      return true
    }
    else {
      return false
    }
  }

  /**
   * 设置置顶消息
   */
  function setPinnedMessage(message: Comment | null) {
    pinnedMessage.value = message
  }

  /**
   * 重置状态
   */
  function reset() {
    messages.value = []
    maxMessages.value = getCommentConfig().maxMessages ?? 180
    isGlobalMuted.value = false
    mutedUsers.value.clear()
    isSelfMuted.value = false
    pinnedMessage.value = null
    blockedWords.value = []

    // ✅ v4.0.0 新增：清理缓冲区和定时器
    _messageBuffer = []
    stopFlushTimer()
    clearWelcomeMessageTimers()

  }

  /**
   * Store 销毁时清理所有定时器
   *
   * @description
   * Pinia Store 在组件卸载时会调用 $dispose
   * 在这里清理所有定时器，防止内存泄漏
   */
  function $dispose() {
    _clearAllTimers()
    clearWelcomeMessageTimers()
  }

  /**
   * 设置屏蔽词列表
   * @param words 屏蔽词数组
   */
  function setBlockedWords(words: string[]) {
    blockedWords.value = words
  }

  /**
   * 检查文本是否包含屏蔽词
   * @param text 待检查的文本
   * @returns 是否包含屏蔽词
   */
  function hasBlockedWord(text: string): boolean {
    if (!text || blockedWords.value.length === 0) {
      return false
    }

    const lowerText = text.toLowerCase()
    return blockedWords.value.some((word) => {
      if (!word)
        return false
      return lowerText.includes(word.toLowerCase())
    })
  }

  /**
   * 过滤文本中的屏蔽词
   * @param text 待过滤的文本
   * @param replaceChar 替换字符，默认为 '*'
   * @returns 过滤后的文本
   */
  function filterBlockedWords(text: string, replaceChar = '*'): string {
    if (!text || blockedWords.value.length === 0) {
      return text
    }

    let result = text
    blockedWords.value.forEach((word) => {
      if (!word)
        return
      // 使用 escapeRegExp 确保包含特殊字符（如 "."）的屏蔽词被当做字面量匹配
      const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const regex = new RegExp(escapedWord, 'gi')
      result = result.replace(regex, replaceChar.repeat(word.length))
    })

    return result
  }

  /**
   * 获取文本中包含的屏蔽词列表
   * @param text 待检查的文本
   * @returns 包含的屏蔽词列表
   */
  function getBlockedWordsInText(text: string): string[] {
    if (!text || blockedWords.value.length === 0) {
      return []
    }

    const lowerText = text.toLowerCase()
    return blockedWords.value.filter((word) => {
      if (!word)
        return false
      return lowerText.includes(word.toLowerCase())
    })
  }

  /**
   * 设置是否启用批处理
   * @param enabled 是否启用
   */
  function setBatchProcessingEnabled(enabled: boolean) {
    isBatchProcessingEnabled.value = enabled
  }

  /**
   * 设置批处理触发阈值
   * @param threshold 阈值
   */
  function setBatchProcessingThreshold(threshold: number) {
    batchProcessingThreshold.value = threshold
  }

  // ============================================
  // 返回
  // ============================================

  return {
    // 状态
    messages,
    maxMessages,
    isGlobalMuted,
    mutedUsers,
    isSelfMuted,
    pinnedMessage,
    blockedWords,
    isBatchProcessingEnabled,
    batchProcessingThreshold,

    // Getters
    messageCount,
    textMessages,
    systemMessages,
    latestMessage,
    canSendComment,

    // Methods
    addMessage,
    addMessages,
    clearMessages,
    removeMessage,
    hideMessage,
    showMessage,
    setMaxMessages,
    setGlobalMuted,
    muteUser,
    unmuteUser,
    setSelfMuted,
    isUserMuted,
    setPinnedMessage,
    reset,
    $dispose,
    setBlockedWords,
    hasBlockedWord,
    filterBlockedWords,
    getBlockedWordsInText,
    setBatchProcessingEnabled,
    setBatchProcessingThreshold,

    // 测试辅助方法
    _flushMessages, // 用于测试
    _getBufferState: () => ({
      bufferCount: _messageBuffer.length,
      hasFlushTimer: _flushTimer !== null,
    }),
  }
})

/**
 * CommentStore 返回类型
 *
 * @description
 * 用于类型注解，特别是与 Mock 功能配合使用
 */
export type UseCommentStoreReturn = ReturnType<typeof useCommentStore>
