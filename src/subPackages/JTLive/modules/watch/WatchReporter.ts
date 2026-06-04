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

  /** 上报锁（防止并发上报） */
  private isReporting: boolean = false;

  /** 上次区间上报完成时间戳（ms），用于冷却保护防连发 */
  private lastIntervalReportAt: number = 0;

  /** 上报失败补偿队列（存储失败的 durationTime） */
  private failedQueue: number[] = [];

  /** 补偿队列最大累计秒数（防雪球：即使极端情况也不会 inflate 到单次上报上限） */
  private static readonly MAX_FAILED_QUEUE_TOTAL = 120;

  /** 补偿队列最大条目数 */
  private static readonly MAX_FAILED_QUEUE_LENGTH = 4;

  /** 完播锚点上报最大秒数：300 秒锚点补偿需要绕过普通随机区间上限 */
  private static readonly MAX_ANCHOR_REPORT_DURATION = 400;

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
      debug: false
    };
    this.userStore = useUserStoreWithoutSetup();
    this.timeCalibration = useLocalTimeCalibration();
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

    // 3.5 参数校验
    if (!this.validateReportParams(params)) return;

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
      console.info('[WatchReporter] 跳过区间上报: 状态门禁未通过', {
        state: this.engine.state,
        statusConfirmed: this.engine.isStatusConfirmed(),
        finalReported: this.engine.isFinalReported(),
        intervalSeconds: this.engine.getIntervalSeconds()
      });
      return;
    }

    // 2. 检查上报锁
    if (this.isReporting) {
      console.info('[WatchReporter] 跳过区间上报: 当前已有上报进行中');
      return;
    }

    // 2.5 冷却保护：两次区间上报之间至少间隔 reportIntervalMin 秒，
    // 防止 accumulated 远超 lastReported 时（如 syncFromExternal 跳跃）
    // 在每个 tick（1s）连续触发上报。
    const cooldownMs = (this.config.reportIntervalMin || 30) * 1000;
    if (Date.now() - this.lastIntervalReportAt < cooldownMs) {
      if (this.config.debug) {
        console.info('[WatchReporter] 区间上报冷却中，跳过', {
          elapsedMs: Date.now() - this.lastIntervalReportAt,
          cooldownMs,
        });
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

    // 5. 先计算本次可消费的补偿队列总和（不清空队列，成功后才消费）
    const queueTotal = this.getCappedQueueTotal(this.config.maxDurationSeconds - clampedDuration);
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

    // 6.5 参数校验
    if (!this.validateReportParams(params)) return;

    // 7. 执行上报
    this.isReporting = true;

    try {
      await postVideoProcess(params);

      // 上报成功，只消费本次实际带上的补偿队列。
      this.consumeFailedQueue(queueTotal);

      // 上报成功，更新上次已上报秒数
      // 注意：失败队列在失败时已经推进过本地基线，这里只能推进本次新增区间。
      this.engine.advanceLastReportedSeconds(clampedDuration);

      // 上报成功，生成下次上报间隔
      this.config.reportIntervalSeconds = this.generateNextInterval();
      console.info('[WatchReporter] 区间上报成功:', {
        durationTime: totalDuration,
        currentDuration: clampedDuration,
        compensatedDuration: queueTotal,
        remainingQueueTotal: this.getCappedQueueTotal(),
        effectiveWatchSeconds,
        nextIntervalSeconds: this.config.reportIntervalSeconds,
        state: this.engine.state
      });
    } catch (err) {
      console.error('[WatchReporter] 区间上报失败:', err);

      // 失败：将本次 durationTime 存入补偿队列（带上限保护）
      this.pushToFailedQueue(clampedDuration);

      // 【关键修复】推进本次新增区间基准值，恢复正常轮询节奏。
      // 失败区间会留在补偿队列，后续成功请求带上补偿秒数，但不能再次推进基线。
      this.engine.advanceLastReportedSeconds(clampedDuration);

      // 【关键修复】生成下次上报间隔，等待新轮询周期
      this.config.reportIntervalSeconds = this.generateNextInterval();

      console.warn('[WatchReporter] 区间上报失败，已推进基准值等待下次轮询:', {
        current: clampedDuration,
        queueTotal: this.getCappedQueueTotal(),
        queueLength: this.failedQueue.length,
        nextIntervalSeconds: this.config.reportIntervalSeconds
      });
    } finally {
      this.isReporting = false;
      this.lastIntervalReportAt = Date.now();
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
  async finalReport(_courseDetail: JTLiveCourseDetail, _roomConfig: JTLiveRoomConfig): Promise<void> {
    // 1. 幂等检查
    if (this.engine.isFinalReported()) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 已最终上报，跳过重复上报');
      }
      return;
    }

    // 2. 等待当前区间/强制上报结束，避免在最后一段增量请求未完成前就进入终态。
    if (this.isReporting) {
      if (this.config.debug) {
        console.warn('[WatchReporter] 上报进行中，等待完成');
      }
      await this.waitForReportComplete();
    }

    // 3. 不再执行最终时长接口上报，避免 durationTime 使用累计值造成重复统计。
    this.engine.markFinalReported();

    if (this.config.debug) {
      console.info('[WatchReporter] 最终处理完成：已跳过累计时长上报');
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
  async forceReportProgress(courseDetail: JTLiveCourseDetail, roomConfig: JTLiveRoomConfig, extraSeconds = 0): Promise<boolean> {
    // 1. 已最终上报则跳过（会话已结束，无需再报）
    if (this.engine.isFinalReported()) {
      return false;
    }

    // 2. 检查上报锁（防止并发）
    if (this.isReporting) {
      await this.waitForReportComplete();
    }

    // 3. 计算上报时长
    // extraSeconds 用于完播奖励锚点补偿。后端完播奖励依赖这笔
    // videoProcess 上报把 lastPositionSeconds 和 durationTime 一起前推。
    const rawEffectiveSeconds = this.engine.getEffectiveWatchSeconds();
    const anchorSeconds = Math.max(0, Math.floor(extraSeconds));
    const isAnchorFlush = anchorSeconds > 0;
    const effectiveWatchSeconds = rawEffectiveSeconds + anchorSeconds;
    const lastReported = this.engine.data.lastReportedEffectiveSeconds;
    const rawIntervalSeconds = Math.max(0, rawEffectiveSeconds - lastReported);
    const durationTime = isAnchorFlush ? anchorSeconds : rawIntervalSeconds;

    // 无新增进度则跳过（服务端已有最新数据）。
    if (durationTime <= 0) {
      console.info('[WatchReporter] 强制上报跳过：无新增进度', {
        rawEffectiveSeconds,
        effectiveWatchSeconds,
        lastReported,
        durationTime,
        extraSeconds,
      });
      return false;
    }

    // 4. 截断并组包
    const maxReportDuration = isAnchorFlush
      ? WatchReporter.MAX_ANCHOR_REPORT_DURATION
      : this.config.maxDurationSeconds;
    const clampedDuration = isAnchorFlush
      ? Math.min(durationTime, maxReportDuration)
      : this.clampDuration(durationTime);

    // 4.5 先计算本次可消费的补偿队列总和（不清空队列，成功后才消费）。
    // 完播锚点请求固定上报 300 秒奖励同步增量，不叠加历史补偿，避免 300 + pending/queue 膨胀。
    const queueTotal = isAnchorFlush ? 0 : this.getCappedQueueTotal(maxReportDuration - clampedDuration);
    const totalDuration = isAnchorFlush
      ? Math.min(clampedDuration + queueTotal, maxReportDuration)
      : this.clampDuration(clampedDuration + queueTotal);

    const params = this.buildReportParams(
      courseDetail,
      roomConfig,
      totalDuration,
      effectiveWatchSeconds,
      VideoProcessPlayFlagEnum.ongoing
    );

    // 4.6 参数校验
    if (!this.validateReportParams(params)) return false;

    // 5. 执行上报
    this.isReporting = true;

    try {
      await postVideoProcess(params);

      if (!isAnchorFlush) {
        // 上报成功，只消费本次实际带上的补偿队列。
        this.consumeFailedQueue(queueTotal);

        // 更新已上报秒数。
        // 失败补偿区间在失败时已经推进过本地基线，这里只能推进本次新增区间。
        this.engine.advanceLastReportedSeconds(clampedDuration);
      }

      console.info('[WatchReporter] 强制进度上报成功:', {
        durationTime: totalDuration,
        currentDuration: clampedDuration,
        compensatedDuration: queueTotal,
        remainingQueueTotal: this.getCappedQueueTotal(),
        effectiveWatchSeconds,
        rawEffectiveSeconds,
        extraSeconds,
        state: this.engine.state
      });
      return true;
    } catch (err) {
      console.error('[WatchReporter] 强制上报失败:', err);

      if (isAnchorFlush) {
        console.warn('[WatchReporter] 完播锚点上报失败，不影响正常埋点基线与补偿队列:', {
          current: clampedDuration,
          effectiveWatchSeconds,
          rawEffectiveSeconds,
          extraSeconds,
        });
        throw err;
      }

      // 失败：将本次 durationTime 存入补偿队列（带上限保护）
      this.pushToFailedQueue(clampedDuration);

      // 【关键修复】推进基准值，保持与 reportInterval 一致
      this.engine.advanceLastReportedSeconds(clampedDuration);

      console.warn('[WatchReporter] 强制上报失败:', {
        current: clampedDuration,
        queueLength: this.failedQueue.length
      });

      throw err;
    } finally {
      this.isReporting = false;
    }
  }

  /**
   * 获取带上限的补偿队列累计秒数
   *
   * 防止极端情况下 failedQueue 滚雪球导致 totalDuration 被 inflate 到单次上报上限。
   */
  private getCappedQueueTotal(limit = WatchReporter.MAX_FAILED_QUEUE_TOTAL): number {
    const rawTotal = this.failedQueue.reduce((sum, d) => sum + d, 0);
    const cappedLimit = Math.max(0, Math.min(limit, WatchReporter.MAX_FAILED_QUEUE_TOTAL));
    if (rawTotal > cappedLimit) {
      console.warn('[WatchReporter] 补偿队列累计秒数超限，已截断:', {
        rawTotal,
        capped: cappedLimit,
        queueLength: this.failedQueue.length,
      });
    }
    return Math.min(rawTotal, cappedLimit);
  }

  /**
   * 消费已成功补偿的队列秒数，未消费完的部分保留到下次上报。
   */
  private consumeFailedQueue(duration: number): void {
    let remaining = Math.max(0, Math.floor(duration));
    if (remaining <= 0) return;

    while (remaining > 0 && this.failedQueue.length > 0) {
      const head = this.failedQueue[0];
      if (head <= remaining) {
        remaining -= head;
        this.failedQueue.shift();
        continue;
      }

      this.failedQueue[0] = head - remaining;
      remaining = 0;
    }
  }

  /**
   * 向补偿队列推入一条记录（带上限保护）
   */
  private pushToFailedQueue(duration: number): void {
    this.failedQueue.push(duration);
    if (this.failedQueue.length > WatchReporter.MAX_FAILED_QUEUE_LENGTH) {
      const dropped = this.failedQueue.length - WatchReporter.MAX_FAILED_QUEUE_LENGTH;
      this.failedQueue = this.failedQueue.slice(-WatchReporter.MAX_FAILED_QUEUE_LENGTH);
      console.warn('[WatchReporter] 补偿队列条目超限，已截断:', {
        dropped,
        kept: this.failedQueue.length,
      });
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
    playFlag: NewVideoProcessParams['playFlag']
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
      courseId: courseDetail.courseId || courseDetail.id,
      playFlag,
      shareId: courseDetail.shareId,
      wxappEntityId,
      createBy,
      groupMgrId: String(this.userStore.userInfo?.groupMgrId || ''),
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
    const requiredFields: Array<{ key: keyof NewVideoProcessParams; label: string }> = [
      { key: 'courseId', label: '课程ID' },
      { key: 'createBy', label: '用户ID' },
      { key: 'dealerId', label: '经销商ID' },
      { key: 'videoId', label: '视频ID' },
      { key: 'shareId', label: '分享ID' },
    ]

    for (const { key, label } of requiredFields) {
      const value = params[key]
      if (value === undefined || value === null || value === '') {
        console.warn('[WatchReporter] 上报参数校验失败，跳过请求:', {
          field: key,
          label,
          value,
          courseId: params.courseId,
          playFlag: params.playFlag,
        })
        return false
      }
    }

    // 直播场景额外校验
    if (params.courseType === 1) {
      const liveRequired: Array<{ key: keyof NewVideoProcessParams; label: string }> = [
        { key: 'liveStreamingStart', label: '直播开始时间' },
        { key: 'liveStreamingEnd', label: '直播结束时间' },
      ]
      for (const { key, label } of liveRequired) {
        const value = params[key]
        if (value === undefined || value === null || value === '') {
          console.warn('[WatchReporter] 直播上报参数校验失败，跳过请求:', {
            field: key,
            label,
            value,
            courseId: params.courseId,
          })
          return false
        }
      }
    }

    return true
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
    this.lastIntervalReportAt = 0;
    this.config.reportIntervalSeconds = this.generateNextInterval();

    if (this.config.debug) {
    }
  }

  // ============================================
  // 补偿队列
  // ============================================

  /**
   * 检查是否有待补偿的上报数据
   */
  hasFailedData(): boolean {
    return this.failedQueue.length > 0;
  }
}
