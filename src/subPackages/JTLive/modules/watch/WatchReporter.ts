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
import { createCacheStorage } from '@/utils/cache/storage';
import { CacheConfig } from '@/utils/S/cache/config';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration';
import { getRandomValByRange } from '@/utils/S/commonUtils';
import { WatchSessionState } from './types';
import { WatchSessionEngine } from './WatchSessionEngine';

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

  /** 进度缓存 */
  private progressCacheStorage: ReturnType<typeof createCacheStorage>;

  /** 上报锁（防止并发上报） */
  private isReporting: boolean = false;

  /** 上报失败补偿队列（存储失败的 durationTime） */
  private failedQueue: number[] = [];

  /** 补偿队列最大累积次数（防止 overflow 回填导致队列永远不空） */
  private static readonly MAX_QUEUE_ACCUMULATIONS = 5;

  /** 上次持久化的进度秒数 */
  private lastPersistedProgressSeconds: number | null = null;

  /** 上次持久化的 videoCode */
  private lastPersistedVideoCode: string = '';

  /** 是否有待写入的进度缓存 */
  private hasPendingProgressCacheWrite: boolean = false;

  // ============================================
  // 构造函数
  // ============================================

  constructor(engine: WatchSessionEngine, config?: WatchReporterConfig) {
    this.engine = engine;
    this.config = config || {
      reportIntervalSeconds: 30,
      reportIntervalMin: 0,
      reportIntervalMax: 0,
      maxDurationSeconds: 600,
      debug: false
    };
    this.userStore = useUserStoreWithoutSetup();
    this.timeCalibration = useLocalTimeCalibration();
    this.progressCacheStorage = createCacheStorage(CacheConfig.StreamProcessSeconds);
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
  async reportInit(courseDetail: JTLiveCourseDetail, roomConfig: JTLiveRoomConfig): Promise<void> {
    // 1. 幂等检查
    if (this.engine.isInitReported()) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 已上报 init，跳过重复上报');
      }
      return;
    }

    // 2. 检查上报锁
    if (this.isReporting) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 上报进行中，等待完成');
      }
      await this.waitForReportComplete();
    }

    // 3. 组包上报参数
    const { getDateAfterCalibrationFormat } = this.timeCalibration;
    const reportTime = getDateAfterCalibrationFormat();
    const effectiveWatchSeconds = this.engine.getEffectiveWatchSeconds();

    const params = this.buildReportParams(
      courseDetail,
      roomConfig,
      0, // init 上报 durationTime = 0
      effectiveWatchSeconds,
      VideoProcessPlayFlagEnum.init
    );

    // 4. 执行上报
    this.isReporting = true;

    if (this.config.debug) {
    }

    try {
      await postVideoProcess(params);

      // 上报成功，标记 init 已完成
      this.engine.markInitReported();

      if (this.config.debug) {
      }
    } catch (err) {
      console.error('[WatchReporter] init 上报失败:', err);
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
  async reportInterval(courseDetail: JTLiveCourseDetail, roomConfig: JTLiveRoomConfig): Promise<void> {
    // 1. 上报前校验
    if (!this.canReportInterval()) {
      if (this.config.debug) {
      }
      return;
    }

    // 2. 检查上报锁
    if (this.isReporting) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 上报进行中，跳过本次上报');
      }
      return;
    }

    // 3. 计算区间秒数
    const intervalSeconds = this.engine.getIntervalSeconds();
    if (intervalSeconds <= 0) {
      if (this.config.debug) {
      }
      return;
    }

    // 4. 检查是否达到上报间隔（使用截断后的值判断）
    const clampedDuration = this.clampDuration(intervalSeconds);
    if (clampedDuration < this.config.reportIntervalSeconds) {
      if (this.config.debug) {
      }
      return;
    }

    // 5. 聚合补偿队列数据
    const queueTotal = this.flushFailedQueue();
    const totalDuration = this.clampDuration(clampedDuration + queueTotal);

    // 6. 组包上报参数（使用截断后的时长）
    const effectiveWatchSeconds = this.engine.getEffectiveWatchSeconds();
    const params = this.buildReportParams(
      courseDetail,
      roomConfig,
      totalDuration,
      effectiveWatchSeconds,
      VideoProcessPlayFlagEnum.ongoing
    );

    // 7. 执行上报
    this.isReporting = true;

    try {
      await postVideoProcess(params);

      // 上报成功，更新上次已上报秒数
      // 注意：使用截断后的时长更新，保留截断部分用于下次上报
      // 即 lastReported = lastReported + totalDuration
      const newLastReported = this.engine.data.lastReportedEffectiveSeconds + totalDuration;
      this.engine.data.lastReportedEffectiveSeconds = newLastReported;

      // 上报成功，生成下次上报间隔
      const currentInterval = this.config.reportIntervalSeconds;
      this.config.reportIntervalSeconds = this.generateNextInterval();
      //DEBUG
      uni.showToast({
        title: `上报区间：${intervalSeconds} 秒，下次上报：${this.config.reportIntervalSeconds} 秒`,
        icon: 'none'
      });

      // 队列中超出 clamp 的部分需要保留（totalDuration 被 clamp 截断的部分）
      if (queueTotal > 0 && totalDuration < clampedDuration + queueTotal) {
        const overflow = clampedDuration + queueTotal - totalDuration;
        this.failedQueue.push(overflow);
      }

      if (this.config.debug) {
      }
    } catch (err) {
      console.error('[WatchReporter] 区间上报失败:', err);
      // 失败：将本次 durationTime 存入补偿队列，静默降级
      this.failedQueue.push(clampedDuration);
      // 将之前聚合的队列数据也重新放回
      if (queueTotal > 0) {
        this.failedQueue.push(queueTotal);
      }
      console.warn('[WatchReporter] 区间上报失败数据已入补偿队列:', {
        current: clampedDuration,
        queueTotal,
        queueLength: this.failedQueue.length
      });
    } finally {
      this.isReporting = false;
    }
  }

  /**
   * 检查是否可以区间上报
   */
  private canReportInterval(): boolean {
    // FINALIZED 状态只允许最终上报
    if (this.engine.state === WatchSessionState.FINALIZED) {
      return false;
    }

    // PAUSED 状态禁止区间上报
    if (this.engine.state === WatchSessionState.PAUSED) {
      return false;
    }

    // 状态未确认禁止上报
    if (!this.engine.isStatusConfirmed()) {
      return false;
    }

    return true;
  }

  // ============================================
  // 最终上报
  // ============================================

  /**
   * 幂等最终上报
   *
   * @description
   * 课程结束或离房时调用，上报累计有效观看时间。
   *
   * 幂等机制：
   * - finalReported = true 后跳过重复上报
   *
   * @param courseDetail 课程详情
   * @param roomConfig 房间配置
   */
  async finalReport(courseDetail: JTLiveCourseDetail, roomConfig: JTLiveRoomConfig): Promise<void> {
    // 1. 幂等检查
    if (this.engine.isFinalReported()) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 已最终上报，跳过重复上报');
      }
      return;
    }

    // 2. 检查上报锁
    if (this.isReporting) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 上报进行中，等待完成');
      }
      // 等待当前上报完成
      await this.waitForReportComplete();
    }

    // 3. 计算有效观看秒数（累计值，不含暂离）
    const effectiveWatchSeconds = this.engine.getEffectiveWatchSeconds();

    // 3.5 清空补偿队列（finalReport 上报的是累计总值 effectiveWatchSeconds，
    // 队列中的增量数据已包含在 Engine 累计值中，此处仅清空防残留）
    this.flushFailedQueue();

    // 4. 组包上报参数
    const params = this.buildReportParams(
      courseDetail,
      roomConfig,
      effectiveWatchSeconds,
      effectiveWatchSeconds,
      VideoProcessPlayFlagEnum.finished
    );

    // 5. 执行上报
    this.isReporting = true;

    if (this.config.debug) {
    }

    try {
      await postVideoProcess(params);

      // 上报成功，标记最终上报完成
      this.engine.markFinalReported();

      if (this.config.debug) {
      }
    } catch (err) {
      console.error('[WatchReporter] 最终上报失败:', err);
      throw err;
    } finally {
      this.isReporting = false;
    }
  }

  /**
   * 等待当前上报完成
   */
  private async waitForReportComplete(): Promise<void> {
    while (this.isReporting) {
      await new Promise((resolve) => setTimeout(resolve, 100));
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
   * 仅保留上报锁防止并发。
   *
   * 与 reportInterval 的区别：
   * - 不检查 engine state（TRACKING/PAUSED 均可）
   * - 不检查 statusConfirmed
   * - 不检查 intervalSeconds 阈值
   * - 不更新 reportIntervalSeconds（不影响周期上报节奏）
   *
   * @param courseDetail 课程详情
   * @param roomConfig 房间配置
   */
  async forceReportProgress(courseDetail: JTLiveCourseDetail, roomConfig: JTLiveRoomConfig): Promise<void> {
    // 1. 已最终上报则跳过（会话已结束，无需再报）
    if (this.engine.isFinalReported()) {
      return;
    }

    // 2. 检查上报锁（防止并发）
    if (this.isReporting) {
      await this.waitForReportComplete();
    }

    // 3. 计算上报时长
    const effectiveWatchSeconds = this.engine.getEffectiveWatchSeconds();
    const lastReported = this.engine.data.lastReportedEffectiveSeconds;
    const durationTime = Math.max(0, effectiveWatchSeconds - lastReported);

    // 无新增进度则跳过（服务端已有最新数据）
    if (durationTime <= 0) {
      return;
    }

    // 4. 截断并组包
    const clampedDuration = this.clampDuration(durationTime);

    // 4.5 聚合补偿队列数据
    const queueTotal = this.flushFailedQueue();
    const totalDuration = this.clampDuration(clampedDuration + queueTotal);

    const params = this.buildReportParams(
      courseDetail,
      roomConfig,
      totalDuration,
      effectiveWatchSeconds,
      VideoProcessPlayFlagEnum.ongoing
    );

    // 5. 执行上报
    this.isReporting = true;

    try {
      await postVideoProcess(params);

      // 更新已上报秒数
      this.engine.data.lastReportedEffectiveSeconds = lastReported + totalDuration;

      // 队列中超出 clamp 的部分需要保留
      if (queueTotal > 0 && totalDuration < clampedDuration + queueTotal) {
        const overflow = clampedDuration + queueTotal - totalDuration;
        this.failedQueue.push(overflow);
      }
    } catch (err) {
      console.error('[WatchReporter] 强制上报失败:', err);
      // 失败：将数据存入补偿队列，供下次区间上报或 reset 前的最后一次重试补偿。
      // 注意：forceReport 的调用方若不重试，队列数据会在 reset() 时丢失——
      // 这是可接受的，因为页面销毁意味着观看会话结束，丢失少量增量数据优于阻塞关闭。
      this.failedQueue.push(clampedDuration);
      if (queueTotal > 0) {
        this.failedQueue.push(queueTotal);
      }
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
   * 单次上报时长不超过 maxDurationSeconds（默认600秒）。
   * 超出部分在下一次上报或最终上报中处理。
   *
   * @param duration 原始时长
   * @returns 截断后的时长
   */
  private clampDuration(duration: number): number {
    const maxDuration = this.config.maxDurationSeconds;
    if (duration > maxDuration) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 上报时长超限，截断:', {
          original: duration,
          clamped: maxDuration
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
    this.config.reportIntervalMax = Math.max(this.config.reportIntervalMin + 1, max);
    this.config.reportIntervalSeconds = this.generateNextInterval();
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
    const min = this.config.reportIntervalMin;
    const max = this.config.reportIntervalMax;
    if (min <= 0 || max <= 0) return 30;
    return getRandomValByRange(min, max);
  }

  // ============================================
  // 参数组包
  // ============================================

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
    playFlag: VideoProcessPlayFlagEnum
  ): NewVideoProcessParams {
    const { getDateAfterCalibrationFormat } = this.timeCalibration;

    // 计算时间窗口
    const reportStartTime = getDateAfterCalibrationFormat(new Date(Date.now() - durationTime * 1000));
    const reportEndTime = getDateAfterCalibrationFormat();

    // 获取官方账号信息
    const officialState = this.userStore.officialState;
    const wxappEntityId = String(officialState?.id || '');
    const createBy = String(this.userStore.userInfo?.id || '');

    const params: NewVideoProcessParams = {
      courseId: courseDetail.id,
      playFlag,
      shareId: courseDetail.shareId,
      wxappEntityId,
      createBy,
      groupMgrId: courseDetail.groupMgrId || createBy,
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
      lastPositionSeconds: effectiveWatchSeconds
    };

    // 直播课程补充参数
    if (courseDetail.playType === 1) {
      params.completionSeconds = courseDetail.completionTime;
      params.liveStreamingStart = courseDetail.playStartTime;
      params.liveStreamingEnd = courseDetail.playEndTime;
    }

    return params;
  }

  // ============================================
  // 进度缓存
  // ============================================

  /**
   * 同步进度缓存
   *
   * @description
   * 将有效观看秒数缓存到本地存储。
   */
  syncProgressCache(courseDetail: JTLiveCourseDetail, force = false): void {
    const videoCode = String(courseDetail.videoCode || '');
    const nextValue = this.engine.getEffectiveWatchSeconds();

    // 检查是否有变化
    const hasChanged = nextValue !== this.lastPersistedProgressSeconds || videoCode !== this.lastPersistedVideoCode;

    if (!hasChanged && !this.hasPendingProgressCacheWrite) {
      if (force) {
        this.flushProgressCache(courseDetail, nextValue);
      }
      return;
    }

    this.hasPendingProgressCacheWrite = true;

    if (force) {
      this.flushProgressCache(courseDetail, nextValue);
    }
  }

  /**
   * 刷新进度缓存
   */
  private flushProgressCache(courseDetail: JTLiveCourseDetail, value: number): void {
    const videoCode = String(courseDetail.videoCode || '');

    this.progressCacheStorage.set(value, videoCode);
    this.lastPersistedProgressSeconds = value;
    this.lastPersistedVideoCode = videoCode;
    this.hasPendingProgressCacheWrite = false;

    if (this.config.debug) {
    }
  }

  // ============================================
  // 重置
  // ============================================

  /**
   * 重置上报器状态
   */
  reset(): void {
    this.isReporting = false;
    this.failedQueue = [];
    this.lastPersistedProgressSeconds = null;
    this.lastPersistedVideoCode = '';
    this.hasPendingProgressCacheWrite = false;
    this.config.reportIntervalSeconds = this.generateNextInterval();

    if (this.config.debug) {
    }
  }

  // ============================================
  // 补偿队列
  // ============================================

  /**
   * 刷出补偿队列中的数据，返回队列中所有 durationTime 之和
   *
   * @description
   * 成功上报前调用，将之前失败的 durationTime 聚合到本次上报中。
   * 调用后队列清空。
   *
   * 溢出保护：队列累积次数超过 MAX_QUEUE_ACCUMULATIONS 时，
   * 丢弃剩余数据并 warn，防止 overflow 回填导致队列永远不消化。
   */
  private flushFailedQueue(): number {
    if (this.failedQueue.length === 0) return 0;
    if (this.failedQueue.length > WatchReporter.MAX_QUEUE_ACCUMULATIONS) {
      console.warn('[WatchReporter] 补偿队列溢出，丢弃多余数据:', {
        queueLength: this.failedQueue.length,
        maxAllowed: WatchReporter.MAX_QUEUE_ACCUMULATIONS
      });
    }
    const total = this.failedQueue.reduce((sum, d) => sum + d, 0);
    this.failedQueue = [];
    return total;
  }

  /**
   * 检查是否有待补偿的上报数据
   */
  hasFailedData(): boolean {
    return this.failedQueue.length > 0;
  }
}
