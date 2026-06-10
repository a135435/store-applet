/**
 * @module services/api/S/watchReportRetryQueue
 * @description 观看埋点本地重试队列
 *
 * 小程序进入后台后异步请求可能被系统中断。这里在发起兜底上报前先落本地队列，
 * 下次冷启动时补传一次，避免 onLaunch 新上下文无法补传上一段观看进度。
 *
 * 注意：这里不是常规错误重试队列，常规观看埋点失败由 WatchReportQueue 处理。
 * App 级队列只兜底“请求被强退中断”的场景，避免每次前台恢复都重复打失败请求。
 * 当前默认关闭，后续灰度验证后再打开。
 */

import { postVideoProcess, type NewVideoProcessParams } from './stream'
import { reportWatchReportQueue } from '@/subPackages/JTLive/modules/player/liveMonitor'

interface PendingWatchReport {
  id: string
  params: NewVideoProcessParams
  createdAt: number
  retryCount: number
  lastError?: string
}

const STORAGE_KEY = 'JTLive:PendingWatchReports'
const MAX_QUEUE_SIZE = 10
const MAX_DRAIN_ATTEMPTS = 1

/**
 * 是否启用“观看埋点本地补偿队列”。
 *
 * 使用说明：
 * - true：小程序后台/回收前的强制观看埋点会先写入本地队列，成功上报后删除；
 *         如果请求被系统中断，下次 onLaunch 会尝试补传一次。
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

function stringifyError(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  try {
    return JSON.stringify(error)
  } catch {
    return String(error)
  }
}

function writeQueue(queue: PendingWatchReport[]): void {
  try {
    uni.setStorageSync(STORAGE_KEY, queue.slice(-MAX_QUEUE_SIZE))
  } catch (error) {
    console.warn('[WatchReportRetryQueue] 写入队列失败:', error)
  }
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
    retryCount: 0,
  })
  writeQueue(queue)
  reportWatchReportQueue({
    queueType: 'anchor_pending',
    action: 'enqueue',
    taskId: id,
    courseId: params.courseId,
    playFlag: params.playFlag,
    durationTime: Number(params.durationTime || 0),
    queueSize: queue.length,
  })
  return id
}

export function removePendingWatchReport(id: string): void {
  if (!id || !isWatchReportRetryQueueEnabled()) return

  const queue = readQueue().filter((item) => item.id !== id)
  writeQueue(queue)
  reportWatchReportQueue({
    queueType: 'anchor_pending',
    action: 'remove',
    taskId: id,
    queueSize: queue.length,
  })
}

let isDraining = false

export async function drainPendingWatchReportQueue(): Promise<void> {
  // 开关关闭时不做冷启动/前台恢复补传，避免影响现网正常埋点链路。
  if (!isWatchReportRetryQueueEnabled()) return
  if (isDraining) return

  const queue = readQueue()
  if (!queue.length) return

  isDraining = true
  try {
    reportWatchReportQueue({
      queueType: 'anchor_pending',
      action: 'drain_start',
      queueSize: queue.length,
    })
    for (const item of queue) {
      if (Number(item.retryCount || 0) >= MAX_DRAIN_ATTEMPTS) {
        removePendingWatchReport(item.id)
        reportWatchReportQueue({
          queueType: 'anchor_pending',
          action: 'remove',
          taskId: item.id,
          courseId: item.params.courseId,
          playFlag: item.params.playFlag,
          durationTime: Number(item.params.durationTime || 0),
          queueSize: readQueue().length,
          failReason: 'max_drain_attempts_reached',
        })
        continue
      }

      try {
        await postVideoProcess(item.params)
        removePendingWatchReport(item.id)
        reportWatchReportQueue({
          queueType: 'anchor_pending',
          action: 'drain_success',
          taskId: item.id,
          courseId: item.params.courseId,
          playFlag: item.params.playFlag,
          durationTime: Number(item.params.durationTime || 0),
          result: 'success',
        })
        console.info('[WatchReportRetryQueue] 待补偿观看埋点上报成功:', {
          id: item.id,
          courseId: item.params.courseId,
          playFlag: item.params.playFlag,
          durationTime: item.params.durationTime,
        })
      } catch (error) {
        const failedQueue = readQueue()
        const failedItem = failedQueue.find((queuedItem) => queuedItem.id === item.id)
        if (failedItem) {
          failedItem.retryCount = Number(failedItem.retryCount || 0) + 1
          failedItem.lastError = stringifyError(error)
          if (failedItem.retryCount >= MAX_DRAIN_ATTEMPTS) {
            writeQueue(failedQueue.filter((queuedItem) => queuedItem.id !== item.id))
          } else {
            writeQueue(failedQueue)
          }
        }
        reportWatchReportQueue({
          queueType: 'anchor_pending',
          action: 'drain_fail',
          taskId: item.id,
          courseId: item.params.courseId,
          playFlag: item.params.playFlag,
          durationTime: Number(item.params.durationTime || 0),
          result: 'fail',
          failReason: stringifyError(error),
        })
        console.warn('[WatchReportRetryQueue] 待补偿观看埋点上报失败，已按一次性补偿策略处理:', {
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
