/**
 * @module modules/watch/WatchReporter
 * @description 观看进度上报器
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 *
 * @description
 * 统一管理观看进度上报逻辑：
 *
 * ## 核心职责
 * 1. 组包上报参数
 * 2. 区间上报：使用有效观看秒差（不含暂离）
 * 3. 幂等最终上报：finalReported 标记防止重复
 * 4. 上报前二次校验门禁
 *
 * ## 设计原则
 * - 不维护时钟，只读取 Engine 的有效观看秒数
 * - 单一上报入口，避免多入口竞态
 * - 上报前校验状态，防止错误上报
 * - 幂等最终上报，防止重复
 *
 * @example
 * ```typescript
 * const reporter = new WatchReporter(engine, { debug: true })
 *
 * // 区间上报
 * await reporter.reportInterval(courseDetail, roomConfig)
 *
 * // 最终上报
 * await reporter.finalReport(courseDetail, roomConfig)
 * ```
 */

import type { JTLiveCourseDetail, JTLiveRoomConfig } from '../../types/room';
import type { WatchReporterConfig } from './types';
import { VideoProcessPlayFlagEnum, postVideoProcess, type NewVideoProcessParams } from '@/services/api/S/stream';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration';
import { getRandomValByRange } from '@/utils/S/commonUtils';
import { WatchSessionState, type WatchReportSegment, type WatchReportFailureReason, type WatchReportStage } from './types';
import { WatchSessionEngine } from './WatchSessionEngine';
import { WatchReportQueue, type WatchReportTask, type WatchReportTaskSource } from './WatchReportQueue';
import {
  enqueuePendingWatchReport,
  isWatchReportRetryQueueEnabled,
  removePendingWatchReport,
} from '@/services/api/S/watchReportRetryQueue';
import { postVideoProcessReport } from '../player/liveMonitor';
import { reportWatchReport, reportWatchReportQueue } from '@/subPackages/JTLive/modules/player/liveMonitor';

export interface WatchIntervalReportResult {
  status: 'uploaded' | 'queued' | 'skipped' | 'failed'
  reason?: string
  details?: Record<string, unknown>
}

// ============================================
// WatchReporter 类
// ============================================

/**
 * 观看进度上报器
 *
 * @description
 * 统一管理上报逻辑，不维护时钟，只读取 Engine 的有效观看秒数。
 */
export class WatchReporter {
  // ============================================
  // 公开属性
  // ============================================

  /** 配置（允许外部修改上报间隔） */
  public config: WatchReporterConfig;

  // ============================================
  // 私有属性
  // ============================================

  private engine: WatchSessionEngine;
  private userStore: ReturnType<typeof useUserStoreWithoutSetup>;
  private timeCalibration: ReturnType<typeof useLocalTimeCalibration>;
  private queue: WatchReportQueue;

  /** 上报锁（防止并发上报） */
  private isReporting: boolean = false;
  private isDraining: boolean = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryWorkerEnabled: boolean = false;

  /** 上次区间上报完成时间戳（ms），用于冷却保护防连发 */
  private lastIntervalReportAt: number = 0;

  private static readonly RETRY_WORKER_LIMIT = 3;
  private static readonly RETRY_WORKER_IDLE_DELAY_MS = 5000;
  private static readonly RETRY_WORKER_MAX_DELAY_MS = 60000;

  // ============================================
  // 构造函数
  // ============================================

  constructor(engine: WatchSessionEngine, config?: WatchReporterConfig) {
    this.engine = engine;
    this.config = config || {
      reportIntervalSeconds: 30,
      reportIntervalMin: 0,
      reportIntervalMax: 0,
      maxDurationSeconds: 400,
      debug: false,
    };
    this.userStore = useUserStoreWithoutSetup();
    this.timeCalibration = useLocalTimeCalibration();
    this.queue = new WatchReportQueue();
  }

  private emitReportMonitor(payload: {
    reportType: 'init' | 'interval' | 'flush'
    result: 'success' | 'fail' | 'skipped' | 'queued'
    courseTplId?: string
    startSeconds?: number
    endSeconds?: number
    durationTime?: number
    stage?: WatchReportStage
    reportStatus?: 'uploaded' | 'queued' | 'skipped' | 'failed'
    queueType?: 'normal' | 'anchor_pending'
    failureCategory?: WatchReportFailureReason
    failureReason?: string
    failReason?: string
    details?: Record<string, unknown>
    isRetry?: boolean
    watchState?: string
    playState?: string
  }): void {
    reportWatchReport({
      reportType: payload.reportType,
      courseTplId: payload.courseTplId || '',
      startSeconds: payload.startSeconds ?? 0,
      endSeconds: payload.endSeconds ?? 0,
      durationTime: payload.durationTime ?? 0,
      isRetry: payload.isRetry ?? false,
      result: payload.result === 'success' ? 'success' : 'fail',
      failReason: payload.failReason || payload.failureCategory || '',
      reportStatus: payload.reportStatus,
      queueType: payload.queueType,
      stage: payload.stage,
      failureReason: payload.failureReason,
      failureCategory: payload.failureCategory,
      watchState: payload.watchState,
      playState: payload.playState,
      reportDetails: payload.details,
    })
  }

