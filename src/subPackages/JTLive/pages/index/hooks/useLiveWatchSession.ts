/**
 * @module pages/index/hooks/useLiveWatchSession
 * @description 直播观看时长 Hook - 新版状态机实现
 * @author JTLive Team
 * @date 2026-04-18
 * @version 1.0.0
 *
 * @description
 * 借鉴 livecore-lite "Effective Watch Session" 设计，统一管理观看时长：
 * - WatchSessionEngine：状态机（IDLE → TRACKING → PAUSED → FINALIZED）
 * - PlayerWatchGate：播放器门禁（统一复用 playerStore.playState）
 * - WatchReporter：上报器（区间上报 + 幂等最终上报）
 * - WatchLifecycleOrchestrator：生命周期编排（三阶段恢复门禁）
 *
 * @design
 * 核心设计原则：
 * 1. 有效观看时间：排除暂离时间，只计算真正观看时长
 * 2. 三阶段恢复门禁：generation → 状态刷新 → 播放器检查
 * 3. 取消机制：generation token 防止 cleanup/resume 竞态
 * 4. 幂等最终上报：finalReported 标记防止重复
 * 5. 状态未确认阻断：恢复时必须刷新课程状态
 *
 * @features
 * - 进度恢复：setup 从课程详情恢复观看进度
 * - 进度恢复：setup 完全信任接口返回的 watchSec 作为基线
 * - 进度上报：区间上报 + 最终上报（幂等）
 * - 完播判断：syncCompletionState 判断是否达到完播阈值
 * - 播放事件：handlePlay/handlePause/handleEnded/handleTimeUpdate
 * - 页面生命周期：pauseForPageHide/resumeForPageShow
 * - 播放器事件：onPlayerError/onPlayerRetrySuccess
 * - 播放器门禁：仅 PLAYING 状态可计时
 *
 * @example
 * ```ts
 * const session = useLiveWatchSession({
 *   playerStore,
 * })
 *
 * session.setup(courseDetail, roomConfig)
 *
 * // 播放器事件
 * session.handlePlay()
 * session.handlePause()
 * session.handleEnded()
 * session.handleTimeUpdate(currentTime)
 *
 * // 页面生命周期
 * session.pauseForPageHide()
 * session.resumeForPageShow()
 *
 * // 播放器错误/重试
 * session.onPlayerError(error)
 * session.onPlayerRetrySuccess()
 *
 * // 清理
 * session.cleanup()
 * ```
 */

import type { ComputedRef, Ref } from 'vue';
import { onUnmounted, ref, watch } from 'vue';
import { createCacheStorage } from '@/utils/cache/storage';
import { CacheConfig } from '@/utils/S/cache/config';
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration';
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role';
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room';
import type { PlayerError } from '@/subPackages/JTLive/modules/player/types';
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types';
import {
  WatchSessionEngine,
  WatchReporter,
  WatchLifecycleOrchestrator,
  PlayerWatchGate,
  WatchSessionEvent,
  WatchSessionState
} from '@/subPackages/JTLive/modules/watch';
import type {
  ExternalResumeCheckResult,
  OrchestratorResumeResult,
  ResumeCheckScene,
  WatchResumeResult
} from '@/subPackages/JTLive/modules/watch';
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course';
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils';
import { reportWatchReport } from '@/subPackages/JTLive/modules/player/liveMonitor';
import { reportAegisEventCustom } from '@/utils/monitor';

// ============================================
// 配置接口
// ============================================

/**
 * useLiveWatchSession 配置选项
 */
export interface UseLiveWatchSessionOptions {
  /** 播放器 Store */
  playerStore: {
    playState: Ref<PlayerStatus> | ComputedRef<PlayerStatus>;
    isPlaying: Ref<boolean> | ComputedRef<boolean>;
    hasError: Ref<boolean> | ComputedRef<boolean>;
    error: Ref<PlayerError | null> | ComputedRef<PlayerError | null>;
  };

  /** 页面层注入的统一播放恢复判定 */
  getExternalResumeCheckResult?: ((scene: ResumeCheckScene) => ExternalResumeCheckResult | null | undefined) | null;

  /**
   * ✅ v2.2.1 新增：首播确认状态（用于 playState watcher 检查）
   * @description
   * 防止播放器短暂进入 PLAYING 就触发计时，需要等待首播确认后再启动。
   * - true: 播放已稳定确认过至少一次
   * - false: 播放尚未确认，可能处于不稳定状态
   */
  hasConfirmedPlaybackOnce?: Ref<boolean> | ComputedRef<boolean>;

  /**
   * ✅ 防挂机弹窗展示中阻塞观看计时拉起（页面层注入，实时读取）
   * @description
   * 防挂机弹窗展示期间，播放可能被外部恢复（切后台回前台拉流自恢复/播放器自动续播），
   * 此时 play 事件不得把 Engine 拉回 TRACKING（锚点投递/观看计时必须保持暂停），
   * 确认弹窗后由页面层 handleHangUpConfirm 统一恢复。
   * 注意在异步回调（微任务）内实时调用，避免闭包快照导致时序漏洞。
   */
  isPlaybackBlockedByPopup?: () => boolean | null | undefined;

  /** 调试模式 */
  debug?: boolean;
}

// ============================================
// Hook 实现
// ============================================

