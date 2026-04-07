/**
 * @module pages/index/hooks/interactionPayload
 * @description interactionPayload 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * interactionPayload 相关功能
 */

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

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

export function pickNumberFromSources(sources: Record<string, any>[], keys: string[]) {
  return pickValue(sources, keys, (value) => {
    if (value == null || value === '') {
      return null
    }

    const result = Number(value)
    return Number.isFinite(result) ? result : null
  })
}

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

export function pickArrayFromSources(sources: Record<string, any>[], keys: string[]) {
  return pickValue(sources, keys, (value) => {
    if (Array.isArray(value)) {
      return value
    }

    const parsed = safeParseJSON(value)
    return Array.isArray(parsed) ? parsed : null
  })
}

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