  private emitQueueMonitor(payload: {
    action: 'enqueue' | 'remove' | 'drain_start' | 'drain_success' | 'drain_fail' | 'retry_scheduled' | 'drop' | 'recover' | 'read_fail' | 'lock' | 'lock_fail'
    task?: WatchReportTask
    queueSize?: number
    reason?: string
    failureReason?: string
    failureCategory?: WatchReportFailureReason
    stage?: WatchReportStage
    retryCount?: number
    nextRetryAt?: number
    ageMs?: number
    currentUserId?: string
    taskUserId?: string
  }): void {
    reportWatchReportQueue({
      queueType: payload.task?.source === 'cleanup' ? 'anchor_pending' : 'normal',
      action: payload.action,
      taskId: payload.task?.eventId,
      courseId: payload.task?.params.courseId,
      playFlag: payload.task?.params.playFlag,
      durationTime: Number(payload.task?.durationTime || 0),
      queueSize: payload.queueSize,
      result: payload.action === 'enqueue' || payload.action === 'recover' || payload.action === 'retry_scheduled' || payload.action === 'lock'
        ? 'success'
        : payload.action === 'drop' || payload.action === 'drain_fail' || payload.action === 'read_fail' || payload.action === 'lock_fail'
          ? 'fail'
          : undefined,
      failReason: payload.failureReason,
      failureReason: payload.failureReason,
      failureCategory: payload.failureCategory,
      stage: payload.stage,
      retryCount: payload.retryCount ?? payload.task?.retryCount,
      nextRetryAt: payload.nextRetryAt ?? payload.task?.nextRetryAt,
      ageMs: payload.ageMs,
      currentUserId: payload.currentUserId,
      taskUserId: payload.taskUserId,
      taskSource: payload.task?.source,
      lockedReason: payload.task?.lockedReason,
    })
  }

