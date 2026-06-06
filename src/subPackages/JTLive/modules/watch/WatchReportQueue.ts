import type { NewVideoProcessParams } from '@/services/api/S/stream'

export type WatchReportTaskStatus = 'pending' | 'retrying' | 'uploading'
export type WatchReportTaskSource = 'init' | 'interval' | 'flush' | 'cleanup'

export interface WatchReportTask {
  eventId: string
  sessionId: string
  status: WatchReportTaskStatus
  playFlag: 0 | 2
  params: NewVideoProcessParams
  durationTime: number
  effectiveWatchSeconds: number
  createdAt: number
  updatedAt: number
  retryCount: number
  nextRetryAt: number
  lockedAt?: number
  lockedReason?: string
  lastError?: string
  source: WatchReportTaskSource
  dedupeKey: string
}

interface QueueState {
  version: 1
  tasks: WatchReportTask[]
}

export interface EnqueueResult {
  task: WatchReportTask
  created: boolean
}

export interface QueueDebugInfo {
  total: number
  pending: number
  retrying: number
  uploading: number
  due: number
  nextRetryAt: number | null
}

export interface WatchReportQueueOptions {
  storageKey?: string
  storage?: WatchReportStorage
  maxTasks?: number
  maxTaskAgeMs?: number
  uploadLockTimeoutMs?: number
  maxRetryCount?: number
}

export interface WatchReportStorage {
  getStorageSync: (key: string) => unknown
  setStorageSync: (key: string, value: string) => void
}

const DEFAULT_STORAGE_KEY = 'jt-live-watch-report-queue-v1'
const CORRUPT_STORAGE_SUFFIX = ':corrupt'
const DEFAULT_MAX_TASKS = 50
const DEFAULT_MAX_TASK_AGE_MS = 24 * 60 * 60 * 1000
const DEFAULT_UPLOAD_LOCK_TIMEOUT_MS = 60 * 1000
const DEFAULT_MAX_RETRY_COUNT = 5

export class WatchReportQueue {
  private readonly storageKey: string
  private readonly storage: WatchReportStorage
  private readonly maxTasks: number
  private readonly maxTaskAgeMs: number
  private readonly uploadLockTimeoutMs: number
  private readonly maxRetryCount: number

  constructor(options: WatchReportQueueOptions = {}) {
    this.storageKey = options.storageKey || DEFAULT_STORAGE_KEY
    this.storage = options.storage || uni
    this.maxTasks = options.maxTasks || DEFAULT_MAX_TASKS
    this.maxTaskAgeMs = options.maxTaskAgeMs || DEFAULT_MAX_TASK_AGE_MS
    this.uploadLockTimeoutMs = options.uploadLockTimeoutMs || DEFAULT_UPLOAD_LOCK_TIMEOUT_MS
    this.maxRetryCount = options.maxRetryCount || DEFAULT_MAX_RETRY_COUNT
  }

  enqueue(task: WatchReportTask): EnqueueResult {
    const tasks = this.getTasks()
    const existing = tasks.find((item) => item.dedupeKey === task.dedupeKey)
    if (existing) {
      return { task: existing, created: false }
    }

    const nextTasks = this.pruneTasks([...tasks, task])
    this.saveTasks(nextTasks)
    return { task, created: true }
  }

  lockTask(eventId: string, reason: string, now = Date.now()): WatchReportTask | null {
    const tasks = this.getTasks()
    const task = tasks.find((item) => item.eventId === eventId)
    if (!task) return null

    if (task.status === 'uploading' && !this.isUploadLockExpired(task, now)) {
      return null
    }

    task.status = 'uploading'
    task.lockedAt = now
    task.lockedReason = reason
    task.updatedAt = now
    this.saveTasks(tasks)
    return task
  }

  completeTask(eventId: string): void {
    const tasks = this.getTasks().filter((task) => task.eventId !== eventId)
    this.saveTasks(tasks)
  }

  completeTasks(eventIds: string[]): void {
    if (eventIds.length <= 0) return
    const idSet = new Set(eventIds)
    const tasks = this.getTasks().filter((task) => !idSet.has(task.eventId))
    this.saveTasks(tasks)
  }

  markFailed(eventId: string, error: unknown, now = Date.now()): WatchReportTask | null {
    const tasks = this.getTasks()
    const task = tasks.find((item) => item.eventId === eventId)
    if (!task) return null

    const retryCount = task.retryCount + 1
    if (retryCount >= this.maxRetryCount || now - task.createdAt > this.maxTaskAgeMs) {
      this.saveTasks(tasks.filter((item) => item.eventId !== eventId))
      console.warn('[WatchReportQueue] 任务重试超限或过期，已丢弃:', {
        eventId: task.eventId,
        dedupeKey: task.dedupeKey,
        retryCount,
        ageMs: now - task.createdAt,
        error: this.stringifyError(error),
      })
      return null
    }

    task.status = 'retrying'
    task.retryCount = retryCount
    task.nextRetryAt = now + this.getRetryDelayMs(retryCount)
    task.updatedAt = now
    task.lockedAt = undefined
    task.lockedReason = undefined
    task.lastError = this.stringifyError(error)
    this.saveTasks(tasks)
    return task
  }