/**
 * 直播观看时长 Hook - 新版状态机实现
 *
 * @description
 * 借鉴 livecore-lite "Effective Watch Session" 设计，统一管理观看时长。
 */
export function useLiveWatchSession(options: UseLiveWatchSessionOptions) {
  const {
    playerStore,
    getExternalResumeCheckResult = null,
    hasConfirmedPlaybackOnce = null,
    isPlaybackBlockedByPopup = null,
    debug = false
  } = options;

  // ============================================
  // 时间校准工具
  // ============================================

  const { getDateAfterCalibration } = useLocalTimeCalibration();

  // ============================================
  // 缓存存储
  // ============================================

  const videoFinishedStorage = createCacheStorage(CacheConfig.VideoFinished);
  const isWatchedStorage = createCacheStorage(CacheConfig.IsWatched);
  const positionStorage = createCacheStorage(CacheConfig.PlaybackPosition);

  // ============================================
  // 响应式状态
  // ============================================

  const watchedSeconds = ref(0);
  const isMediaCompleted = ref(false);
  /** 引擎是否在有效计时中（供外部 hooks 同步暂停/恢复倒计时） */
  const isTracking = ref(false);
  /** 奖励展示是否就绪（isTracking + 首播确认通过） */
  const rewardReady = ref(false);

  // ============================================
  // 内部状态
  // ============================================

  let courseDetail: JTLiveCourseDetail | null = null;
  let roomConfig: JTLiveRoomConfig | null = null;
  let hasMarkedWatched = false;
  let hasPersistedCompletion = false;
  let lastKnownPosition = 0;
  let lastForceFlushAt = 0;
  let lastAnchorFlushAt = 0;
  let lastSuccessfulAnchorFlushKey = '';

  // tick 定时器 ID
  let tickTimerId: ReturnType<typeof globalTimerRegistry.setInterval> | null = null;
  // tick 计数器（用于诊断日志节流）
  let tickCount = 0;

  // BUFFERING 超时保护：播放器长时间缓冲时暂停观看计时
  let bufferingSince: number | null = null;
  const BUFFERING_TIMEOUT_MS = 15000;

  // ============================================
  // 核心模块实例
  // ============================================

  // 状态机 Engine
  const engine = new WatchSessionEngine({ debug });

  // 播放器门禁 Gate
  const gate = new PlayerWatchGate({
    playerStore,
    getExternalResumeCheckResult,
    debug
  });

  // 上报器 Reporter（min/max 由 setupIntervalConfig 在 setup 阶段设置）
  const reporter = new WatchReporter(engine, {
    reportIntervalSeconds: 30,
    reportIntervalMin: 0,
    reportIntervalMax: 0,
    maxDurationSeconds: 400,
    debug
  });

  // 生命周期编排器 Orchestrator
  const orchestrator = new WatchLifecycleOrchestrator(engine, reporter, gate, {
    debug,
    getPlaybackConfirmedOnce: () => hasConfirmedPlaybackOnce?.value ?? true,
    getBufferingSince: () => bufferingSince,
    getMode: () => {
      if (!courseDetail) return null;
      return isPlaybackLikeMode() ? 'replay' : 'live';
    },
  });

  // ============================================
  // 模式判断函数
  // ============================================

  /**
   * 判断当前是否为"回放类"模式（录播 或 直播回放）
   * 这类模式下进度由 timeupdate 事件驱动，tick 仅累加上报计时
   */
  function isPlaybackLikeMode(): boolean {
    if (!courseDetail) return false;
    return courseDetail.playType === 0 || (courseDetail.playType === 1 && courseDetail.hasLivePlayback === 1);
  }

  function hasStablePlaybackConfirmation(): boolean {
    if (!hasConfirmedPlaybackOnce) return true;
    return hasConfirmedPlaybackOnce.value === true;
  }

  function canAutoConfirmPlaybackRecovery(): boolean {
    return engine.state === WatchSessionState.PAUSED
      && !engine.isStatusConfirmed()
      && engine.data.pauseReason === WatchSessionEvent.PLAYER_ERROR
      && playerStore.playState.value === PlayerStatus.PLAYING
      && !playerStore.hasError.value
      && courseDetail?.status === CourseStatusEnum.success
      && !isCourseAlreadyEnded()
      && hasStablePlaybackConfirmation();
  }

  function canForceFlushProgress(_detail: JTLiveCourseDetail | null, _config: JTLiveRoomConfig | null): boolean {
    if (!_detail || !_config || !isMemberRoom()) return false;
    return orchestrator.evaluateWatchReadiness('force_flush', {
      effectiveSeconds: engine.getEffectiveWatchSeconds(),
    }).ready;
  }

  function canForceFlushAnchorProgress(_detail: JTLiveCourseDetail | null, _config: JTLiveRoomConfig | null): boolean {
    if (!_detail || !_config || !isMemberRoom()) return false;
    return orchestrator.evaluateWatchReadiness('anchor_flush', {
      effectiveSeconds: engine.getEffectiveWatchSeconds(),
    }).ready;
  }

  async function reportInitIfNeeded(): Promise<void> {
    if (!courseDetail || !roomConfig) return
    if (engine.isInitReported()) return

    const initReportBase = {
      reportType: 'init' as const,
      courseTplId: String(courseDetail.courseTplId || ''),
      startSeconds: 0,
      endSeconds: engine.getEffectiveWatchSeconds(),
      durationTime: 0,
      isRetry: false,
      reportDetails: {
        dealerId: courseDetail.dealerId,
        courseId: courseDetail.courseId,
        videoId: courseDetail.videoEntityId,
        shareId: courseDetail.shareId,
      },
    };

    try {
      await reporter.reportInit(courseDetail, roomConfig);
      reportWatchReport({ ...initReportBase, result: 'success' });
    } catch (err) {
      reportWatchReport({
        ...initReportBase,
        result: 'fail',
        failReason: err instanceof Error ? err.message : String(err),
      });
      console.error('[useLiveWatchSession] init 上报失败:', err);
    }
  }

  /**
   * 判断是否为学员房间
   */
  function isMemberRoom(): boolean {
    return roomConfig?.roleType === RoleTypeEnum.Member;
  }

  /** 过期阈值：30 天（毫秒） */
  const POSITION_EXPIRE_MS = 30 * 24 * 60 * 60 * 1000;
  const MAX_PLAYBACK_SYNC_DRIFT_SECONDS = 5;

  /**
   * 清理本地缓存中超过 30 天的旧条目
   */
  function pruneExpiredPositions(): void {
    const all = positionStorage.get();
    if (!all || typeof all !== 'object') return;
    const now = Date.now();
    const keys = Object.keys(all);
    let changed = false;
    for (const key of keys) {
      const entry = all[key];
      if (entry && typeof entry === 'object' && typeof entry.savedAt === 'number') {
        if (now - entry.savedAt > POSITION_EXPIRE_MS) {
          delete all[key];
          changed = true;
        }
      }
    }
    if (changed) {
      positionStorage.set(all);
    }
  }

  /**
   * 将当前播放位置保存到本地缓存（仅回放模式）
   */
  function savePlaybackPosition(): void {
    if (!courseDetail || !isPlaybackLikeMode()) return;
    if (lastKnownPosition <= 0) return;
    positionStorage.set(
      { position: lastKnownPosition, savedAt: Date.now() },
      String(courseDetail.id),
    );
  }

  // ============================================
  // 完播判断
  // ============================================

  /**
   * 获取完播阈值
   */
  function getCompletionThreshold(): number {
    if (!courseDetail || !roomConfig) return 0;
    if (courseDetail.playType === 1) {
      return Math.max(0, Number(courseDetail.completionTime || 0));
    }
    return Math.max(0, Math.ceil(courseDetail.duration * (roomConfig.periodPercent / 100)));
  }

  /**
   * 同步完播状态
   */
  function syncCompletionState(): void {
    if (!courseDetail) return;
    const threshold = getCompletionThreshold();
    const currentSeconds = engine.getEffectiveWatchSeconds();
    const completed = threshold > 0 && currentSeconds >= threshold;

    isMediaCompleted.value = completed;

    if (completed && !hasPersistedCompletion) {
      videoFinishedStorage.set(true, courseDetail.videoCode);
      hasPersistedCompletion = true;
      markAsWatched();
    }
  }

  /**
   * 标记已观看
   */
  function markAsWatched(): void {
    if (!courseDetail || hasMarkedWatched) return;
    isWatchedStorage.set(1, courseDetail.id);
    hasMarkedWatched = true;
  }

  // ============================================
  // 缓存同步
  // ============================================

  /**
   * 同步引擎有效观看秒数到 watchedSeconds
   */
  function syncWatchedSeconds(): void {
    watchedSeconds.value = engine.getEffectiveWatchSeconds();
  }

  function syncRewardReady(): void {
    if (engine.state !== WatchSessionState.TRACKING) {
      rewardReady.value = false;
      return;
    }

    rewardReady.value = orchestrator.evaluateWatchReadiness('reward_unlock').ready;
  }

  // ============================================
  // tick 定时器（周期性驱动区间上报）
  // ============================================

  /**
   * 启动 tick 定时器
   *
   * @description
   * 每秒执行一次 tick：
   * 1. 更新 watchedSeconds + 完播判断
   * 2. 检查是否达到上报间隔，触发区间上报
   */
  function startTick(): void {
    if (tickTimerId !== null) return;

    tickTimerId = globalTimerRegistry.setInterval(
      TimerNamespace.ROOM,
      () => {
        // 仅 TRACKING 状态下执行
        if (engine.state !== WatchSessionState.TRACKING) return;
        if (!courseDetail || !roomConfig || !isMemberRoom()) return;

        tickCount++;

        // BUFFERING 超时保护仅用于回放类模式。
        // 真直播的恢复由页面层 HealthMonitor / 恢复编排接管，避免这里暂停后缺少 PLAYING watcher 恢复入口。
        if (isPlaybackLikeMode()) {
          const playState = playerStore.playState.value;
          if (playState === PlayerStatus.BUFFERING) {
            if (bufferingSince === null) {
              bufferingSince = Date.now();
            } else if (Date.now() - bufferingSince > BUFFERING_TIMEOUT_MS) {
              console.warn('[useLiveWatchSession] BUFFERING 超时（15s），暂停观看计时');
              orchestrator.onPlayerPause();
              bufferingSince = null;
              return;
            }
          } else {
            bufferingSince = null;
          }
        } else {
          bufferingSince = null;
        }

        // 1. 更新 watchedSeconds + 完播判断
        syncWatchedSeconds();
        syncCompletionState();

        // 2. 检查是否达到上报间隔
        const intervalSeconds = engine.getIntervalSeconds();
        const targetInterval = reporter.config.reportIntervalSeconds;
        if (intervalSeconds >= targetInterval) {
          // 异步上报，不阻塞 tick
          reporter.reportInterval(courseDetail, roomConfig).then((reportResult) => {
            if (reportResult.status !== 'uploaded' && debug) {
              console.info('[useLiveWatchSession] tick 区间上报未立即上传:', {
                status: reportResult.status,
                reason: reportResult.reason,
                details: reportResult.details,
              });
            }
          }).catch((err) => {
            console.error('[useLiveWatchSession] tick 区间上报失败:', err);
          });
        }

        // 3. 诊断日志：每 30 秒输出一次进度（不受 debug 控制）
        if (tickCount % 30 === 0) {
          console.info('[useLiveWatchSession] tick 诊断:', {
            已观看: `${watchedSeconds.value}s`,
            区间累计: `${intervalSeconds}s`,
            下次上报: `${targetInterval}s`,
            状态: engine.state
          });
        }
      },
      1000
    );
  }

  /**
   * 停止 tick 定时器
   */
  function stopTick(): void {
    if (tickTimerId !== null) {
      globalTimerRegistry.clearInterval(tickTimerId);
      tickTimerId = null;
    }
  }

  // ============================================
  // 状态变化监听
  // ============================================

  /**
   * 注册 Engine 状态变化回调
   */
  engine.onStateChange((newState, oldState, event, data) => {
    // 更新 watchedSeconds
    watchedSeconds.value = engine.getEffectiveWatchSeconds();

    // 同步 isTracking 状态（供外部 hooks 监听）
    isTracking.value = newState === WatchSessionState.TRACKING;

    // 同步 rewardReady（统一就绪度评估）
    syncRewardReady();

    // 根据状态自动启停 tick 定时器
    if (newState === WatchSessionState.TRACKING) {
      startTick();
    } else if (newState === WatchSessionState.PAUSED || newState === WatchSessionState.FINALIZED) {
      stopTick();
    }

    // 同步观看秒数
    if (newState === WatchSessionState.TRACKING) {
      syncWatchedSeconds();
    }

    // 暂离/结束时同步
    if (newState === WatchSessionState.PAUSED || newState === WatchSessionState.FINALIZED) {
      syncWatchedSeconds();
    }

    // 同步完播状态
    syncCompletionState();
  });

  watch(
    () => [hasConfirmedPlaybackOnce?.value, playerStore.playState.value] as const,
    () => {
      syncRewardReady();
    }
  );

  // ============================================
  // 播放器状态监听（自动触发 Engine 状态变化）
  // ============================================

  /**
   * 监听播放器状态变化
   *
   * 简化策略：明确非播放/重试/错误态暂停计时，短暂 BUFFERING 仍交由超时保护或页面恢复编排处理。
   * - PLAYING → 触发 onPlayerPlay（恢复/首次计时）
   * - ERROR + 需弹窗（FATAL / FORCE_RELOAD）→ 触发 onPlayerError
   * - RETRYING/LOADING/READY/PAUSED/ENDED/IDLE → 暂停计时
   * - ERROR + 可自恢复（IGNORE / RETRY）→ 忽略
   * - BUFFERING → 保持当前计时状态，由上层播放恢复编排决定是否升级为中断
   */
  watch(
    () => playerStore.playState.value,
    (newState) => {
      // FINALIZED 状态不再响应
      if (engine.state === WatchSessionState.FINALIZED) {
        return;
      }

      // ERROR 状态 → 仅需弹窗的错误暂停（与错误弹窗显示条件一致）
      if (newState === PlayerStatus.ERROR) {
        const error = playerStore.error.value;
        if (!error || gate.isFatalError(error) || gate.isForceReloadError(error) || error?.fatal === true) {
          orchestrator.onPlayerError(error || {
            code: 'PLAYER_ERROR',
            message: '播放器进入错误状态',
            fatal: true,
          });
        }
        return;
      }

      if (
        newState === PlayerStatus.RETRYING
        || newState === PlayerStatus.LOADING
        || newState === PlayerStatus.READY
        || newState === PlayerStatus.PAUSED
        || newState === PlayerStatus.ENDED
        || newState === PlayerStatus.IDLE
      ) {
        orchestrator.onPlayerPause();
        return;
      }

      // 真直播场景：不要因为单次 play 事件就进入 TRACKING。
      // 小程序 video + m3u8 在流未真正就绪时，也可能短暂出现 PLAYING / play 事件，
      // 必须等待后续 timeupdate 作为“真正播起来”的确认信号。
      if (!isPlaybackLikeMode()) {
        return;
      }

      // PLAYING 且不在重试中 → 恢复计时
      if (gate.canTrackSignal()) {
        isMediaCompleted.value = false;
        orchestrator.onPlayerPlay();
      }

      // 其他状态（LOADING/IDLE/PAUSED）→ 不做处理，保持当前计时状态
    }
  );

  // ============================================
  // 初始化
  // ============================================

  /**
   * 初始化观看进度管理器
   *
   * @description
   * 从课程详情恢复观看进度，启动生命周期编排。
   */
  function setup(detail: JTLiveCourseDetail, config: JTLiveRoomConfig): void {
    const previousCourseId = String(courseDetail?.id || '');
    const previousVideoId = String(courseDetail?.videoEntityId || '');
    courseDetail = detail;
    roomConfig = config;

    // 诊断日志：记录 setup 时课程关键字段，辅助排查 dealerId 等参数缺失
    try {
      reportAegisEventCustom('jtlive_watch_session_setup', {
        courseId: detail?.courseId || detail?.id,
        courseTplId: detail?.courseTplId,
        dealerId: detail?.dealerId,
        videoId: detail?.videoEntityId,
        shareId: detail?.shareId,
        playType: detail?.playType,
        watchSec: detail?.watchSec,
        isCourseChanged: previousCourseId !== String(detail?.id || ''),
      }, `观看会话初始化：courseId=${detail?.courseId || detail?.id}`);
    } catch (_e) {
      // 静默失败，不影响主流程
    }

    lastKnownPosition = Number(detail.lastPosition || 0);
    hasMarkedWatched = false;
    hasPersistedCompletion = false;
    if (
      previousCourseId !== String(detail.id || '')
      || previousVideoId !== String(detail.videoEntityId || '')
    ) {
      lastForceFlushAt = 0;
      lastAnchorFlushAt = 0;
      lastSuccessfulAnchorFlushKey = '';
    }

    // 清理超过 30 天的旧缓存条目
    pruneExpiredPositions();

    // 初始化编排器
    orchestrator.setup(detail, config);

    // 完全信任接口返回的 watchSec 作为观看计时基线；本地 PlaybackPosition 只用于播放器 seek。
    const serverWatchSec = Math.max(0, Number(detail.watchSec || 0));
    const restoredWatchSec = serverWatchSec;

    if (restoredWatchSec > 0) {
      console.log('[useLiveWatchSession] setup 恢复观看进度基线', {
        courseId: String(detail.id || ''),
        serverWatchSec,
        restoredWatchSec,
      });
      engine.restoreProgress(restoredWatchSec);
      watchedSeconds.value = restoredWatchSec;
    }

    // 同步观看秒数
    syncWatchedSeconds();
    drainReportQueue('watch-session-setup');

    // 同步完播状态
    syncCompletionState();

    // 标记已观看（如果有历史进度）
    if (restoredWatchSec > 0) {
      markAsWatched();
    }

  }

  // ============================================
  // 播放事件处理（手动调用）
  // ============================================

  /**
   * 播放器开始播放
   *
   * @description
   * 由外部调用，触发 orchestrator.onPlayerPlay。
   * 注意：播放器状态变化监听也会自动触发。
   */
  async function handlePlay(): Promise<void> {
    if (!courseDetail || !roomConfig || !isMemberRoom()) {
      console.warn('[useLiveWatchSession] handlePlay 被跳过:', {
        noCourseDetail: !courseDetail,
        noRoomConfig: !roomConfig,
        notMemberRoom: !isMemberRoom()
      });
      return;
    }

    // 真直播场景：不再依赖 timeupdate 确认播放。
    // 统一由页面层的 playableSignal 会话确认 + playState watcher / 恢复编排拉起 TRACKING。
    if (!isPlaybackLikeMode()) {
      return;
    }

    // 初始播放上报（幂等，仅首次播放时上报）
    await reportInitIfNeeded()
    // 防挂机弹窗展示中：await 后实时复查（微任务时序），弹窗未确认前不得拉起 TRACKING
    if (isPlaybackBlockedByPopup?.()) {
      console.log('[useLiveWatchSession] 防挂机弹窗展示中，忽略 play 事件（handlePlay）');
      return;
    }
    isMediaCompleted.value = false;
    orchestrator.onPlayerPlay();
    markAsWatched();
  }

  /**
   * 播放器暂停
   */
  function handlePause(): void {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return;

    orchestrator.onPlayerPause();
  }

  /**
   * 播放器结束
   */
  function handleEnded(): void {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return;

    if (isPlaybackLikeMode()) {
      savePlaybackPosition();
      orchestrator.onPlayerPause();
      syncCompletionState();
      void flush();
      return;
    }

    // 课程结束处理
    orchestrator.onCourseEnded();
  }

  /**
   * 播放器时间更新
   *
   * @description
   * 仅录播/回放模式使用，真直播模式不再消费 timeupdate 作为恢复/确认信号。
   */
  function handleTimeUpdate(currentTime?: number): void {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return;

    // 真直播模式：m3u8 不再依赖 timeupdate。
    if (!isPlaybackLikeMode()) {
      return;
    }

    // 暂停状态下跳过
    if (engine.state !== WatchSessionState.TRACKING) return;

    // 更新最后位置
    const normalizedTime = Math.max(0, Math.floor(Number(currentTime || 0)));
    lastKnownPosition = normalizedTime;

    // 录播/回放模式：播放器位置只用于播放进度恢复，观看统计仍以真实 TRACKING 时间为准。
    const currentEffective = engine.getEffectiveWatchSeconds();
    const driftSeconds = normalizedTime - currentEffective;
    if (driftSeconds > 0 && driftSeconds <= MAX_PLAYBACK_SYNC_DRIFT_SECONDS) {
      engine.syncFromExternal(normalizedTime);

      // 同步观看秒数
      syncWatchedSeconds();

      // 同步完播状态
      syncCompletionState();
    }
  }

  // ============================================
  // 页面生命周期
  // ============================================

  /**
   * 页面隐藏（暂离）
   *
   * @description
   * 触发 orchestrator.onHide：
   * 1. 设置新 generation
   * 2. Engine 进入 PAUSED
   * 3. 保留当前区间累计，恢复后继续按原随机周期上报
   */
  async function pauseForPageHide(): Promise<void> {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return;

    savePlaybackPosition();
    await orchestrator.onHide();
  }

  /**
   * 页面显示（恢复）
   *
   * @description
   * 触发 orchestrator.onShow（三阶段门禁）：
   * 1. generation 检查
   * 2. 状态确认（使用外部预刷新结果或信任本地状态）
   * 3. 播放器检查
   *
   * @param prefetchedStatus 外部已预刷新的课程状态，传给 Orchestrator 复用，避免重复 API 调用
   * @returns 恢复结果，供外层判断课程是否已结束等业务副作用
   */
  async function resumeForPageShow(prefetchedStatus?: CourseStatusEnum): Promise<OrchestratorResumeResult | null> {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return null;

    const result = await orchestrator.onShow(prefetchedStatus);
    drainReportQueue('page-show');
    return result;
  }

  // ============================================
  // 播放器错误/重试事件
  // ============================================

  /**
   * 播放器错误
   *
   * @description
   * 仅「会弹出错误弹窗的错误」才暂停计时：
   * - FATAL 策略（致命错误：解码失败等）
   * - FORCE_RELOAD 策略（强制刷新：bufferSeekOverHole 等）
   * 其他错误（IGNORE/SHIELD/RETRY）由播放器自动恢复，不影响计时。
   */
  function onPlayerError(error: any): void {
    if (!courseDetail || !roomConfig) return;

    // 与错误弹窗显示条件一致：FATAL || FORCE_RELOAD || 显式 fatal 标记
    // 【修复】增加 error?.fatal === true 兜底，确保合成致命错误也能暂停计时
    const needsPause = gate.isFatalError(error) || gate.isForceReloadError(error) || error?.fatal === true;
    if (!needsPause) {
      return;
    }

    orchestrator.onPlayerError(error);
  }

  /**
   * 播放链路进入“非正常播放但仍可能自恢复”的阶段时，静默暂停观看计时。
   *
   * @description
   * 与 onPlayerError 的区别：
   * 1. 不要求错误已经被分类为 fatal / force_reload。
   * 2. 仅将 Engine 从 TRACKING 拉回 PAUSED，避免恢复链路期间继续累计观看时长。
   * 3. 不清空课程状态确认，后续真实播放信号（play / timeupdate）可直接自动恢复计时。
   *
   * 适用场景：
   * - HealthMonitor 进入 RECOVERING / STREAM_PENDING
   * - 页面层基于统一“是否正常播放”判定确认当前不应继续计时
   */
  function pauseForPlaybackInterruption(): void {
    if (!courseDetail || !roomConfig || !isMemberRoom()) return;

    orchestrator.onPlayerPause();
  }

  /**
   * 准备重试（预确认状态）
   *
   * @description
   * 在调用 player.play() 之前调用，预确认状态，
   * 让后续的 play 事件不会被忽略。
   *
   * @see WatchLifecycleOrchestrator.prepareRetry
   */
  function prepareRetry(): void {
    orchestrator.prepareRetry();
  }

  /**
   * 播放器重试成功
   *
   * @description
   * 课程二次确认 + 恢复计时。
   */
  async function onPlayerRetrySuccess(): Promise<WatchResumeResult | null> {
    if (!courseDetail || !roomConfig) return null;

    const result = await orchestrator.onPlayerRetrySuccess();
    if (result.resumed) {
      void reportInitIfNeeded();
      drainReportQueue('retry-success');
    }
    return result;
  }

  // ============================================
  // 课程结束判断
  // ============================================

  /**
   * 判断课程是否已结束
   */
  function isCourseAlreadyEnded(): boolean {
    if (!courseDetail?.playEndTime) return false;
    const endTimestamp = new Date(courseDetail.playEndTime.replace(' ', 'T')).getTime();
    return endTimestamp > 0 && getDateAfterCalibration().getTime() >= endTimestamp;
  }

  // ============================================
  // 生命周期管理
  // ============================================

  /**
   * 刷新观看进度（强制网络上报）
   *
   * @description
   * 强制网络上报当前观看进度。
   * 用于奖励领取前确保服务端有最新观看时长数据。
   * 使用 forceReportProgress 跳过状态/间隔/阈值检查，确保上报执行。
   * 上报失败不阻断后续流程（降级继续）。
   *
   * @param extraSeconds 锚点补偿虚拟时长（完播奖励前5秒触发时传300）
   */
  async function flush(extraSeconds = 0): Promise<boolean> {
    // 强制网络上报当前观看进度。
    // 注意：该方法会推进”已上报基线”，因此适合退出前兜底/奖励前同步等终态或准终态场景；
    // 若用于普通短暂前后台切换，会打断原本的随机上报间隔连续性。
    const isAnchorFlush = extraSeconds > 0;
    const canFlush = isAnchorFlush
      ? canForceFlushAnchorProgress(courseDetail, roomConfig)
      : canForceFlushProgress(courseDetail, roomConfig);

    if (canFlush) {
      const now = Date.now();
      const anchorFlushKey = isAnchorFlush
        ? [
            courseDetail?.id,
            courseDetail?.videoEntityId,
            Math.floor(extraSeconds),
          ].map((item) => String(item || '')).join('|')
        : '';
      if (isAnchorFlush && anchorFlushKey && lastSuccessfulAnchorFlushKey === anchorFlushKey) {
        console.info('[useLiveWatchSession] flush 跳过：锚点补偿已成功上报过', {
          courseId: String(courseDetail?.id || ''),
          videoEntityId: String(courseDetail?.videoEntityId || ''),
          extraSeconds,
        });
        syncWatchedSeconds();
        return false;
      }

      const pendingDurationSeconds = engine.getIntervalSeconds();
      if (pendingDurationSeconds <= 0 && !isAnchorFlush) {
        console.info('[useLiveWatchSession] flush 跳过：无新增观看增量', {
          courseId: String(courseDetail?.id || ''),
          extraSeconds,
          effectiveWatchSeconds: engine.getEffectiveWatchSeconds(),
        });
        syncWatchedSeconds();
        return false;
      }

      const cooldownMs = isAnchorFlush ? 30000 : 5000;
      const lastFlushAt = isAnchorFlush ? lastAnchorFlushAt : lastForceFlushAt;
      if (now - lastFlushAt < cooldownMs) {
        console.warn('[useLiveWatchSession] flush 冷却中，跳过重复强制上报:', {
          courseId: String(courseDetail?.id || ''),
          extraSeconds,
          elapsedMs: now - lastFlushAt,
          cooldownMs,
        });
        syncWatchedSeconds();
        return false;
      }

      try {
        await reportInitIfNeeded();
        const ewBefore = engine.getEffectiveWatchSeconds();
        const lastReportedBefore = engine.data.lastReportedEffectiveSeconds;
        const reported = await reporter.forceReportProgress(courseDetail, roomConfig, extraSeconds);
        if (reported) {
          if (isAnchorFlush) {
            lastAnchorFlushAt = now;
            lastSuccessfulAnchorFlushKey = anchorFlushKey;
          } else {
            lastForceFlushAt = now;
          }
          reportWatchReport({
            reportType: 'flush',
            courseTplId: String(courseDetail?.courseTplId || ''),
            startSeconds: lastReportedBefore,
            endSeconds: ewBefore,
            durationTime: ewBefore - lastReportedBefore,
            isRetry: false,
            result: 'success',
          });
        }
        syncWatchedSeconds();
        return reported;
      } catch (err) {
        const ewBefore = engine.getEffectiveWatchSeconds();
        const lastReportedBefore = engine.data.lastReportedEffectiveSeconds;
        reportWatchReport({
          reportType: 'flush',
          courseTplId: String(courseDetail?.courseTplId || ''),
          startSeconds: lastReportedBefore,
          endSeconds: ewBefore,
          durationTime: ewBefore - lastReportedBefore,
          isRetry: false,
          result: 'fail',
          failReason: err instanceof Error ? err.message : String(err),
        });
        console.warn('[useLiveWatchSession] flush 进度上报失败，降级继续:', err);
        return false;
      }
    } else if (courseDetail && roomConfig && isMemberRoom()) {
      console.warn('[useLiveWatchSession] flush 跳过进度上报：播放尚未稳定确认或有效观看不足', {
        courseId: String(courseDetail.id || ''),
        playType: courseDetail.playType,
        hasLivePlayback: courseDetail.hasLivePlayback,
        effectiveWatchSeconds: engine.getEffectiveWatchSeconds(),
        hasConfirmedPlaybackOnce: hasStablePlaybackConfirmation(),
        isAnchorFlush,
        engineState: engine.state,
      });
    }
    // 同步观看秒数
    syncWatchedSeconds();
    return false;
  }

  function drainReportQueue(reason = 'manual'): void {
    // 页面层只做“主动捞一次”的轻量协调；失败任务的持续重试由 WatchReporter 的独立 worker 接管。
    void reporter.drainDueTasks({ limit: 3, reason });
  }

  /**
   * 清理资源
   *
   * @description
   * 触发 orchestrator.cleanup：
   * 1. 使 generation 失效
   * 2. 执行最终上报
   * 3. 重置 Engine 和 Reporter
   */
  async function cleanup(): Promise<void> {
    savePlaybackPosition();
    stopTick();
    tickCount = 0;
    bufferingSince = null;
    await orchestrator.cleanup();

    // 清空内部状态
    courseDetail = null;
    roomConfig = null;
    hasMarkedWatched = false;
    hasPersistedCompletion = false;
    lastKnownPosition = 0;
    lastForceFlushAt = 0;
    lastAnchorFlushAt = 0;
    lastSuccessfulAnchorFlushKey = '';
    watchedSeconds.value = 0;
    isMediaCompleted.value = false;
    isTracking.value = false;
    rewardReady.value = false;
  }

  /**
   * 重置状态
   */
  function reset(): void {
    stopTick();
    tickCount = 0;
    engine.reset();
    reporter.reset();

    courseDetail = null;
    roomConfig = null;
    watchedSeconds.value = 0;
    isMediaCompleted.value = false;
    isTracking.value = false;
    rewardReady.value = false;
    hasMarkedWatched = false;
    hasPersistedCompletion = false;
    lastKnownPosition = 0;
    lastForceFlushAt = 0;
    lastAnchorFlushAt = 0;
    lastSuccessfulAnchorFlushKey = '';
  }

  // ============================================
  // 调试信息
  // ============================================

  /**
   * 获取调试信息
   */
  function getDebugInfo(): {
    engine: ReturnType<WatchSessionEngine['getDebugInfo']>;
    gate: ReturnType<PlayerWatchGate['getDebugInfo']>;
    orchestrator: ReturnType<WatchLifecycleOrchestrator['getDebugInfo']>;
    reportQueue: ReturnType<WatchReporter['getQueueDebugInfo']>;
    courseDetail: JTLiveCourseDetail | null;
    roomConfig: JTLiveRoomConfig | null;
  } {
    return {
      engine: engine.getDebugInfo(),
      gate: gate.getDebugInfo(),
      orchestrator: orchestrator.getDebugInfo(),
      reportQueue: reporter.getQueueDebugInfo(),
      courseDetail,
      roomConfig
    };
  }

  // ============================================
  // v2.2.0 新增：播放状态变化监听
  // ============================================

  /**
   * 监听 playState 变化，当播放器进入 PLAYING 状态时自动触发观看计时
   *
   * @description
   * 解决问题：真直播场景下，handlePlay 不直接启动 TRACKING，依赖 timeupdate 确认。
   * 但如果播放器快速从 loading 进入 playing，timeupdate 可能错过这个时机。
   * 通过监听 playState 变化，确保播放器进入 PLAYING 状态时能正确触发观看计时。
   *
   * ✅ v2.2.1 新增：首播确认检查
   * 防止播放器短暂进入 PLAYING 就触发计时，需要等待首播确认后再启动。
   *
   * 触发条件：
   * 1. 真直播模式（非录播/回放）
   * 2. Engine 状态不是 TRACKING
   * 3. Gate 检查通过（playState === PLAYING）
   * 4. courseDetail 和 roomConfig 已设置
   * 5. 是学员房间
   * 6. ✅ v2.2.1 新增：首播已确认（hasConfirmedPlaybackOnce 为 true 或未配置）
   */
  watch(
    () => playerStore.playState.value,
    (newState, oldState) => {
      // 仅在真直播模式下处理
      if (isPlaybackLikeMode()) return;

      // 仅在进入 PLAYING 状态时触发
      if (newState !== PlayerStatus.PLAYING) return;

      // 仅在 Engine 未进入 TRACKING 状态时触发
      if (engine.state === WatchSessionState.TRACKING) return;

      // 检查前置条件
      if (!courseDetail || !roomConfig || !isMemberRoom()) return;

      // Gate 检查（canTrackSignal 需要 playState === PLAYING，此时已满足）
      if (!gate.canTrackSignal()) return;

      // 统一就绪度评估：start_tracking
      const readiness = orchestrator.evaluateWatchReadiness('start_tracking');
      if (!readiness.ready) {
        // 评估拒绝时，检查是否可通过自动确认恢复（播放器错误后自恢复场景）
        const canAutoConfirmRecovery = canAutoConfirmPlaybackRecovery();
        if (readiness.reason === 'playback_not_confirmed' && canAutoConfirmRecovery) {
          // 自动确认恢复有副作用（prepareRetry），需单独调用
          orchestrator.prepareRetry();
        } else {
          console.warn('[useLiveWatchSession] 真直播 PLAYING 但就绪度评估未通过', {
            reason: readiness.reason,
            oldState,
            newState,
            engineState: engine.state,
            details: readiness.details,
          });
          return;
        }
      }

      console.log('[useLiveWatchSession] playState 变化为 PLAYING，自动触发观看计时', {
        oldState,
        newState,
        engineState: engine.state,
        hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce?.value ?? 'N/A'
      });

      // 仅播放器错误后的自恢复允许自动确认，避免绕过 page-show / 课程结束等状态复核。
      if (canAutoConfirmPlaybackRecovery()) {
        orchestrator.prepareRetry();
      }

      // 触发观看计时
      void reportInitIfNeeded().finally(() => {
        // 防挂机弹窗展示中：finally 微任务实时复查（切后台回前台拉流自恢复场景），
        // 弹窗未确认前不得把 Engine 拉回 TRACKING（锚点投递保持暂停）
        if (isPlaybackBlockedByPopup?.()) {
          console.log('[useLiveWatchSession] 防挂机弹窗展示中，忽略 play 事件（playState watcher）');
          return;
        }
        isMediaCompleted.value = false;
        orchestrator.onPlayerPlay();
        markAsWatched();
      });
    }
  );

  // ============================================
  // 生命周期钩子
  // ============================================

  onUnmounted(() => {
    stopTick();
    // 注意：不自动调用 cleanup，由外部控制
  });

  // ============================================
  // 返回值
  // ============================================

  return {
    // 响应式状态
    watchedSeconds,
    isMediaCompleted,
    isTracking,
    rewardReady,

    // 初始化
    setup,

    // 播放事件
    handlePlay,
    handlePause,
    handleEnded,
    handleTimeUpdate,

    // 页面生命周期
    pauseForPageHide,
    resumeForPageShow,

    // 播放器错误/重试
    onPlayerError,
    pauseForPlaybackInterruption,
    prepareRetry, // ✅ 新增：准备重试（预确认状态）
    onPlayerRetrySuccess,

    // 课程结束判断
    isCourseAlreadyEnded,

    // 生命周期管理
    flush,
    drainReportQueue,
    cleanup,
    reset,

    // 调试
    getDebugInfo,

    // 内部实例（供外部高级使用）
    engine,
    gate,
    reporter,
    orchestrator
  };
}