  private classifyUploadFailure(error: unknown): WatchReportFailureReason {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error || '').toLowerCase()
    if (message.includes('parameter') || message.includes('validation') || message.includes('invalid')) {
      return 'params_invalid'
    }
    if (message.includes('network') || message.includes('offline') || message.includes('timeout')) {
      return 'network_unavailable'
    }
    return 'server_failed'
  }

  // ============================================
  // 区间上报
  // ============================================

  /**
   * 初始播放上报
   *
   * @description
   * 用户开始播放时调用，上报 init 事件。
   *
   * 幂等机制：
   * - initReported = true 后跳过重复上报
   *
   * @param courseDetail 课程详情
   * @param roomConfig 房间配置
   */
  async reportInit(
    courseDetail: JTLiveCourseDetail,
    roomConfig: JTLiveRoomConfig
  ): Promise<void> {
    // 1. 幂等检查
    if (this.engine.isInitReported()) {
      if (this.config.debug) {
        console.warn("[WatchReporter] 已上报 init，跳过重复上报");
      }
      return;
    }

    // 2. 检查上报锁
    if (this.isReporting) {
      if (this.config.debug) {
        console.warn("[WatchReporter] 上报进行中，等待完成");
      }
      await this.waitForReportComplete();
    }

    void this.drainDueTasks({ limit: 3, reason: "before-init" });

    // 3. 组包上报参数
    const effectiveWatchSeconds = this.engine.getEffectiveWatchSeconds();

    const params = this.buildReportParams(
      courseDetail,
      roomConfig,
      0, // init 上报 durationTime = 0
      effectiveWatchSeconds,
      VideoProcessPlayFlagEnum.init
    );

    // 3.5 参数校验
    const validationFailure = this.getReportParamValidationFailure(params)
    if (validationFailure) {
      this.emitReportMonitor({
        reportType: 'init',
        courseTplId: String(courseDetail.courseTplId || ''),
        startSeconds: 0,
        endSeconds: effectiveWatchSeconds,
        durationTime: 0,
        result: 'fail',
        reportStatus: 'skipped',
        stage: 'validation',
        failureCategory: 'params_invalid',
        failureReason: `field:${validationFailure.field};label:${validationFailure.label}`,
        details: validationFailure,
      })
      return
    }

    const task = this.buildReportTask(params, effectiveWatchSeconds, "init");

    // 4. 入队后执行上报
    this.isReporting = true;

    try {
      const { task: queuedTask } = this.queue.enqueue(task);
      const uploaded = await this.uploadTask(queuedTask, "init-current");
      if (!uploaded) return;

      // 上报成功，标记 init 已完成
      this.engine.markInitReported();
    } catch (err) {
      console.error("[WatchReporter] init 上报失败:", err);
      throw err;
    } finally {
      this.isReporting = false;
    }
  }

  /**
   * 区间上报
   *
   * @description
   * 上报当前观看进度区间（有效观看秒差）。
   *
   * 上报前校验：
   * - FINALIZED 状态只允许最终上报
   * - PAUSED 状态禁止区间上报
   * - 状态未确认禁止上报
   *
   * @param courseDetail 课程详情
   * @param roomConfig 房间配置
   */
  async reportInterval(
    courseDetail: JTLiveCourseDetail,
    roomConfig: JTLiveRoomConfig
  ): Promise<WatchIntervalReportResult> {
    // 1. 上报前校验
    const gateBlockReason = this.getIntervalGateBlockReason();
    if (gateBlockReason) {
      console.info("[WatchReporter] 跳过区间上报: 状态门禁未通过", {
        reason: gateBlockReason,
        state: this.engine.state,
        statusConfirmed: this.engine.isStatusConfirmed(),
        finalReported: this.engine.isFinalReported(),
        intervalSeconds: this.engine.getIntervalSeconds(),
      });
      return {
        status: "skipped",
        reason: gateBlockReason,
        details: this.getIntervalDebugDetails(),
      };
    }

    // 2. 检查上报锁
    if (this.isReporting) {
      console.info("[WatchReporter] 跳过区间上报: 当前已有上报进行中");
      return {
        status: "skipped",
        reason: "reporting_locked",
        details: this.getIntervalDebugDetails(),
      };
    }
    // 2.5 冷却保护：两次区间上报之间至少间隔 reportIntervalMin 秒，
    // 防止 accumulated 远超 lastReported 时（如 syncFromExternal 跳跃）
    // 在每个 tick（1s）连续触发上报。
    const cooldownMs = (this.config.reportIntervalMin || 30) * 1000;
    if (Date.now() - this.lastIntervalReportAt < cooldownMs) {
      if (this.config.debug) {
        console.info("[WatchReporter] 区间上报冷却中，跳过", {
          elapsedMs: Date.now() - this.lastIntervalReportAt,
          cooldownMs,
        });
      }
      return {
        status: "skipped",
        reason: "cooldown",
        details: {
          ...this.getIntervalDebugDetails(),
          elapsedMs: Date.now() - this.lastIntervalReportAt,
          cooldownMs,
        },
      };
    }

    this.engine.closeCurrentSegmentForReport();

    // 3. 计算区间秒数
    const intervalSeconds = this.engine.getIntervalSeconds();
    if (intervalSeconds <= 0) {
      return {
        status: "skipped",
        reason: "interval_not_positive",
        details: this.getIntervalDebugDetails(),
      };
    }

    // 4. 检查是否达到上报间隔（使用截断后的值判断）
    const clampedDuration = this.clampDuration(intervalSeconds);
    if (clampedDuration < this.config.reportIntervalSeconds) {
      return {
        status: "skipped",
        reason: "duration_not_enough_after_clamp",
        details: {
          ...this.getIntervalDebugDetails(),
          intervalSeconds,
          clampedDuration,
          targetInterval: this.config.reportIntervalSeconds,
        },
      };
    }

    // 5. 组包上报任务（只使用真实连续观看片段，不合并历史失败时长）
    const segmentResult = this.buildSegmentReportTaskResult(
      courseDetail,
      roomConfig,
      clampedDuration,
      "interval"
    );
    const tasks = segmentResult.tasks;
    if (tasks.length <= 0) {
      const noSegmentReason = segmentResult.reason || 'no_report_segments'
      console.warn('[WatchReporter] 区间上报跳过：没有可上报的真实观看片段', {
        reason: noSegmentReason,
        details: segmentResult.details,
        intervalSeconds,
        clampedDuration,
        state: this.engine.state,
      });
      this.emitReportMonitor({
        reportType: 'interval',
        courseTplId: String(courseDetail.courseTplId || ''),
        startSeconds: this.engine.data.lastReportedEffectiveSeconds,
        endSeconds: this.engine.data.lastReportedEffectiveSeconds + clampedDuration,
        durationTime: clampedDuration,
        result: 'skipped',
        reportStatus: 'skipped',
        stage: 'validation',
        failureCategory: 'no_report_segments',
        failureReason: noSegmentReason,
        failReason: noSegmentReason,
        watchState: this.engine.state,
        details: {
          ...this.getIntervalDebugDetails(),
          ...segmentResult.details,
          intervalSeconds,
          clampedDuration,
        },
      })
      return {
        status: 'skipped',
        reason: noSegmentReason,
        details: {
          ...this.getIntervalDebugDetails(),
          ...segmentResult.details,
          intervalSeconds,
          clampedDuration,
        },
      };
    }

    // 6. 入队后推进基线并执行单任务上报
    this.isReporting = true;
    const enqueuedEventIds: string[] = [];
    const totalDuration = tasks.reduce(
      (sum, task) => sum + task.durationTime,
      0
    );

    try {
      const queuedTasks = tasks.map((task) => {
        const { task: queuedTask } = this.queue.enqueue(task);
        enqueuedEventIds.push(queuedTask.eventId);
        return queuedTask;
      });

      // 任务已本地持久化，推进本次新增区间基线；失败任务由队列独立重试。
      this.engine.advanceLastReportedSeconds(totalDuration);
      for (const queuedTask of queuedTasks) {
        const uploaded = await this.uploadTask(queuedTask, "interval-current");
        if (!uploaded) {
          console.info(
            "[WatchReporter] 区间上报任务未立即上传，等待后续 drain:",
            {
              eventId: queuedTask.eventId,
            }
          );
          return {
            status: "queued",
            reason: "upload_deferred",
            details: {
              ...this.getIntervalDebugDetails(),
              eventIds: enqueuedEventIds,
              totalDuration,
              taskCount: queuedTasks.length,
            },
          };
        }
      }

      // 上报成功，生成下次上报间隔
      this.config.reportIntervalSeconds = this.generateNextInterval();
      console.info("[WatchReporter] 区间上报成功:", {
        eventIds: enqueuedEventIds,
        durationTime: totalDuration,
        taskCount: queuedTasks.length,
        nextIntervalSeconds: this.config.reportIntervalSeconds,
        state: this.engine.state,
      });
      this.emitReportMonitor({
        reportType: 'interval',
        courseTplId: String(courseDetail.courseTplId || ''),
        startSeconds: this.engine.data.lastReportedEffectiveSeconds - totalDuration,
        endSeconds: this.engine.data.lastReportedEffectiveSeconds,
        durationTime: totalDuration,
        result: 'success',
        reportStatus: 'uploaded',
        stage: 'upload',
        watchState: this.engine.state,
        details: {
          eventIds: enqueuedEventIds,
          totalDuration,
          taskCount: queuedTasks.length,
        },
      })
      return {
        status: "uploaded",
        details: {
          ...this.getIntervalDebugDetails(),
          eventIds: enqueuedEventIds,
          totalDuration,
          taskCount: queuedTasks.length,
        },
      };
    } catch (err) {
      console.error("[WatchReporter] 区间上报失败:", err);

      // 失败任务已经保留在持久化队列，等待独立重试；下一次正常上报不再合并本次时长。
      this.config.reportIntervalSeconds = this.generateNextInterval();
      const failureCategory = this.classifyUploadFailure(err)
      this.emitReportMonitor({
        reportType: 'interval',
        courseTplId: String(courseDetail.courseTplId || ''),
        startSeconds: this.engine.data.lastReportedEffectiveSeconds,
        endSeconds: this.engine.data.lastReportedEffectiveSeconds + clampedDuration,
        durationTime: clampedDuration,
        result: 'fail',
        reportStatus: 'failed',
        stage: 'upload',
        failureCategory,
        failureReason: err instanceof Error ? err.message : String(err),
        watchState: this.engine.state,
        details: {
          current: clampedDuration,
          taskPersisted: enqueuedEventIds.length > 0,
          eventIds: enqueuedEventIds,
          queue: this.getQueueDebugInfo(),
          nextIntervalSeconds: this.config.reportIntervalSeconds,
        },
      })

      console.warn("[WatchReporter] 区间上报失败:", {
        current: clampedDuration,
        taskPersisted: enqueuedEventIds.length > 0,
        eventIds: enqueuedEventIds,
        queue: this.getQueueDebugInfo(),
        nextIntervalSeconds: this.config.reportIntervalSeconds,
      });
      return {
        status: "failed",
        reason: err instanceof Error ? err.message : String(err),
        details: {
          ...this.getIntervalDebugDetails(),
          current: clampedDuration,
          taskPersisted: enqueuedEventIds.length > 0,
          eventIds: enqueuedEventIds,
          queue: this.getQueueDebugInfo(),
          nextIntervalSeconds: this.config.reportIntervalSeconds,
        },
      };
    } finally {
      this.isReporting = false;
      this.lastIntervalReportAt = Date.now();
    }
  }

  private getIntervalGateBlockReason(): string {
    // FINALIZED 状态只允许最终上报
    if (this.engine.state === WatchSessionState.FINALIZED) {
      return "state_finalized";
    }

    // PAUSED 状态禁止区间上报
    if (this.engine.state === WatchSessionState.PAUSED) {
      return "state_paused";
    }

    // 状态未确认禁止上报
    if (!this.engine.isStatusConfirmed()) {
      return "status_unconfirmed";
    }

    return "";
  }

  private getIntervalDebugDetails(): Record<string, unknown> {
    return {
      state: this.engine.state,
      statusConfirmed: this.engine.isStatusConfirmed(),
      finalReported: this.engine.isFinalReported(),
      effectiveWatchSeconds: this.engine.getEffectiveWatchSeconds(),
      lastReportedEffectiveSeconds:
        this.engine.data.lastReportedEffectiveSeconds,
      intervalSeconds: this.engine.getIntervalSeconds(),
      targetInterval: this.config.reportIntervalSeconds,
      lastIntervalReportAt: this.lastIntervalReportAt,
    };
  }

  // ============================================
  // 最终上报
  // ============================================

  /**
   * 幂等最终处理
   *
   * @description
   * 课程结束或离房时调用，只标记会话已结束，不再发起观看时长接口请求。
   *
   * 观看时长接口的 durationTime 语义是区间增量，终态前的
   * forceReportProgress() 已负责补齐最后一段增量。这里如果再用累计有效观看秒数上报，
   * 会让后端把已上报区间重复累加一次。
   *
   * 幂等机制：
   * - finalReported = true 后跳过重复处理
   *
   * @param _courseDetail 课程详情（保留签名，兼容调用方）
   * @param _roomConfig 房间配置（保留签名，兼容调用方）
   */
  async finalReport(
    _courseDetail: JTLiveCourseDetail,
    _roomConfig: JTLiveRoomConfig
  ): Promise<void> {
    // 1. 幂等检查
    if (this.engine.isFinalReported()) {
      if (this.config.debug) {
        console.warn("[WatchReporter] 已最终上报，跳过重复上报");
      }
      return;
    }

    // 2. 等待当前区间/强制上报结束，避免在最后一段增量请求未完成前就进入终态。
    if (this.isReporting) {
      if (this.config.debug) {
        console.warn("[WatchReporter] 上报进行中，等待完成");
      }
      await this.waitForReportComplete();
    }

    // 3. 不再执行最终时长接口上报，避免 durationTime 使用累计值造成重复统计。
    this.engine.markFinalReported();

    if (this.config.debug) {
      console.info("[WatchReporter] 最终处理完成：已跳过累计时长上报");
    }
  }

  private static readonly WAIT_REPORT_TIMEOUT_MS = 30_000;

  /**
   * 等待当前上报完成（含超时保护）
   */
  private async waitForReportComplete(): Promise<void> {
    const deadline = Date.now() + WatchReporter.WAIT_REPORT_TIMEOUT_MS;
    while (this.isReporting) {
      if (Date.now() >= deadline) {
        console.warn("[WatchReporter] 等待上报完成超时，强制重置 isReporting");
        this.isReporting = false;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  async drainDueTasks(
    options: { limit?: number; reason?: string } = {}
  ): Promise<void> {
    if (this.isDraining) return;

    this.isDraining = true;
    const limit = Math.max(1, options.limit || 3);
    const reason = options.reason || "manual";

    try {
      const isOnline = await this.isNetworkAvailable();
      if (!isOnline) return;

      this.queue.resetUploadLocks();
      let dueTasks = this.queue.getDueTasks(limit, Date.now(), (task) =>
        this.canUploadTaskForCurrentUser(task)
      );
      dueTasks = this.pruneStaleDrainTasks(dueTasks, reason);
      for (const task of dueTasks) {
        try {
          await this.uploadTask(task, `drain:${reason}`);
        } catch (error) {
          console.warn("[WatchReporter] 历史任务重试失败:", {
            eventId: task.eventId,
            dedupeKey: task.dedupeKey,
            reason,
            error,
          });
        }
      }
    } finally {
      this.isDraining = false;
      this.scheduleRetryWorker();
    }
  }

  private pruneStaleDrainTasks(
    tasks: WatchReportTask[],
    reason: string
  ): WatchReportTask[] {
    const baseline = this.engine.data.lastReportedEffectiveSeconds;
    if (baseline <= 0) return tasks;

    const currentSessionId = this.engine.data.sessionId;
    const now = Date.now();
    const freshTaskGraceMs = WatchReporter.RETRY_WORKER_IDLE_DELAY_MS;
    const alive: WatchReportTask[] = [];
    const stale: WatchReportTask[] = [];

    for (const task of tasks) {
      const isCurrentSessionTask = task.sessionId === currentSessionId;
      const isFreshTask = now - task.createdAt < freshTaskGraceMs;
      if (
        isCurrentSessionTask ||
        isFreshTask ||
        task.effectiveWatchSeconds > baseline
      ) {
        alive.push(task);
      } else {
        stale.push(task);
      }
    }

    for (const task of stale) {
      console.info("[WatchReporter] 跳过过期的历史上报任务:", {
        eventId: task.eventId,
        dedupeKey: task.dedupeKey,
        source: task.source,
        taskEffectiveWatchSeconds: task.effectiveWatchSeconds,
        currentBaseline: baseline,
        reason,
      });
    }
    if (stale.length > 0) {
      this.queue.completeTasks(stale.map((task) => task.eventId));
    }

    return alive;
  }

  startRetryWorker(reason = "manual"): void {
    this.retryWorkerEnabled = true;
    if (this.config.debug) {
      console.info("[WatchReporter] 启动观看上报重试 worker:", { reason });
    }
    this.scheduleRetryWorker(true);
  }

  stopRetryWorker(reason = "manual"): void {
    this.retryWorkerEnabled = false;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    if (this.config.debug) {
      console.info("[WatchReporter] 停止观看上报重试 worker:", { reason });
    }
  }

  private scheduleRetryWorker(runDueSoon = false): void {
    if (!this.retryWorkerEnabled) return;

    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    const now = Date.now();
    const debugInfo = this.queue.getDebugInfo(now, (task) =>
      this.canUploadTaskForCurrentUser(task)
    );
    if (debugInfo.total <= 0 || debugInfo.nextRetryAt === null) return;

    const rawDelay = runDueSoon
      ? Math.max(0, debugInfo.nextRetryAt - now)
      : Math.max(
          WatchReporter.RETRY_WORKER_IDLE_DELAY_MS,
          debugInfo.nextRetryAt - now
        );
    const delay = Math.min(rawDelay, WatchReporter.RETRY_WORKER_MAX_DELAY_MS);

    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.drainDueTasks({
        limit: WatchReporter.RETRY_WORKER_LIMIT,
        reason: "retry-worker",
      });
    }, delay);
  }

  private async uploadTask(task: WatchReportTask, reason: string): Promise<boolean> {
    const currentUserId = this.getCurrentUserId();
    const taskUserId = String(task.params.createBy || '');
    if (!this.canUploadTaskForCurrentUser(task)) {
      console.warn("[WatchReporter] 跳过非当前用户的观看上报任务:", {
        eventId: task.eventId,
        source: task.source,
        taskCreateBy: taskUserId,
        currentUserId,
        reason,
      });
      this.emitQueueMonitor({
        action: 'drain_fail',
        task,
        reason,
        stage: 'upload',
        failureCategory: 'current_user_mismatch',
        failureReason: 'current_user_mismatch',
        queueSize: this.getQueueDebugInfo().total,
        currentUserId,
        taskUserId,
      })
      return false;
    }

    const isOnline = await this.isNetworkAvailable();
    if (!isOnline) {
      console.info("[WatchReporter] 网络不可用，任务已保留队列，等待重试:", {
        eventId: task.eventId,
        reason,
        queue: this.getQueueDebugInfo(),
      });
      this.emitQueueMonitor({
        action: 'drain_fail',
        task,
        reason,
        stage: 'upload',
        failureCategory: 'network_unavailable',
        failureReason: 'network_unavailable',
        queueSize: this.getQueueDebugInfo().total,
        currentUserId,
        taskUserId,
      })
      this.scheduleRetryWorker(true);
      return false;
    }

    const lockedTask = this.queue.lockTask(task.eventId, reason);
    if (!lockedTask) {
      if (this.config.debug) {
        console.info("[WatchReporter] 任务正在上传，跳过重复上传:", {
          eventId: task.eventId,
          reason,
        });
      }
      return false;
    }

    try {
      const uploadParams = this.buildUploadParams(lockedTask);
      await this.postVideoProcessAndReport(uploadParams);
      this.queue.completeTask(lockedTask.eventId);
      if (
        lockedTask.source === "init" &&
        lockedTask.sessionId === this.engine.data.sessionId &&
        !this.engine.isInitReported()
      ) {
        this.engine.markInitReported();
      }
      return true;
    } catch (error) {
      this.queue.markFailed(lockedTask.eventId, error, Date.now(), {
        stage: 'upload',
        reason,
      });
      this.scheduleRetryWorker(true);
      throw error;
    }
  }

  private canUploadTaskForCurrentUser(task: WatchReportTask): boolean {
    const currentUserId = this.getCurrentUserId();
    return (
      currentUserId !== "" &&
      String(task.params.createBy || "") === currentUserId
    );
  }

  private getCurrentUserId(): string {
    return String(this.userStore.userInfo?.id || "");
  }

  private buildUploadParams(task: WatchReportTask): NewVideoProcessParams {
    return this.withValidationKey(task.params, task.eventId);
  }

  /**
   * 上报锚点并且上报腾讯日记
   * @param uploadParams 
   */
  private async postVideoProcessAndReport(uploadParams: NewVideoProcessParams) {
    try {
      await postVideoProcess(uploadParams);

      postVideoProcessReport({
        data: uploadParams,
        result: "success",
        failReason: "",
      });
    } catch (error) {
      postVideoProcessReport({
        data: uploadParams,
        result: "failed",
        failReason: error,
      });
    }
  }

  // ============================================
  // 强制上报（奖励领取前使用）
  // ============================================

  /**
   * 强制上报当前观看进度
   *
   * @description
   * 用于奖励领取前确保服务端有最新观看时长数据。
   * 跳过 reportInterval 的状态检查、间隔检查、阈值检查，
   * 普通 flush 会先落本地队列，再执行单任务上传。
   *
   * 与 reportInterval 的区别：
   * - 不检查 engine state（TRACKING/PAUSED 均可）
   * - 不检查 statusConfirmed
   * - 不检查 intervalSeconds 阈值
   * - 不更新 reportIntervalSeconds（不影响周期上报节奏）
   * - 普通 flush 失败后独立重试，不合并到下一次 interval
   *
   * @param courseDetail 课程详情
   * @param roomConfig 房间配置
   */
  async forceReportProgress(
    courseDetail: JTLiveCourseDetail,
    roomConfig: JTLiveRoomConfig,
    extraSeconds = 0
  ): Promise<boolean> {
    // 1. 已最终上报则跳过（会话已结束，无需再报）
    if (this.engine.isFinalReported()) {
      return false;
    }

    // 2. 检查上报锁（防止并发）
    if (this.isReporting) {
      await this.waitForReportComplete();
    }
    void this.drainDueTasks({ limit: 3, reason: "before-force-flush" });

    // 3. 计算上报时长
    // extraSeconds 用于完播奖励锚点补偿。后端完播奖励依赖这笔
    // videoProcess 上报把 lastPositionSeconds 和 durationTime 一起前推。
    const anchorSeconds = Math.max(0, Math.floor(extraSeconds));
    const isAnchorFlush = anchorSeconds > 0;
    if (!isAnchorFlush) {
      this.engine.closeCurrentSegmentForReport();
    }

    const rawEffectiveSeconds = this.engine.getEffectiveWatchSeconds();
    const effectiveWatchSeconds = rawEffectiveSeconds + anchorSeconds;
    const lastReported = this.engine.data.lastReportedEffectiveSeconds;
    const rawIntervalSeconds = Math.max(0, rawEffectiveSeconds - lastReported);
    const durationTime = isAnchorFlush ? anchorSeconds : rawIntervalSeconds;

    // 无新增进度则跳过（服务端已有最新数据）。
    if (durationTime <= 0) {
      console.info("[WatchReporter] 强制上报跳过：无新增进度", {
        rawEffectiveSeconds,
        effectiveWatchSeconds,
        lastReported,
        durationTime,
        extraSeconds,
      });
      return false;
    }

    // 4. 截断并组包
    const clampedDuration = isAnchorFlush
      ? durationTime
      : this.clampDuration(durationTime);

    const anchorParams = isAnchorFlush
      ? this.buildReportParams(
          courseDetail,
          roomConfig,
          clampedDuration,
          effectiveWatchSeconds,
          VideoProcessPlayFlagEnum.ongoing
        )
      : null;

    const tasks = isAnchorFlush
      ? []
      : this.buildSegmentReportTasks(
          courseDetail,
          roomConfig,
          clampedDuration,
          "flush"
        );

    if (isAnchorFlush) {
      const anchorValidationFailure = anchorParams ? this.getReportParamValidationFailure(anchorParams) : { field: 'anchorParams', label: '锚点上报参数', value: null }
      if (!anchorParams || anchorValidationFailure) {
        this.emitReportMonitor({
          reportType: 'flush',
          courseTplId: String(courseDetail.courseTplId || ''),
          startSeconds: lastReported,
          endSeconds: effectiveWatchSeconds,
          durationTime: clampedDuration,
          result: 'fail',
          reportStatus: 'skipped',
          stage: 'validation',
          queueType: 'anchor_pending',
          failureCategory: 'params_invalid',
          failureReason: !anchorParams
            ? 'anchor_params_missing'
            : `field:${anchorValidationFailure.field};label:${anchorValidationFailure.label}`,
          watchState: this.engine.state,
          details: {
            anchorValidationFailure,
            anchorSeconds,
            effectiveWatchSeconds,
            rawEffectiveSeconds,
          },
        })
        return false
      }
    } else if (tasks.length <= 0) {
      console.warn("[WatchReporter] 强制上报跳过：没有可上报的真实观看片段", {
        rawEffectiveSeconds,
        lastReported,
        clampedDuration,
      });
      return false;
    }

    // 5. 执行上报
    this.isReporting = true;
    const enqueuedEventIds: string[] = [];
    const totalDuration = isAnchorFlush
      ? clampedDuration
      : tasks.reduce((sum, task) => sum + task.durationTime, 0);

    try {
      if (isAnchorFlush) {
        const anchorEventId = this.createEventId();
        const anchorUploadParams = this.withValidationKey(
          anchorParams!,
          anchorEventId
        );
        const pendingReportId = isWatchReportRetryQueueEnabled()
          ? enqueuePendingWatchReport(anchorUploadParams)
          : "";
        await this.postVideoProcessAndReport(anchorUploadParams);
        if (pendingReportId) {
          removePendingWatchReport(pendingReportId);
        }
      } else {
        const queuedTasks = tasks.map((task) => {
          const { task: queuedTask } = this.queue.enqueue(task);
          enqueuedEventIds.push(queuedTask.eventId);
          return queuedTask;
        });

        // 任务已本地持久化，推进本次新增区间基线；失败任务由队列独立重试。
        this.engine.advanceLastReportedSeconds(totalDuration);
        for (const queuedTask of queuedTasks) {
          const uploaded = await this.uploadTask(queuedTask, "flush-current");
          if (!uploaded) return false;
        }
      }

      console.info("[WatchReporter] 强制进度上报成功:", {
        durationTime: totalDuration,
        effectiveWatchSeconds,
        rawEffectiveSeconds,
        extraSeconds,
        state: this.engine.state,
      });
      return true;
    } catch (err) {
      console.error("[WatchReporter] 强制上报失败:", err);

      if (isAnchorFlush) {
        console.warn(
          "[WatchReporter] 完播锚点上报失败，不影响正常埋点基线与持久化上报队列:",
          {
            current: clampedDuration,
            effectiveWatchSeconds,
            rawEffectiveSeconds,
            extraSeconds,
          }
        );
        throw err;
      }

      console.warn("[WatchReporter] 强制上报失败:", {
        current: clampedDuration,
        taskPersisted: enqueuedEventIds.length > 0,
        eventIds: enqueuedEventIds,
        queue: this.getQueueDebugInfo(),
      });

      throw err;
    } finally {
      this.isReporting = false;
    }
  }

  // ============================================
  // 时长截断
  // ============================================

  /**
   * 截断上报时长到上限
   *
   * @description
   * 单次上报时长不超过 maxDurationSeconds（默认400秒）。
   * 超出部分在下一次上报或最终上报中处理。
   *
   * @param duration 原始时长
   * @returns 截断后的时长
   */
  private clampDuration(duration: number): number {
    const maxDuration = this.config.maxDurationSeconds;
    if (duration > maxDuration) {
      if (this.config.debug) {
        console.warn("[WatchReporter] 上报时长超限，截断:", {
          original: duration,
          clamped: maxDuration,
        });
      }
      return maxDuration;
    }
    return duration;
  }

  // ============================================
  // 动态间隔管理
  // ============================================

  /**
   * 初始化上报间隔配置
   *
   * @description
   * 从 roomConfig 的 min/max 设置上报间隔范围，并生成首次间隔。
   * 输出初始化日志（不受 debug 控制）。
   *
   * @param min 最小间隔（秒）
   * @param max 最大间隔（秒）
   */
  setupIntervalConfig(min: number, max: number): void {
    this.config.reportIntervalMin = Math.max(1, min);
    this.config.reportIntervalMax = Math.max(
      this.config.reportIntervalMin + 1,
      max
    );
    this.config.reportIntervalSeconds = this.generateNextInterval();
    this.queue.resetUploadLocks();
    this.startRetryWorker("setup-interval");
    void this.drainDueTasks({ limit: 3, reason: "setup-interval" });
  }

  /**
   * 生成下一次上报间隔
   *
   * @description
   * 使用 min/max 范围内的随机值作为下次上报间隔。
   *
   * @returns 随机间隔秒数
   */
  private generateNextInterval(): number {
    const maxDuration = Math.max(
      1,
      Math.floor(this.config.maxDurationSeconds || 400)
    );
    const min = Math.min(
      Math.max(1, Math.floor(this.config.reportIntervalMin || 30)),
      maxDuration
    );
    const maxExclusive = Math.min(
      Math.max(min + 1, Math.floor(this.config.reportIntervalMax || 60)),
      maxDuration + 1
    );

    return getRandomValByRange(min, maxExclusive);
  }

  // ============================================
  // 参数组包
  // ============================================

  private buildReportTask(
    params: NewVideoProcessParams,
    effectiveWatchSeconds: number,
    source: WatchReportTaskSource
  ): WatchReportTask {
    const now = Date.now();
    const sessionId = this.engine.data.sessionId;
    const eventId = this.createEventId();
    const taskParams = this.withValidationKey(params, eventId);
    return {
      eventId,
      sessionId,
      status: "pending",
      playFlag: taskParams.playFlag,
      params: taskParams,
      durationTime: Math.max(
        0,
        Math.floor(Number(taskParams.durationTime || 0))
      ),
      effectiveWatchSeconds,
      createdAt: now,
      updatedAt: now,
      retryCount: 0,
      nextRetryAt: now,
      source,
      dedupeKey: this.buildDedupeKey(taskParams, source, sessionId),
    };
  }

  private buildSegmentReportTasks(
    courseDetail: JTLiveCourseDetail,
    roomConfig: JTLiveRoomConfig,
    maxDurationSeconds: number,
    source: WatchReportTaskSource
  ): WatchReportTask[] {
    return this.buildSegmentReportTaskResult(
      courseDetail,
      roomConfig,
      maxDurationSeconds,
      source
    ).tasks;
  }

  private buildSegmentReportTaskResult(
    courseDetail: JTLiveCourseDetail,
    roomConfig: JTLiveRoomConfig,
    maxDurationSeconds: number,
    source: WatchReportTaskSource
  ): {
    tasks: WatchReportTask[];
    reason?: string;
    details?: Record<string, unknown>;
  } {
    const segments = this.engine.getReportSegments(maxDurationSeconds);
    if (segments.length <= 0) {
      return {
        tasks: [],
        reason: "no_pending_report_segments",
        details: {
          maxDurationSeconds,
          pendingSegmentCount: this.engine.data.pendingReportSegments.length,
        },
      };
    }

    const reportedBase = this.engine.data.lastReportedEffectiveSeconds;
    const totalDuration = segments.reduce(
      (sum, s) => sum + s.durationSeconds,
      0
    );
    if (totalDuration <= 0) {
      return {
        tasks: [],
        reason: "segment_duration_not_positive",
        details: {
          maxDurationSeconds,
          segmentCount: segments.length,
          totalDuration,
        },
      };
    }

    const effectiveWatchSeconds = reportedBase + totalDuration;
    const lastSegment = segments[segments.length - 1];
    const reportEndAt = lastSegment.endedAt;

    // 多片段合并为单 task，durationTime 仍只使用有效观看秒数。
    const mergedSegment = {
      startedAt: reportEndAt - totalDuration * 1000,
      endedAt: reportEndAt,
      durationSeconds: totalDuration,
    };

    const params = this.buildReportParams(
      courseDetail,
      roomConfig,
      totalDuration,
      effectiveWatchSeconds,
      VideoProcessPlayFlagEnum.ongoing,
      mergedSegment
    );

    const validationFailure = this.getReportParamValidationFailure(params);
    if (validationFailure) {
      return {
        tasks: [],
        reason: "invalid_report_params",
        details: {
          ...validationFailure,
          maxDurationSeconds,
          segmentCount: segments.length,
          totalDuration,
          effectiveWatchSeconds,
        },
      };
    }
    return {
      tasks: [this.buildReportTask(params, effectiveWatchSeconds, source)],
      details: {
        maxDurationSeconds,
        segmentCount: segments.length,
        totalDuration,
        effectiveWatchSeconds,
      },
    };
  }

  private buildDedupeKey(
    params: NewVideoProcessParams,
    source: WatchReportTaskSource,
    sessionId: string
  ): string {
    const base = [
      sessionId,
      params.createBy,
      params.courseId,
      params.videoId,
      params.playFlag,
      params.durationTime,
      params.lastPositionSeconds ?? params.lastPosition,
      source,
    ];

    if (source !== "init") {
      base.push(params.videoPlayStartTime, params.videoPlayEndTime);
    }

    return base.map((item) => String(item ?? "")).join("|");
  }

  private createEventId(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).slice(2, 10);
    return `${timestamp}_${randomPart}`;
  }

  private withValidationKey(
    params: NewVideoProcessParams,
    eventId: string
  ): NewVideoProcessParams {
    const createBy = String(params.createBy || this.getCurrentUserId());
    const normalizedValidationKey = String(params.validationKey || "").trim();
    return {
      ...params,
      validationKey: normalizedValidationKey || `${createBy}_${eventId}`,
    };
  }

  private async isNetworkAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        uni.getNetworkType({
          success: (res: any) => {
            const networkType = String(res?.networkType || "").toLowerCase();
            resolve(
              networkType !== "" &&
                networkType !== "none" &&
                networkType !== "unknown"
            );
          },
          fail: () => resolve(true),
        });
      } catch {
        resolve(true);
      }
    });
  }

  /**
   * 组包上报参数
   *
   * @description
   * 构建符合 postVideoProcess API 要求的参数对象。
   */
  private buildReportParams(
    courseDetail: JTLiveCourseDetail,
    roomConfig: JTLiveRoomConfig,
    durationTime: number,
    effectiveWatchSeconds: number,
    playFlag: NewVideoProcessParams["playFlag"],
    reportSegment?: Pick<WatchReportSegment, "startedAt" | "endedAt">
  ): NewVideoProcessParams {
    const { getDateAfterCalibrationFormat } = this.timeCalibration;

    // 计算时间窗口
    const reportStartTime = reportSegment
      ? getDateAfterCalibrationFormat(new Date(reportSegment.startedAt))
      : getDateAfterCalibrationFormat(
          new Date(Date.now() - durationTime * 1000)
        );
    const reportEndTime = reportSegment
      ? getDateAfterCalibrationFormat(new Date(reportSegment.endedAt))
      : getDateAfterCalibrationFormat();

    // 获取官方账号信息
    const officialState = this.userStore.officialState;
    const wxappEntityId = String(officialState?.id || "");
    const createBy = String(this.userStore.userInfo?.id || "");

    const params: NewVideoProcessParams = {
      courseId: courseDetail.courseId || courseDetail.id,
      playFlag,
      shareId: courseDetail.shareId,
      wxappEntityId,
      createBy,
      groupMgrId: String(this.userStore.userInfo?.groupMgrId || ""),
      dealerId: courseDetail.dealerId,
      videoPlayStartTime: reportStartTime,
      videoPlayEndTime: reportEndTime,
      courseStartDate: courseDetail.playStartTime,
      courseEndDate: courseDetail.playEndTime,
      isLiveCycle: roomConfig.isStreamCycleMode ? 1 : 0,
      durationTime,
      videoId: courseDetail.videoEntityId,
      periodPercent: roomConfig.periodPercent,
      periodInterval: roomConfig.intervalTime,
      courseType: courseDetail.playType,
      lastPosition: effectiveWatchSeconds,
      lastPositionSeconds: effectiveWatchSeconds,
    };

    // 直播课程补充参数
    if (courseDetail.playType === 1) {
      params.completionSeconds = courseDetail.completionTime;
      params.liveStreamingStart = courseDetail.liveStreamingStart;
      params.liveStreamingEnd = courseDetail.liveStreamingEnd;
    }

    return params;
  }

  // ============================================
  // 参数校验
  // ============================================

  /**
   * 校验上报参数的关键 ID 字段
   *
   * @description
   * 通用必填字段（courseId/createBy/dealerId/videoId/shareId）为空时跳过请求。
   * 直播场景（courseType=1）额外校验 liveStreamingStart/liveStreamingEnd。
   *
   * @returns 校验通过返回 true，否则 false
   */
  private validateReportParams(params: NewVideoProcessParams): boolean {
    return this.getReportParamValidationFailure(params) === null;
  }

  private getReportParamValidationFailure(
    params: NewVideoProcessParams
  ): { field: string; label: string; value: unknown } | null {
    const requiredFields: Array<{
      key: keyof NewVideoProcessParams;
      label: string;
    }> = [
      { key: "courseId", label: "课程ID" },
      { key: "createBy", label: "用户ID" },
      { key: "dealerId", label: "经销商ID" },
      { key: "videoId", label: "视频ID" },
      { key: "shareId", label: "分享ID" },
    ];

    for (const { key, label } of requiredFields) {
      const value = params[key];
      if (value === undefined || value === null || value === "") {
        console.warn("[WatchReporter] 上报参数校验失败，跳过请求:", {
          field: key,
          label,
          value,
          courseId: params.courseId,
          playFlag: params.playFlag,
        });
        return { field: String(key), label, value };
      }
    }

    // 直播场景额外校验
    if (params.courseType === 1) {
      const liveRequired: Array<{
        key: keyof NewVideoProcessParams;
        label: string;
      }> = [
        { key: "liveStreamingStart", label: "直播开始时间" },
        { key: "liveStreamingEnd", label: "直播结束时间" },
      ];
      for (const { key, label } of liveRequired) {
        const value = params[key];
        if (value === undefined || value === null || value === "") {
          console.warn("[WatchReporter] 直播上报参数校验失败，跳过请求:", {
            field: key,
            label,
            value,
            courseId: params.courseId,
          });
          return { field: String(key), label, value };
        }
      }
    }

    return null;
  }

  // ============================================
  // 重置
  // ============================================

  /**
   * 重置上报器状态
   */
  reset(): void {
    this.stopRetryWorker("reset");
    this.isReporting = false;
    this.isDraining = false;
    this.queue.resetUploadLocks();
    this.lastIntervalReportAt = 0;
    this.config.reportIntervalSeconds = this.generateNextInterval();
  }

  // ============================================
  // 持久化上报队列
  // ============================================

  /**
   * 检查是否有待补偿的上报数据
   */
  hasFailedData(): boolean {
    return this.queue.hasRetryableTasks(Date.now(), (task) =>
      this.canUploadTaskForCurrentUser(task)
    );
  }

  getQueueDebugInfo(): ReturnType<WatchReportQueue["getDebugInfo"]> {
    return this.queue.getDebugInfo(Date.now(), (task) =>
      this.canUploadTaskForCurrentUser(task)
    );
  }
}
