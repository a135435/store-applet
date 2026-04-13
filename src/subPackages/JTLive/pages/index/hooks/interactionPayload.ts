/**
 * @module pages/index/hooks/interactionPayload
 * @description IM 交互消息载荷解析工具
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 提供 IM 消息载荷的解析、提取和类型转换工具函数。
 * 用于处理直播间 IM 推送的复杂嵌套消息结构，统一提取业务数据。
 *
 * @features
 * - 安全 JSON 解析：避免 JSON.parse 异常
 * - 多层级数据收集：从嵌套结构中递归提取所有可能的数据源
 * - 类型安全提取：从多源数据中安全提取 string/number/boolean/array
 * - 类型匹配查找：根据 type 字段快速定位特定类型消息
 * - 时间戳转换：统一处理秒级/毫秒级时间戳
 *
 * @example
 * ```typescript
 * const sources = collectInteractionPayloadSources(imMessage)
 * const lotteryId = pickStringFromSources(sources, ['lotteryId', 'id'])
 * const duration = pickNumberFromSources(sources, ['duration', 'countDown'])
 * const typedPayload = findTypedPayload(sources, ['lottery_publish_notify'])
 * ```
 */

/** 判断值是否为普通对象（非数组） */
function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * 安全解析 JSON 字符串
 * - 仅接受以 { 或 [ 开头的字符串
 * - 失败时返回 null 而不抛出异常
 */
export function safeParseJSON<T = unknown>(value: unknown): T | null {
  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()
  if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
    return null
  }

  try {
    return JSON.parse(trimmed) as T
  }
  catch {
    return null
  }
}

/**
 * 将候选数据加入遍历队列
 * - 跳过 null/undefined 和已处理过的值
 */
function pushCandidate(
  queue: unknown[],
  seen: Set<unknown>,
  candidate: unknown,
) {
  if (candidate == null || seen.has(candidate)) {
    return
  }

  seen.add(candidate)
  queue.push(candidate)
}

/**
 * 从嵌套消息结构中收集所有可能的数据源
 * - 递归遍历 payload/data/userDefinedField/customData/ext/message 等嵌套字段
 * - 支持解析 JSON 字符串形式的嵌套数据
 * - 返回扁平化的数据源数组，供后续提取使用
 */
export function collectInteractionPayloadSources(input: unknown): Record<string, any>[] {
  const sources: Record<string, any>[] = []
  const queue: unknown[] = []
  const seen = new Set<unknown>()

  pushCandidate(queue, seen, input)

  while (queue.length > 0) {
    const current = queue.shift()
    const parsed = safeParseJSON(current) ?? current

    if (Array.isArray(parsed)) {
      parsed.forEach(item => pushCandidate(queue, seen, item))
      continue
    }

    if (!isRecord(parsed)) {
      continue
    }

    sources.push(parsed)

    pushCandidate(queue, seen, parsed.payload)
    pushCandidate(queue, seen, parsed.data)
    pushCandidate(queue, seen, parsed.userDefinedField)
    pushCandidate(queue, seen, parsed.customData)
    pushCandidate(queue, seen, parsed.ext)
    pushCandidate(queue, seen, parsed.message)
    pushCandidate(queue, seen, parsed.liveLotteryInfo)
    pushCandidate(queue, seen, parsed.livePrizeInfo)
  }

  return sources
}

/**
 * 从多数据源中提取指定类型的值
 * - 按优先级遍历数据源和键名列表
 * - 使用 matcher 函数进行类型转换和校验
 */
function pickValue<T>(
  sources: Record<string, any>[],
  keys: string[],
  matcher: (value: unknown) => T | null,
): T | null {
  for (const source of sources) {
    for (const key of keys) {
      const matched = matcher(source?.[key])
      if (matched != null) {
        return matched
      }
    }
  }

  return null
}

/** 从多数据源中提取字符串值 */
export function pickStringFromSources(sources: Record<string, any>[], keys: string[]) {
  return pickValue(sources, keys, (value) => {
    if (value == null) {
      return null
    }

    if (typeof value === 'string') {
      const trimmed = value.trim()
      return trimmed || null
    }

    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value)
    }

    return null
  })
}

/** 从多数据源中提取数值 */
export function pickNumberFromSources(sources: Record<string, any>[], keys: string[]) {
  return pickValue(sources, keys, (value) => {
    if (value == null || value === '') {
      return null
    }

    const result = Number(value)
    return Number.isFinite(result) ? result : null
  })
}

/** 从多数据源中提取布尔值 */
export function pickBooleanFromSources(sources: Record<string, any>[], keys: string[]) {
  return pickValue(sources, keys, (value) => {
    if (typeof value === 'boolean') {
      return value
    }

    if (typeof value === 'number') {
      return value === 1
    }

    if (typeof value === 'string') {
      if (value === 'true' || value === '1') {
        return true
      }

      if (value === 'false' || value === '0') {
        return false
      }
    }

    return null
  })
}

/** 从多数据源中提取数组值 */
export function pickArrayFromSources(sources: Record<string, any>[], keys: string[]) {
  return pickValue(sources, keys, (value) => {
    if (Array.isArray(value)) {
      return value
    }

    const parsed = safeParseJSON(value)
    return Array.isArray(parsed) ? parsed : null
  })
}

/**
 * 根据 type 字段查找特定类型的消息载荷
 * - 支持 type/eventType/msgType/subType 多种字段名
 * - 返回第一个匹配的数据源
 */
export function findTypedPayload(
  sources: Record<string, any>[],
  expectedTypes: string[],
) {
  const typeKeys = ['type', 'eventType', 'msgType', 'subType']

  return sources.find((source) => {
    return typeKeys.some((key) => {
      const value = source?.[key]
      return typeof value === 'string' && expectedTypes.includes(value)
    })
  }) || null
}

/**
 * 将时间值转换为毫秒级时间戳
 * - 支持秒级（< 10亿）和毫秒级（> 10亿）时间戳
 * - 支持日期字符串解析
 * - 无效值返回 0
 */
export function toTimestamp(value: unknown) {
  if (value == null || value === '') {
    return 0
  }

  if (typeof value === 'number') {
    return Number.isFinite(value)
      ? (value > 10_000_000_000 ? value : value * 1000)
      : 0
  }

  const numeric = Number(value)
  if (Number.isFinite(numeric) && numeric > 0) {
    return numeric > 10_000_000_000 ? numeric : numeric * 1000
  }

  const dateValue = new Date(String(value)).getTime()
  return Number.isFinite(dateValue) ? dateValue : 0
}