  getDueTasks(
    limit: number,
    now = Date.now(),
    filterTask: (task: WatchReportTask) => boolean = () => true
  ): WatchReportTask[] {
    const tasks = this.recoverExpiredUploadingTasks(this.getTasks(), now)
    const dueTasks = tasks
      .filter((task) => task.status !== 'uploading' && task.nextRetryAt <= now && filterTask(task))
      .sort((a, b) => a.createdAt - b.createdAt || a.nextRetryAt - b.nextRetryAt)
      .slice(0, Math.max(0, limit))
    this.saveTasks(tasks)
    return dueTasks
  }

  hasRetryableTasks(
    now = Date.now(),
    filterTask: (task: WatchReportTask) => boolean = () => true
  ): boolean {
    return this.getTasks().some((task) => task.status !== 'uploading' && task.nextRetryAt <= now && filterTask(task))
  }

  getDebugInfo(
    now = Date.now(),
    filterTask: (task: WatchReportTask) => boolean = () => true
  ): QueueDebugInfo {
    const tasks = this.getTasks().filter(filterTask)
    const nextRetryAt = tasks
      .filter((task) => task.status !== 'uploading')
      .map((task) => task.nextRetryAt)
      .sort((a, b) => a - b)[0] ?? null

    return {
      total: tasks.length,
      pending: tasks.filter((task) => task.status === 'pending').length,
      retrying: tasks.filter((task) => task.status === 'retrying').length,
      uploading: tasks.filter((task) => task.status === 'uploading').length,
      due: tasks.filter((task) => task.status !== 'uploading' && task.nextRetryAt <= now).length,
      nextRetryAt,
    }
  }

  resetUploadLocks(now = Date.now()): void {
    this.saveTasks(this.recoverExpiredUploadingTasks(this.getTasks(), now))
  }

  private getTasks(): WatchReportTask[] {
    let raw: unknown = null
    try {
      raw = this.storage.getStorageSync(this.storageKey)
      if (!raw) return []
      const state = JSON.parse(String(raw)) as QueueState
      if (!state || !Array.isArray(state.tasks)) return []
      return this.pruneTasks(state.tasks)
    } catch (error) {
      console.warn('[WatchReportQueue] 读取队列失败，已重置:', error)
      this.backupCorruptState(raw)
      this.saveTasks([])
      return []
    }
  }

  private saveTasks(tasks: WatchReportTask[]): void {
    const state: QueueState = {
      version: 1,
      tasks: this.pruneTasks(tasks),
    }
    this.storage.setStorageSync(this.storageKey, JSON.stringify(state))
  }

  private pruneTasks(tasks: WatchReportTask[], now = Date.now()): WatchReportTask[] {
    const aliveTasks = tasks.filter((task) => {
      const ageMs = now - Number(task.createdAt || 0)
      if (ageMs > this.maxTaskAgeMs) {
        console.warn('[WatchReportQueue] 任务已过期，已丢弃:', {
          eventId: task.eventId,
          dedupeKey: task.dedupeKey,
          source: task.source,
          retryCount: task.retryCount,
          ageMs,
        })
        return false
      }
      return true
    })

    if (aliveTasks.length > this.maxTasks) {
      const droppedTasks = aliveTasks.slice(0, aliveTasks.length - this.maxTasks)
      for (const task of droppedTasks) {
        console.warn('[WatchReportQueue] 队列容量超限，已丢弃旧任务:', {
          eventId: task.eventId,
          dedupeKey: task.dedupeKey,
          source: task.source,
          retryCount: task.retryCount,
          maxTasks: this.maxTasks,
        })
      }
    }

    return aliveTasks.slice(-this.maxTasks)
  }

  private recoverExpiredUploadingTasks(tasks: WatchReportTask[], now: number): WatchReportTask[] {
    for (const task of tasks) {
      if (task.status !== 'uploading' || !this.isUploadLockExpired(task, now)) continue
      task.status = 'retrying'
      task.lockedAt = undefined
      task.lockedReason = undefined
      task.updatedAt = now
      task.nextRetryAt = Math.min(task.nextRetryAt || now, now)
    }
    return tasks
  }

  private isUploadLockExpired(task: WatchReportTask, now: number): boolean {
    return !task.lockedAt || now - task.lockedAt > this.uploadLockTimeoutMs
  }

  private getRetryDelayMs(retryCount: number): number {
    const baseDelay = 2000 * Math.pow(2, Math.max(0, retryCount - 1))
    const jitter = Math.floor(Math.random() * 1000)
    return Math.min(baseDelay, 32000) + jitter
  }

  private stringifyError(error: unknown): string {
    if (error instanceof Error) return error.message
    if (typeof error === 'string') return error
    try {
      return JSON.stringify(error)
    } catch {
      return String(error)
    }
  }

  private backupCorruptState(raw: unknown): void {
    if (!raw) return
    try {
      this.storage.setStorageSync(
        `${this.storageKey}${CORRUPT_STORAGE_SUFFIX}`,
        JSON.stringify({
          savedAt: Date.now(),
          raw: String(raw),
        })
      )
    } catch (error) {
      console.warn('[WatchReportQueue] 备份损坏队列失败:', error)
    }
  }
}
