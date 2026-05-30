/**
 * @module services/api/S/watchReportRetryQueue
 * @description 观看埋点本地重试队列
 *
 * 小程序进入后台后异步请求可能被系统中断。这里在发起兜底上报前先落本地队列，
 * 下次冷启动/前台恢复时重放，避免 onLaunch 新上下文无法补传上一段观看进度。
 */

import { postVideoProcess, type NewVideoProcessParams } from './stream'

interface PendingWatchReport {
  id: string
  params: NewVideoProcessParams
  createdAt: number
}

const STORAGE_KEY = 'JTLive:PendingWatchReports'
const MAX_QUEUE_SIZE = 10
const MAX_REPORT_AGE_MS = 10 * 60 * 1000

/**
 * 是否启用“观看埋点本地补偿队列”。
 *
 * 使用说明：
 * - true：小程序后台/回收前的强制观看埋点会先写入本地队列，成功上报后删除；
 *         如果请求被系统中断，下次 onLaunch/onShow 会尝试补传。
 * - false：完全关闭本地队列能力，只保留原有即时上报逻辑。
 *
 * 注意：
 * 1. 该开关只影响补偿队列，不影响正常观看中的 reportInterval 周期上报。
 * 2. 如果后端未做幂等去重，建议灰度验证后再保持开启。
 */
export const ENABLE_WATCH_REPORT_RETRY_QUEUE = false

export function isWatchReportRetryQueueEnabled(): boolean {
  return ENABLE_WATCH_REPORT_RETRY_QUEUE
}

function readQueue(): PendingWatchReport[] {
  try {
    const value = uni.getStorageSync(STORAGE_KEY)
    return Array.isArray(value) ? value : []
  } catch (error) {
    console.warn('[WatchReportRetryQueue] 读取队列失败:', error)
    return []
  }
}

function writeQueue(queue: PendingWatchReport[]): void {
  try {
    uni.setStorageSync(STORAGE_KEY, queue.slice(-MAX_QUEUE_SIZE))
  } catch (error) {
    console.warn('[WatchReportRetryQueue] 写入队列失败:', error)
  }
}

function clearQueue(): void {
  try {
    uni.removeStorageSync(STORAGE_KEY)
  } catch (error) {
    console.warn('[WatchReportRetryQueue] 清空队列失败:', error)
  }
}

function isExpiredReport(item: PendingWatchReport, now = Date.now()): boolean {
  return typeof item.createdAt !== 'number'
    || !Number.isFinite(item.createdAt)
    || now - item.createdAt > MAX_REPORT_AGE_MS
    || item.createdAt > now + 60 * 1000
}

function pruneExpiredReports(): PendingWatchReport[] {
  const now = Date.now()
  const queue = readQueue()
  if (!queue.length) return []

  const validQueue = queue.filter((item) => !isExpiredReport(item, now))
  if (validQueue.length !== queue.length) {
    writeQueue(validQueue)
  }

  return validQueue
}

export function enqueuePendingWatchReport(params: NewVideoProcessParams): string {
  // 开关关闭时不写本地队列，保持原有“直接请求”行为。
  if (!isWatchReportRetryQueueEnabled()) {
    return ''
  }

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const queue = readQueue()
  queue.push({
    id,
    params,
    createdAt: Date.now(),
  })
  writeQueue(queue)
  return id
}

export function removePendingWatchReport(id: string): void {
  if (!id || !isWatchReportRetryQueueEnabled()) return

  const queue = readQueue().filter((item) => item.id !== id)
  writeQueue(queue)
}

let isDraining = false

export async function drainPendingWatchReportQueue(): Promise<void> {
  // 开关关闭时清理历史残留，避免旧版本写入的 600s 补偿数据在未来重新补传。
  if (!isWatchReportRetryQueueEnabled()) {
    clearQueue()
    return
  }
  if (isDraining) return

  const queue = pruneExpiredReports()
  if (!queue.length) return

  isDraining = true
  try {
    for (const item of queue) {
      try {
        // 关键字段校验：任一为空则跳过本条，移出队列
        const p = item.params
        if (!p.courseId || !p.createBy || !p.dealerId || !p.videoId || !p.shareId) {
          console.warn('[WatchReportRetryQueue] 参数校验失败，丢弃本条:', {
            id: item.id,
            courseId: p.courseId,
            createBy: p.createBy,
            dealerId: p.dealerId,
            videoId: p.videoId,
            shareId: p.shareId,
          })
          removePendingWatchReport(item.id)
          continue
        }
        // 直播场景额外校验
        if (p.courseType === 1 && (!p.liveStreamingStart || !p.liveStreamingEnd)) {
          console.warn('[WatchReportRetryQueue] 直播参数校验失败，丢弃本条:', {
            id: item.id,
            liveStreamingStart: p.liveStreamingStart,
            liveStreamingEnd: p.liveStreamingEnd,
          })
          removePendingWatchReport(item.id)
          continue
        }

        await postVideoProcess(item.params)
        removePendingWatchReport(item.id)
        console.info('[WatchReportRetryQueue] 待补偿观看埋点上报成功:', {
          id: item.id,
          courseId: item.params.courseId,
          playFlag: item.params.playFlag,
          durationTime: item.params.durationTime,
        })
      } catch (error) {
        console.warn('[WatchReportRetryQueue] 待补偿观看埋点上报失败，保留队列:', {
          id: item.id,
          error,
        })
        break
      }
    }
  } finally {
    isDraining = false
  }
}
