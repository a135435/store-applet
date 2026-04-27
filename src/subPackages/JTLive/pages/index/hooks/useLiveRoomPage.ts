/**
 * @module pages/index/hooks/useLiveRoomPage
 * @description 直播页面级组合 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 页面级编排层，负责拼装三类页面级能力：
 * 1. 初始化总控（useLiveInit）：媒体源加载、IM 连接、观看进度
 * 2. 房间特性装配（useLiveRoomFeatures）：红包、优惠券、商品、完播奖励
 * 3. UI 状态管理（useLiveRoomUI）：播放器状态、评论输入、状态展示
 * 4. 错误辅助（usePlayerRetry）：错误去抖、致命错误追踪
 *
 * @features
 * - 播放进度恢复：录播课程自动跳转到上次观看位置
 * - 无感回放切换：直播流结束/断流时自动切换到回放源
 * - 错误兜底：播放器错误时尝试回放接管，避免停留在错误态
 * - 循环模式处理：直播循环模式下特殊处理进度计算
 * - 页面会话管理：页面隐藏/显示时的播放器暂停/恢复
 * - 错误去抖动：防止重复 Toast
 * - 致命错误追踪：连续致命错误自动停止播放器
 * - 播放器恢复依赖页面层策略编排与播放组件能力：BasePlayer 负责直播链路，Mp4PlaybackPlayer 负责 mp4 回放链路
 *
 * @example
 * ```typescript
 * const page = useLiveRoomPage()
 * provideLiveRoomPageContext(page)
 * ```
 */

import { computed, nextTick, onScopeDispose, ref, watch } from 'vue';
import { PlayerType, PlayerStatus, type PlayerError } from '@/subPackages/JTLive/modules/player/types';
import {
  resolvePlayerType,
  isPlaybackLikeMode,
  isTrueLiveMode
} from '@/subPackages/JTLive/modules/player/utils/resolvePlayerType';
import { createPlaybackStrategy } from '@/subPackages/JTLive/modules/player/strategies/createPlaybackStrategy';
import {
  PlaybackResumeChecker,
  createPlaybackResumeChecker,
  type ResumeCheckerDependencies,
  type ResumeCheckResult,
  type ResumeCheckOptions
} from '@/subPackages/JTLive/modules/player/checker';
import type {
  PlaybackHealthErrorStrategy,
  PlaybackRecoveryAction,
  PlaybackRetryMode,
  PlaybackSignalType
} from '@/subPackages/JTLive/modules/player/strategies/types';
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry';
import {
  IOSMutedRecoveryManager,
  createIOSMutedRecovery
} from '@/subPackages/JTLive/modules/player/services/ios-muted-recovery';
import {
  usePlayerErrorHandler,
  type ErrorContext,
  type ErrorHandlingResult,
  type PlaybackRuntimeProfile,
  type PlayerOverlayMode
} from '@/subPackages/JTLive/modules/player/usePlayerErrorHandler';
import {
  PlayerHealthMonitor,
  HealthState,
  type SilentRetrySnapshot
} from '@/subPackages/JTLive/modules/player/PlayerHealthMonitor';
import { M3u8ActiveProbeRecovery } from '@/subPackages/JTLive/modules/player/services/M3u8ActiveProbeRecovery';
import {
  resolveM3u8LiveRuntimeState,
  type M3u8LiveRuntimeEvent,
  type M3u8LiveRuntimeState
} from '@/subPackages/JTLive/modules/player/services/M3u8LiveRuntimeState';
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration';
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course';
import {
  InterruptionSource,
  ResumeReason,
  PlaybackGuardScene,
  WatchSessionPauseSemantic,
  ResumeScene,
  RESUME_TO_PAUSE_SOURCE_MAP,
  MANAGED_PLAYBACK_PAUSE_INTERRUPTTION_SOURCES,
} from '@/subPackages/JTLive/types/resume';
import {
  DEFAULT_PLAYBACK_GUARD_WINDOW_MS,
  STABLE_PLAYBACK_WINDOW_MS,
  HEALTH_RECOVERY_WINDOW_MS,
  INIT_CONFIRMED_WINDOW_MS,
  LIVE_STABLE_RECOVERY_MS,
  SESSION_TIMEOUT_MS,
  SESSION_TIMEOUT_RETRY_MS,
  REAL_DEVICE_FIRST_PLAY_WINDOW_MS,
  REAL_DEVICE_STABLE_WINDOW_MS,
  REAL_DEVICE_RECOVERY_WINDOW_MS,
  REAL_DEVICE_HEALTH_MONITOR_WINDOW_MS,
  REAL_DEVICE_DEFAULT_WINDOW_MS,
  HEALTH_MONITOR_SIGNAL_GRACE_MS,
  ACTIVE_SOURCE_PROBE_TIMEOUT_MS,
  ACTIVE_SOURCE_PROBE_OBSERVE_MS,
  ACTIVE_SOURCE_PROBE_RECOVERY_MS,
  PLAYBACK_STATUS_NORMAL_LOG_THROTTLE_MS,
  PLAYBACK_STATUS_ABNORMAL_LOG_THROTTLE_MS,
  PLAYBACK_EVENT_DEBUG_THROTTLE_MS,
  HEALTH_MONITOR_DEBUG_THROTTLE_MS,
  UNEXPECTED_PAUSE_RECOVERY_SIGNAL_MAX_AGE_MS,
  UNEXPECTED_PAUSE_RECOVERY_COOLDOWN_MS,
  INITIAL_PENDING_POLLING_GRACE_MS,
} from '@/subPackages/JTLive/constants/timing';
import { useLiveInit } from './useLiveInit';
import { useLiveRoomFeatures } from './useLiveRoomFeatures';
import { useLiveRoomPageSession } from './useLiveRoomPageSession';
import { useLiveRoomUI } from './useLiveRoomUI';
import type {
  ResumeCheckCode,
  ResumeCheckScene
} from '@/subPackages/JTLive/modules/watch';
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store';
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry';
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter';
import { getPlatform } from '@/subPackages/JTLive/core/utils/env';
import { globalBus } from '@/subPackages/JTLive/core/event/bus';
import { LiveEvents, type PlayerSilentRetryEventPayload } from '@/subPackages/JTLive/core/event/types';

/**
 * 播放地址转换：FLV → M3U8
 * @description 小程序 live-player 不支持 FLV，需转换为 M3U8
 */
function normalizePlaybackSrc(src: string): string {
  if (!src) return src;
  return src.replace(/\.flv(?=([?#]|$))/i, '.m3u8');
}

export function useLiveRoomPage() {
  // ✅ 时间校准工具（用于录播/伪直播进度同步和直播时间校准）
  const { getDateAfterCalibration } = useLocalTimeCalibration();

  const {
    initStatus,
    errorMessage,
    liveInfo,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    courseStatus,
    businessMessage,
    isCourseEnded,
    switchToLivePlayback,
    initialize,
    cleanup,
    sendComment,
    onlineCount,
    watchedSeconds,
    isMediaCompleted,
    isTracking,
    flushWatchSession,
    playerBridge,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    markCourseEnded,
    handlePlayerTimeUpdate,
    pauseForPageHide,
    resumeForPageShow,
    handlePlayerErrorForWatchSession,
    pauseWatchSessionForPlaybackInterruption,
    handlePlayerRetrySuccessForWatchSession,
    prepareRetryForWatchSession, // ✅ 新增：准备重试（预确认状态）
    resumeWatchSessionForPageShow, // ✅ 页面恢复时统一恢复 watch session
    handleCountdownFinished
  } = useLiveInit({
    getWatchExternalResumeCheckResult: (scene: ResumeCheckScene) => {
      // ✅ Phase 3：使用统一恢复检查器
      // watch session / gate 不再自行猜测当前恢复上下文，直接消费 checker 结果。
      const result = resumeChecker.check(scene, { windowMs: 5000 });
      return {
        canResume: result.canResume,
        code: result.code,
        scene: result.scene,
        reason: result.reason || (result.canResume ? 'checker-allowed' : 'checker-blocked')
      };
    }
  });

  const features = useLiveRoomFeatures({
    courseStatus,
    isCourseEnded,
    watchedSeconds,
    isMediaCompleted,
    isTracking,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress: flushWatchSession,
    sendComment
  });

  // ============================================
  // ✅ 播放器状态变量（提前定义，供 UI 初始化使用）
  // ============================================

  // ✅ 播放器 Store（用于刷新时更新播放地址）
  const playerStore = usePlayerStore();

  // ✅ 播放器组件重建 key（刷新按钮点击时更新，触发 BasePlayer 组件重新挂载）
  const playerKey = ref(0);
  const pendingPlayerErrorMessage = ref('');
  const pendingRecoveryAction = ref<PlaybackRecoveryAction | null>(null);
  const hasConfirmedPlaybackOnce = ref(false);
  const initialPendingPollingGraceUntil = ref(0);

  // ✅ v2.0.0 新增：画面显示追踪（用于检测"声音有画面无"情况）
  // loadedmetadata 事件表示视频元数据已加载，画面帧已准备好渲染
  const hasVideoFrame = ref(false);

  // ============================================
  // ✅ UI 状态管理（需要先初始化，供 errorHandler 使用）
  // ============================================

  const ui = useLiveRoomUI({
    courseStatus,
    isCourseEnded,
    businessMessage,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    sendComment,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    handlePlayerTimeUpdate,
    // 业务层传递：稳定播放判定（观看时长/奖励恢复）
    shouldHandlePlayerTimeUpdate: () => isStableNormalPlayback(3000),
    // 状态纠正门禁：区分首播阶段与错误恢复窗口
    shouldCorrectStateByTimeUpdate: () => {
      // 首播阶段（尚未达到 confirmed）：允许纠正状态，帮助 init 会话确认成功
      if (!hasConfirmedPlaybackOnce.value) {
        return true;
      }

      const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);

      // 错误恢复窗口内必须先等 HealthMonitor 回到 HEALTHY，
      // 避免单个残留 timeupdate 把 loading/error 过早纠正成 playing。
      if (healthMonitor.state.value !== HealthState.HEALTHY) {
        return false;
      }

      // 中断恢复后至少经过稳定窗口，才允许 timeupdate 把 UI 状态纠正成 PLAYING。
      // 这里故意不直接依赖 isStableNormalPlayback()：
      // live/m3u8 场景下它要求 playState 已经是 PLAYING，若这里也要求它会形成自锁。
      if (lastPlaybackInterruptionAt > 0) {
        return playbackGuard.isActive && Date.now() - lastPlaybackInterruptionAt >= LIVE_STABLE_RECOVERY_MS;
      }

      // 非恢复窗口：保持原有“有持续播放信号即可纠正”的宽松策略，
      // 继续兜住 mp-weixin video 未派发 play 但实际已在播的场景。
      return playbackGuard.isActive;
    },
    onCountdownFinished: handleCountdownFinished
  });

  // ============================================
  // ✅ 播放器错误辅助（手动重试改进）
  // ============================================

  // ✅ 播放器错误辅助 Hook
  // - ErrorDebouncer：错误去抖（3秒内相同错误不重复显示）
  // - FatalErrorTracker：连续致命错误追踪
  const playerRetry = usePlayerRetry();

  // ✅ 真机静音恢复管理器
  // iOS 自动播放政策：静音状态下允许自动播放
  // 重试时临时静音，播放恢复后自动取消静音
  // ✅ 真机放宽：m3u8 直播场景下 playState 可能卡在 LOADING，
  // 但播放器实际已开始播放，需要在此处也放宽判定
  const realDeviceIsPlaying = computed(() => {
    const playState = playerStore.playState;
    if (playState === PlayerStatus.PLAYING) return true;

    // 真机 m3u8 直播放宽：LOADING 状态 + initialized + playableSignal 存在也视为播放
    // 安全约束：排除 ERROR 状态
    const platform = PlatformAdapter.getPlatform();
    const isRealDevice = platform.isIOS || platform.isAndroid;
    const isError = playState === PlayerStatus.ERROR;
    if (isRealDevice && !isError && playbackStrategy.value.kind === 'mp-live-m3u8') {
      if (playState === PlayerStatus.LOADING && playerStore.initialized) {
        const lastPlayableSignalAge =
          lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;
        return lastPlayableSignalAge <= getRelaxedPlayableSignalWindow();
      }
    }

    return false;
  });
  const iosMutedRecovery = createIOSMutedRecovery({
    playerBridge,
    isPlaying: realDeviceIsPlaying,
    onRestored: () => {
      console.log('[useLiveRoomPage] 真机临时静音已自动恢复');
    },
    onRestoreFailed: (error) => {
      console.warn('[useLiveRoomPage] 静音恢复失败:', error.message);
    }
  });

  // ✅ 错误处理器（上下文感知版）
  const errorHandler = usePlayerErrorHandler({
    isInConfirmPeriod: computed(() => false)
  });

  // ✅ 真机放宽窗口配置已迁移至 constants/timing.ts
  // 以下常量从导入获取，无需本地定义：
  // - REAL_DEVICE_FIRST_PLAY_WINDOW_MS (30000)
  // - REAL_DEVICE_STABLE_WINDOW_MS (15000)
  // - REAL_DEVICE_RECOVERY_WINDOW_MS (25000)
  // - REAL_DEVICE_HEALTH_MONITOR_WINDOW_MS (25000)
  // - REAL_DEVICE_DEFAULT_WINDOW_MS (20000)

  function isRealDeviceMiniProgramM3u8Live(): boolean {
    const platform = PlatformAdapter.getPlatform();
    const isRealDevice = platform.isIOS || platform.isAndroid;

    return (
      isRealDevice &&
      getPlatform() === 'mp-weixin' &&
      resolvedPlayerType.value === PlayerType.VIDEO &&
      playbackStrategy.value.kind === 'mp-live-m3u8'
    );
  }

  function getRelaxedPlayableSignalWindow(options?: { forHealthMonitor?: boolean }): number {
    // 非 true-live m3u8 场景：使用默认窗口
    if (!isRealDeviceMiniProgramM3u8Live()) {
      return REAL_DEVICE_DEFAULT_WINDOW_MS;
    }

    // HealthMonitor 专用：使用最宽容的窗口
    if (options?.forHealthMonitor) {
      return REAL_DEVICE_HEALTH_MONITOR_WINDOW_MS;
    }

    // ✅ 根据播放阶段动态调整窗口
    const isConfirmed = hasConfirmedPlaybackOnce.value;
    const healthState = healthMonitor.state.value;
    const isRecoveryPhase =
      healthState === HealthState.DEGRADED ||
      healthState === HealthState.RECOVERING ||
      healthState === HealthState.FATAL ||
      healthState === HealthState.STREAM_PENDING;

    // 首播阶段（未确认）：给予最长等待时间
    if (!isConfirmed) {
      return REAL_DEVICE_FIRST_PLAY_WINDOW_MS;
    }

    // 恢复阶段：中等窗口
    if (isRecoveryPhase) {
      return REAL_DEVICE_RECOVERY_WINDOW_MS;
    }

    // 稳定阶段（已确认 + HEALTHY）：较快检测异常
    return REAL_DEVICE_STABLE_WINDOW_MS;
  }

  /**
   * HealthMonitor 观测窗口放宽值。
   *
   * @description
   * mp-weixin `video + m3u8` 真直播场景下，timeupdate / playable 信号存在一定抖动：
   * - 自动重试刚恢复后，下一次真实播放信号未必稳定落在 5s 健康哨兵窗口内；
   * - 若直接使用严格窗口，容易出现“recovering -> healthy 后又立刻被 watchdog 打回 degraded”。
   *
   * 这里不改业务层统一播放判定本身，只在 HealthMonitor 消费这套判定时补一个保守缓冲，
   * 让健康状态机对瞬态信号抖动更宽容，避免重复误触发恢复链路。
   *
   * 相关常量已迁移至 constants/timing.ts：
   * - HEALTH_MONITOR_SIGNAL_GRACE_MS
   * - ACTIVE_SOURCE_PROBE_TIMEOUT_MS
   * - ACTIVE_SOURCE_PROBE_OBSERVE_MS
   * - ACTIVE_SOURCE_PROBE_RECOVERY_MS
   */
  function getHealthMonitorDecisionWindow(windowMs: number): number {
    const runtimeProfile = getPlaybackRuntimeProfile();
    if (runtimeProfile.playerKind === 'video' && runtimeProfile.streamFormat === 'm3u8' && runtimeProfile.isLive) {
      return windowMs + HEALTH_MONITOR_SIGNAL_GRACE_MS;
    }

    return windowMs;
  }

  type PlayerTelemetryBase = Pick<PlayerSilentRetryEventPayload, 'platform' | 'playerKind' | 'streamFormat'>;

  // ✅ 重试计数器（用于 URL 缓存清除，借鉴 RoomPlayer）
  // 每次手动刷新时增加，生成带唯一时间戳的 URL 强制清除播放器缓存
  const retryKey = ref(0);
  const m3u8LiveRuntimeState = ref<M3u8LiveRuntimeState>('idle');
  const m3u8LiveRuntimeReason = ref('initial');

  // ==================== 播放器会话验证 ====================
  // 会话超时常量已迁移至 constants/timing.ts：SESSION_TIMEOUT_MS / SESSION_TIMEOUT_RETRY_MS

  // ==================== 统一恢复检查器（Phase 3 实现） ====================
  // ✅ PlaybackResumeChecker：统一恢复检查入口，策略感知，避免页面层硬编码分支
  // 参考 docs/13-watch-session-minimal-refactor-plan.md §7.2 设计
  const resumeChecker = createPlaybackResumeChecker({
    // 播放策略类型
    getStrategyKind: () => playbackStrategy.value.kind,
    // 播放器状态
    getPlayState: () => playerStore.playState,
    // 健康状态
    getHealthState: () => healthMonitor.state.value,
    // 活跃判定
    isPlaybackActive: (ms) => isPlaybackActiveByDecision(ms),
    // 确认判定
    isPlaybackConfirmed: (ms) => isPlaybackConfirmedByDecision(ms),
    // playableSignal 年龄
    getLastPlayableAge: () => lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity,
    // strongSignal 年龄（mp4 场景）
    getLastStrongAge: () => Infinity, // m3u8 直播无 strongSignal 概念
    // 放宽信号窗口
    getRelaxedPlayableSignalWindow: (opts) => getRelaxedPlayableSignalWindow(opts),
    // 真机 m3u8 直播检查
    isRealDeviceM3u8Live: () => {
      const platform = PlatformAdapter.getPlatform();
      const isRealDevice = platform.isIOS || platform.isAndroid;
      return isRealDevice && playbackStrategy.value.kind === 'mp-live-m3u8';
    },
    // 首播确认
    hasConfirmedPlaybackOnce: () => hasConfirmedPlaybackOnce.value,
    // 追踪状态
    isTracking: () => isTracking.value,
    // generation（使用播放会话 ID 作为版本号）
    getGeneration: () => activePlaybackSessionId,
    // 活跃中断源数量
    getActiveInterruptionCount: () => activeInterruptionSources.size,
    // 错误弹层显示
    hasErrorOverlayShown: () => hasErrorOverlayShown.value,
    // probe 验证
    probeSource: async () => {
      if (!shouldUseActiveSourceProbe()) return true;
      return await runActiveSourceProbe('resume-checker');
    },
    // probe 失败原因（简化实现）
    getLastProbeFailureMessage: () => undefined,
    // 课程结束
    isCourseEnded: () => isCourseEnded.value,
  });

  // ==================== 播放器健康状态机（替代 5 套分散机制） ====================
  // ✅ HealthMonitor 统一管理：DEGRADED观察、RECOVERING重试、STREAM_PENDING轮询、FATAL兜底、HEALTHY哨兵
  // 自动恢复阶段保持静默，仅在自动重试彻底耗尽后才展示弹层
  const healthMonitor = new PlayerHealthMonitor({
    onShowErrorOverlay: () => {
      showErrorOverlayAndPausePlayer(pendingPlayerErrorMessage.value, {
        skipWatchSessionPause: true,
        reportUserVisibleFatal: false
      });
    },
    onHideErrorOverlay: () => {
      hideErrorOverlay({
        skipHealthReset: true,
        preserveBackgroundRetrySnapshot: shouldPreserveBackgroundRetrySnapshot()
      });
    },
    onShowRecovery: () => {
      updateM3u8LiveRuntimeState('recovering', 'health-monitor-show-recovery');
    },
    onHideRecovery: () => {},
    // ✅ v2.1.0 修复：STREAM_PENDING 状态需要显示"等待推流"弹窗，而不是一直 loading
    onShowStreamPending: () => {
      updateM3u8LiveRuntimeState('stream-pending', 'health-monitor-show-stream-pending');
      // 隐藏 loading（用户看到弹窗而非 loading）
      hideLoading();
      presentPlayerOverlay('stream_pending', '等待直播流准备就绪...');
      console.log('[useLiveRoomPage] STREAM_PENDING: 显示等待推流弹窗');
    },
    onHideStreamPending: () => {
      // 仅清理 UI 弹窗与文案，不重置播放状态，避免打断已经恢复中的播放器。
      clearOverlayMessageState();
      clearLegacyPlayerOverlay({ skipPlayStateReset: true });
      console.log('[useLiveRoomPage] STREAM_PENDING 结束: 隐藏等待推流弹窗');
    },
    onRetryPlay: () => executeAutoRetryAction(),
    onFatalStop: () => playerRetry.fatalErrorTracker.forceStop(),
    // 统一从播放判定入口取值，避免 HealthMonitor 再单独拼接底层活跃/确认条件。
    // HealthMonitor 仍然复用统一播放判定，只是在 mp-weixin m3u8 直播场景下
    // 给健康哨兵/恢复确认补一个更保守的观测缓冲，避免恢复后立刻被再次误判。
    isPlaybackActive: (ms: number) =>
      isPlaybackActiveByDecision(getHealthMonitorDecisionWindow(ms), { forHealthMonitor: true }),
    isPlaybackConfirmed: (ms: number) =>
      isPlaybackConfirmedByDecision(getHealthMonitorDecisionWindow(ms), { forHealthMonitor: true }),
    // ✅ v2.1.5 新增：策略感知恢复
    getStrategyKind: () => playbackStrategy.value.kind,
    // ✅ v2.1.5 新增：probe 验证（用于信号可疑时的补充判断）
    probeSourceForRecovery: async () => {
      if (!shouldUseActiveSourceProbe()) {
        return true; // 非 m3u8 策略，跳过 probe
      }
      return await runActiveSourceProbe('health-monitor-recovery');
    },
    getPlaybackDebugSnapshot: () => buildPlaybackDebugSnapshot(),
    shouldDeferRecovery: () => shouldDeferHealthMonitorRecovery(),
    // ✅ watchdog 定时器延迟必须 >= isPlaybackActive 检查窗口（含 grace）
    // 否则定时器会在信号窗口过期前触发，导致误判"无播放信号"
    getWatchdogDelay: () => {
      const baseDelay = 5000 + 1000; // HEALTH_WATCHDOG_MS + RECOVERY_ACTIVE_MS
      const runtimeProfile = getPlaybackRuntimeProfile();
      if (runtimeProfile.playerKind === 'video' && runtimeProfile.streamFormat === 'm3u8' && runtimeProfile.isLive) {
        // m3u8 直播场景：加上 grace，确保定时器 >= 检查窗口
        return baseDelay + HEALTH_MONITOR_SIGNAL_GRACE_MS;
      }
      return baseDelay;
    },
    onSilentRetryStart: (snapshot) => {
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_START, snapshot);
    },
    onSilentRetryAttempt: (snapshot) => {
      updateM3u8LiveRuntimeState('retry-start', `silent-retry-attempt:${snapshot.phase}:${snapshot.attempt}`);
      if (snapshot.phase !== 'recovering') {
        return;
      }

      hideLoading();
      if (activeInterruptionSources.delete(InterruptionSource.PlayerError)) {
        console.log('[useLiveRoomPage] 自动静默重试开始：清理遗留 player-error 中断源');
      }
      if (!hasErrorOverlayShown.value) {
        console.warn('[useLiveRoomPage] 自动静默重试开始：取消 loading，展示错误弹窗', {
          attempt: snapshot.attempt,
          maxAttempts: snapshot.maxAttempts
        });
        showRecoveringOverlay();
      }
    },
    onSilentRetrySuccess: (snapshot) => {
      playerRetry.fatalErrorTracker.reset();
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_SUCCESS, snapshot);
      resumePlaybackActivitiesAfterHealthy('silent-retry-success');
    },
    onSilentRetryExhausted: (snapshot) => {
      updateM3u8LiveRuntimeState('fatal', `silent-retry-exhausted:${snapshot.phase}`);
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_EXHAUSTED, snapshot);
    },
    onFatalOverlayVisible: (snapshot) => {
      updateM3u8LiveRuntimeState('fatal', `fatal-overlay:${snapshot?.phase || 'unknown'}`);
      emitUserVisibleFatalEvent(playerErrorMessage.value || pendingPlayerErrorMessage.value, snapshot);
    },
    onRecoveredToHealthy: (fromState) => {
      updateM3u8LiveRuntimeState('play', `healthy-from-${fromState}`);
      console.log('[useLiveRoomPage] HealthMonitor 恢复为 HEALTHY，尝试恢复业务计时', {
        fromState
      });
      resumePlaybackActivitiesAfterHealthy(`healthy-from-${fromState}`);
    },
    onRecoveredFromStreamPending: () => {
      // STREAM_PENDING → HEALTHY 恢复成功，标记播放已确认
      // 这样 isStableNormalPlayback() 才能返回 true，恢复业务计时
      console.log('[useLiveRoomPage] 从 STREAM_PENDING 恢复成功，标记播放已确认');
      markPlaybackConfirmed();
      if (!hasErrorOverlayShown.value && activeInterruptionSources.size === 0) {
        void resumePlaybackRelatedActivities(ResumeScene.StreamPendingRecovered, getPlaybackDecision(PlaybackGuardScene.Session, 5000));
      }
    }
  });

  const m3u8RuntimeOverlayMode = computed<PlayerOverlayMode>(() => {
    if (!shouldUseActiveSourceProbe()) {
      return 'none';
    }

    switch (m3u8LiveRuntimeState.value) {
      case 'retrying':
        return healthMonitor.state.value === HealthState.STREAM_PENDING ? 'stream_pending' : 'recovering';
      case 'failed':
        return 'fatal';
      case 'loading':
        return healthMonitor.state.value === HealthState.STREAM_PENDING ? 'stream_pending' : 'none';
      default:
        return 'none';
    }
  });

  const m3u8RuntimeOverlayVisible = computed(() => {
    if (!shouldUseActiveSourceProbe()) {
      return false;
    }

    return m3u8RuntimeOverlayMode.value !== 'none';
  });

  function getM3u8RuntimeOverlayMessage(mode: PlayerOverlayMode): string {
    const existingMessage = String(
      pendingPlayerErrorMessage.value ||
        ui.playerErrorMessage.value ||
        playerStore.error?.message ||
        playerStore.error?.errMsg ||
        ''
    ).trim();

    if (existingMessage) {
      return existingMessage;
    }

    switch (mode) {
      case 'stream_pending':
        return '等待直播流准备就绪...';
      case 'recovering':
        return '直播播放恢复中，请稍候';
      case 'fatal':
        return '当前播放异常，请点击重试';
      default:
        return '';
    }
  }

  /**
   * legacy overlay 模式解析。
   *
   * @description
   * runtime state 还未完全接管前，页面层仍需兼容：
   * - `ui.showPlayerErrorOverlay`
   * - `healthMonitor.isErrorOverlayVisible`
   *
   * 这里把旧规则集中收口，避免页面层各处继续散落条件判断。
   */
  function resolveLegacyPlayerOverlayMode(): PlayerOverlayMode {
    const hs = healthMonitor.state.value;
    if (ui.showPlayerErrorOverlay.value) {
      if (hs === HealthState.RECOVERING) return 'recovering';
      if (hs === HealthState.STREAM_PENDING) return 'stream_pending';
      return 'fatal';
    }
    if (healthMonitor.isErrorOverlayVisible) return 'fatal';
    if (hs === HealthState.STREAM_PENDING) return 'stream_pending';
    if (hs === HealthState.RECOVERING) return 'recovering';
    if (isHealthMonitorFatalWithoutOverlay()) return 'recovering';
    return 'none';
  }

  /**
   * 统一同步 overlay 文案。
   *
   * @description
   * runtime overlay 与 legacy UI overlay 共用同一份文案缓存：
   * - `pendingPlayerErrorMessage`：页面层恢复/重试链路消费
   * - `ui.playerErrorMessage`：现有 UI 层消费
   */
  function syncPlayerOverlayMessage(mode: PlayerOverlayMode, message?: string): string {
    const finalMessage = String(message || getM3u8RuntimeOverlayMessage(mode)).trim();
    pendingPlayerErrorMessage.value = finalMessage;
    ui.playerErrorMessage.value = finalMessage;
    return finalMessage;
  }

  /**
   * 统一展示 overlay。
   *
   * @description
   * m3u8 真直播下，overlay 可见性主要由 runtime state 决定；
   * 非 m3u8 场景仍需调用 legacy UI 方法真正拉起覆盖层。
   */
  function presentPlayerOverlay(mode: PlayerOverlayMode, message?: string): string {
    const finalMessage = syncPlayerOverlayMessage(mode, message);
    if (!shouldUseActiveSourceProbe()) {
      ui.showPlayerError(finalMessage);
    }
    return finalMessage;
  }

  /** legacy overlay 是否可见。 */
  function hasLegacyPlayerOverlayVisible(): boolean {
    return ui.showPlayerErrorOverlay.value || healthMonitor.isErrorOverlayVisible;
  }

  /** HealthMonitor 已进入 FATAL，但尚未显示用户可见 overlay。 */
  function isHealthMonitorFatalWithoutOverlay(): boolean {
    return healthMonitor.state.value === HealthState.FATAL && !healthMonitor.isErrorOverlayVisible;
  }

  /**
   * 仅清理 legacy UI overlay。
   *
   * @description
   * 这里不负责 runtime state 迁移，也不负责恢复状态清理；
   * 只负责把旧 UI 层弹窗关闭掉，方便 hideErrorOverlay 做职责拆分。
   */
  function clearLegacyPlayerOverlay(options?: {
    skipPlayStateReset?: boolean;
  }): void {
    if (!ui.showPlayerErrorOverlay.value) {
      return;
    }

    // 快速路径场景：播放器仍活跃，只清理 UI，不重置播放状态。
    ui.hidePlayerError(options?.skipPlayStateReset);
  }

  /** 清理 overlay 文案缓存，避免旧错误文案污染下一次恢复/重试。 */
  function clearOverlayMessageState(): void {
    pendingPlayerErrorMessage.value = '';
    ui.playerErrorMessage.value = '';
  }

  /**
   * 清理 overlay 相关的恢复态痕迹。
   *
   * @description
   * 关闭 overlay 后，上一轮“中断 -> 恢复”上下文就不应再污染下一轮判定。
   */
  function resetOverlayRecoveryState(): void {
    lastPlaybackInterruptionPauseReason = '';
    lastPlaybackInterruptionResumeReason = '';
    lastPlaybackInterruptionAt = 0;
    playerRetry.fatalErrorTracker.reset();
  }

  /**
   * page-hide / audio-interruption 场景下，是否保留后台打断快照。
   *
   * @description
   * 这类快照用于页面恢复后决定是否降级到“手动重试”入口，
   * 因此不能在所有 hide overlay 路径里都无差别清掉。
   */
  function shouldPreserveBackgroundRetrySnapshot(): boolean {
    return activeInterruptionSources.has(InterruptionSource.PageHide) || activeInterruptionSources.has(InterruptionSource.AudioInterruption);
  }

  const showPlayerErrorOverlay = computed(() => {
    if (shouldUseActiveSourceProbe() && m3u8RuntimeOverlayVisible.value) {
      return true;
    }

    return hasLegacyPlayerOverlayVisible();
  });

  const playerErrorMessage = computed(() => {
    if (shouldUseActiveSourceProbe()) {
      const runtimeMode = m3u8RuntimeOverlayMode.value;
      if (runtimeMode !== 'none') {
        return getM3u8RuntimeOverlayMessage(runtimeMode);
      }
    }

    return ui.playerErrorMessage.value;
  });

  // ✅ 旧 ref → computed 派生（保持 20+ 消费点兼容）
  const hasErrorOverlayShown = computed(() => showPlayerErrorOverlay.value);
  const isRecovering = computed(() => healthMonitor.isRecovering);

  // ✅ v2.1.1 修复：STREAM_PENDING 也是自动重试状态，应包含在内
  // 原逻辑只包含 RECOVERING 和 FATAL，导致 STREAM_PENDING 时 URL watcher 未被拦截
  const isAutoRetrying = computed(() => {
    if (shouldUseActiveSourceProbe()) {
      return m3u8LiveRuntimeState.value === 'retrying';
    }

    return (
      healthMonitor.state.value === HealthState.RECOVERING ||
      healthMonitor.state.value === HealthState.STREAM_PENDING ||
      isHealthMonitorFatalWithoutOverlay()
    );
  });
  const playerOverlayMode = computed<PlayerOverlayMode>(() => {
    if (shouldUseActiveSourceProbe()) {
      const runtimeMode = m3u8RuntimeOverlayMode.value;
      if (runtimeMode !== 'none') {
        return runtimeMode;
      }

      return hasLegacyPlayerOverlayVisible() ? resolveLegacyPlayerOverlayMode() : 'none';
    }

    return resolveLegacyPlayerOverlayMode();
  });
  const showPlayerRefreshButton = computed(() => {
    if (shouldUseActiveSourceProbe()) {
      return m3u8LiveRuntimeState.value === 'failed';
    }

    return playerOverlayMode.value === 'fatal' && !isAutoRetrying.value;
  });

  // ✅ 统一重置入口（签名不变，8 个调用点无需改动）
  function resetAllRecoveryState(): void {
    cancelActiveSourceProbeRecovery('reset-all-recovery-state');
    updateM3u8LiveRuntimeState('reset', 'reset-all-recovery-state');
    clearDelayedHealthyResumeTimer();
    clearDeferredResumePoller();
    healthMonitor.reset();
  }

  // ✅ 干净源 URL（始终从课程详情获取，避免从 playerStore 获取已带参数的 URL）
  // 【问题修复】原 effectivePlaybackUrl 使用 playerStore.playbackUrl 作为源，
  // 刷新时会把带参数的 URL 写回 playerStore，下次重试时再追加参数导致重复
  //
  // 【优化】考虑回放地址优先：
  // - 直播回放已就绪（playType=1 && hasLivePlayback=1）时使用回放地址
  // - 其他场景使用 mediaSrc
  //
  // @see useLiveBootstrap.ts:824 - hasLivePlayback 由服务端返回计算
  // @see useLiveInit.ts:463 - 直播回放初始化判断 playType=1 && hasLivePlayback=1
  const rawSourceUrl = computed(() => {
    // 未开播状态不提供播放源：主播尚未推流，提供 src 会导致播放器
    // waiting → error → 自动重试死循环。播放源由 handleCountdownFinished()
    // 在课程状态变为 success 后通过 initPlayerAndIM() 写入。
    // 同时拦截 FECountDown（前端倒计时）：courseNotStreaming + 有未来 playStartTime 的前端推导状态。
    const status = courseStatus.value;
    const isNotStarted = status === CourseStatusEnum.courseNotStreaming || status === CourseStatusEnum.FECountDown;
    if (isNotStarted) {
      return '';
    }

    // 直播回放已就绪：服务端标记 hasLivePlayback=1 表示回放地址可用，优先使用回放源
    if (
      liveCourseDetailReactive.playType === 1 &&
      liveCourseDetailReactive.hasLivePlayback === 1 &&
      liveCourseDetailReactive.livePlaybackUrl
    ) {
      return liveCourseDetailReactive.livePlaybackUrl;
    }
    // 其他场景：使用 mediaSrc（直播流或录播地址）
    return liveCourseDetailReactive.mediaSrc || '';
  });

  // ✅ 带缓存清除参数的播放地址（改进版）
  // 仅在重试时（retryKey > 0）追加 `_t=${Date.now()}&_retry=N` 参数
  // 【修复】使用 rawSourceUrl 而非 playerStore.playbackUrl，确保每次都从干净源计算
  // 【优化】添加 FLV → M3U8 转换，确保传递给 BasePlayer 的地址格式正确
  const effectivePlaybackUrl = computed(() => {
    const rawUrl = rawSourceUrl.value; // ← 使用干净源URL
    if (!rawUrl) return '';

    // FLV → M3U8 转换（小程序 video 组件不支持 FLV）
    const normalizedUrl = normalizePlaybackSrc(rawUrl);

    // 仅在重试时（retryKey > 0）追加缓存清除参数
    if (retryKey.value > 0) {
      const separator = normalizedUrl.includes('?') ? '&' : '?';
      // 使用时间戳确保每次重试都是唯一 URL，强制清除播放器缓存
      return `${normalizedUrl}${separator}_t=${Date.now()}&_retry=${retryKey.value}`;
    }

    return normalizedUrl;
  });

  // ✅ 最后一次播放活跃时间（用于验证播放状态）- 借鉴 livecore-lite
  const lastActiveTime = ref(0);
  // ✅ 强播放信号：仅记录 timeupdate。
  // 不能把 play 视为强信号，因为小程序 video + m3u8 在流未真正就绪时，
  // 也可能先抛出 play，随后立刻被 pause()/AbortError 打断。
  const lastStrongPlaybackSignalAt = ref(0);
  // ✅ 可播放弱信号：记录 play/canplay/progress。
  // 用于：
  // 1. init 阶段避免”实际已拉起但尚未拿到 timeupdate”被误判超时
  // 2. 播放中弱网抖动时识别”播放器仍在持续活跃”，避免误进入错误弹层
  const lastPlayableSignalAt = ref(0);
  const lastProgressSignalAt = ref(0);
  // ✅ video 播放真实推进检测：避免停流后残留 play/timeupdate 误判为已恢复
  const lastVideoCurrentTime = ref(0);
  const videoProgressStreak = ref(0);
  const lastVideoProgressAt = ref(0);

  // ✅ 播放器刷新状态（防止重复点击）
  const isRefreshingPlayer = ref(false);
  // ✅ 作用域销毁标志（用于中断 handleRefreshPlayer 中的异步轮询）
  let scopeDisposed = false;
  // ✅ 播放会话管理（避免旧会话回调污染新会话）
  let activePlaybackSessionId = 0;
  let playbackSessionTimeout: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let playbackSessionPoller: ReturnType<typeof globalTimerRegistry.setInterval> | null = null;
  let delayedHealthyResumeTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let deferredResumePoller: ReturnType<typeof globalTimerRegistry.setInterval> | null = null;
  let trackingConsistencyRepairTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let deferredResumePollerDeadline = 0;
  let activePlaybackSessionReject: ((reason: Error) => void) | null = null;
  // ✅ 日志节流常量已迁移至 constants/timing.ts：
  // - PLAYBACK_STATUS_NORMAL_LOG_THROTTLE_MS
  // - PLAYBACK_STATUS_ABNORMAL_LOG_THROTTLE_MS
  // - PLAYBACK_EVENT_DEBUG_THROTTLE_MS
  // - HEALTH_MONITOR_DEBUG_THROTTLE_MS
  const TRACKING_CONSISTENCY_REPAIR_DELAY_MS = 2500;
  let lastPlaybackStatusDebugAt = 0;
  let lastPlaybackStatusDebugSignature = '';
  const playbackEventDebugAtByType: Record<string, number> = {};
  const healthMonitorDebugAtByKey: Record<string, number> = {};
  const initSessionArmed = ref(false);
  const initSessionRunning = ref(false);
  const isNetworkAvailable = ref(true);
  let resumePageFlowPromise: Promise<void> | null = null;
  let isRecoveringTrackingFromVideoProgress = false;
  let lastPlaybackInterruptionPauseReason = '';
  let lastPlaybackInterruptionResumeReason = '';
  let lastPlaybackInterruptionAt = 0; // 最近一次播放中断的时间戳，用于稳定窗口判断
  // ✅ 稳定恢复常量已迁移至 constants/timing.ts：
  // - LIVE_STABLE_RECOVERY_MS
  // - UNEXPECTED_PAUSE_RECOVERY_SIGNAL_MAX_AGE_MS
  // - UNEXPECTED_PAUSE_RECOVERY_COOLDOWN_MS
  const UNEXPECTED_PAUSE_RECOVERY_DELAY_MS = 1800; // 保留：此常量未在外部定义
  let unexpectedPauseRecoveryTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let lastUnexpectedPauseRecoveryAt = 0;

  // ==================== 中断源追踪 ====================
  // 追踪所有活跃的中断源，确保：
  // - 暂停操作仅在首个源触发时执行一次（幂等）
  // - 恢复操作仅在所有源清除后执行（避免部分恢复）
  // ✅ InterruptionSource / ResumeReason 类型已迁移至 types/resume.ts
  type BackgroundInterruptedRetryMode = 'fatal' | 'recovering' | 'stream_pending';
  interface BackgroundInterruptedRetrySnapshot {
    mode: BackgroundInterruptedRetryMode;
    message: string;
    capturedAt: number;
  }
  // ✅ 使用导入的枚举类型，运行时值仍为字符串，兼容现有逻辑
  const activeInterruptionSources = new Set<InterruptionSource>();
  const backgroundInterruptedRetrySnapshot = ref<BackgroundInterruptedRetrySnapshot | null>(null);
  // ✅ 使用导入的常量数组
  const managedPlaybackPauseInterruptionSources: InterruptionSource[] = MANAGED_PLAYBACK_PAUSE_INTERRUPTTION_SOURCES;

  /** 恢复原因 → 对应的暂停源映射 */
  // ✅ 使用导入的映射常量
  const resumeToPauseMap = RESUME_TO_PAUSE_SOURCE_MAP;

  /**
   * 当前 pause / waiting 是否属于“页面层已接管”的外部中断。
   *
   * @description
   * 页面 hide、音频打断、断网这三类场景，已经由 pausePageActivities()/resumePageActivities()
   * 统一管理 watch session、奖励活动以及后续恢复。
   *
   * 因此若播放器随后再补发 pause/waiting 事件，不应再次拉起：
   * - m3u8 主动 probe 恢复
   * - 非 m3u8 的非预期暂停自愈
   *
   * 否则容易在后台/断网阶段触发无效 play()、无效自动恢复，干扰页面级恢复编排。
   *
   * 注意：这里只拦截“恢复编排”，不拦截 runtime state 记录；
   * pause / waiting 事件本身仍然应该先写入播放运行态，方便排查真实事件顺序。
   */
  function hasManagedPlaybackPauseInterruption(): boolean {
    return managedPlaybackPauseInterruptionSources.some((source) => activeInterruptionSources.has(source));
  }

  /**
   * 根据当前 overlay 模式反推“后台打断后应恢复到什么重试态”。
   */
  function resolveBackgroundInterruptedRetryModeFromOverlay(
    mode: PlayerOverlayMode,
    visible: boolean
  ): BackgroundInterruptedRetryMode | null {
    if (!visible) {
      return null;
    }

    if (mode === 'fatal') {
      return 'fatal';
    }

    if (mode === 'stream_pending') {
      return 'stream_pending';
    }

    if (mode === 'recovering') {
      return 'recovering';
    }

    return null;
  }

  /**
   * 在关闭 overlay 时，为 m3u8 runtime state 选择合适的回落目标。
   *
   * @description
   * - 播放器仍在活跃播放：回到 `playing`
   * - 当前只是关闭一轮错误态、尚未恢复：回到 `idle`
   *
   * 这样 runtime overlay 与 legacy UI overlay 的关闭行为才能保持一致。
   */
  function resolveM3u8RuntimeStateOnHideErrorOverlay(options?: {
    skipPlayStateReset?: boolean;
  }): { event: M3u8LiveRuntimeEvent; reason: string } | null {
    if (!shouldUseActiveSourceProbe() || !m3u8RuntimeOverlayVisible.value) {
      return null;
    }

    const currentHealthState = healthMonitor.state.value;
    const shouldReturnToPlaying =
      options?.skipPlayStateReset ||
      playerStore.playState === PlayerStatus.PLAYING ||
      currentHealthState === HealthState.HEALTHY;

    if (shouldReturnToPlaying) {
      return {
        event: 'play',
        reason: 'hide-error-overlay:resume-playing'
      };
    }

    return {
      event: 'reset',
      reason: 'hide-error-overlay:reset-runtime'
    };
  }

  function shouldUseActiveSourceProbe(): boolean {
    return getPlatform() === 'mp-weixin' && playbackStrategy.value.kind === 'mp-live-m3u8';
  }

  function updateM3u8LiveRuntimeState(event: M3u8LiveRuntimeEvent, reason: string): void {
    if (!shouldUseActiveSourceProbe()) {
      if (m3u8LiveRuntimeState.value !== 'idle' || m3u8LiveRuntimeReason.value !== 'inactive-strategy') {
        m3u8LiveRuntimeState.value = 'idle';
        m3u8LiveRuntimeReason.value = 'inactive-strategy';
      }
      return;
    }

    const nextState = resolveM3u8LiveRuntimeState(m3u8LiveRuntimeState.value, event);
    if (nextState === m3u8LiveRuntimeState.value && m3u8LiveRuntimeReason.value === reason) {
      return;
    }

    const previousState = m3u8LiveRuntimeState.value;
    m3u8LiveRuntimeState.value = nextState;
    m3u8LiveRuntimeReason.value = reason;

    console.log('[useLiveRoomPage] m3u8 直播运行时状态迁移', {
      from: previousState,
      to: nextState,
      event,
      reason
    });
  }

  function getActiveSourceProbeUrl(): string {
    return normalizePlaybackSrc(rawSourceUrl.value || effectivePlaybackUrl.value || '');
  }

  const m3u8ActiveProbeRecovery = new M3u8ActiveProbeRecovery({
    getSourceUrl: getActiveSourceProbeUrl,
    isEnabled: shouldUseActiveSourceProbe,
    isDisposed: () => scopeDisposed,
    isPlaybackHealthy: () => {
      const guard = getPlaybackDecision(PlaybackGuardScene.Waiting, 3000);
      return guard.isConfirmed || guard.isActive;
    },
    isStreamStartPhase,
    play: () => playerBridge.play(),
    onEscalate: ({ mode, trigger, reason }) => {
      updateM3u8LiveRuntimeState('retry-start', `${trigger}:${mode}:${reason}`);
      console.warn('[useLiveRoomPage] 主动探测恢复升级到统一错误恢复链路', {
        mode,
        trigger,
        reason
      });
      healthMonitor.onError(mode, mode === 'polling_retry');
    },
    timeoutMs: ACTIVE_SOURCE_PROBE_TIMEOUT_MS,
    observeMs: ACTIVE_SOURCE_PROBE_OBSERVE_MS,
    recoveryMs: ACTIVE_SOURCE_PROBE_RECOVERY_MS,
    logPrefix: '[useLiveRoomPage]'
  });

  function cancelActiveSourceProbeRecovery(reason: string): void {
    m3u8ActiveProbeRecovery.cancel(reason);
  }

  async function runActiveSourceProbe(reason: string): Promise<boolean> {
    return m3u8ActiveProbeRecovery.preflight(reason);
  }

  function markActiveSourceProbeRecovered(trigger: string): void {
    m3u8ActiveProbeRecovery.markRecovered(trigger);
  }

  function armActiveSourceProbeRecovery(trigger: 'waiting' | 'pause'): void {
    m3u8ActiveProbeRecovery.armRecovery(trigger);
  }

  function hasRecentPlaybackSignal(windowMs = 5000): boolean {
    if (lastActiveTime.value <= 0) {
      return false;
    }
    return Date.now() - lastActiveTime.value <= windowMs;
  }

  function hasRecentStrongPlaybackSignal(windowMs = 5000): boolean {
    if (lastStrongPlaybackSignalAt.value <= 0) {
      return false;
    }
    return Date.now() - lastStrongPlaybackSignalAt.value <= windowMs;
  }

  function hasRecentPlayableSignal(windowMs = 5000): boolean {
    if (lastPlayableSignalAt.value <= 0) {
      return false;
    }
    return Date.now() - lastPlayableSignalAt.value <= windowMs;
  }

  function hasRecentProgressSignal(windowMs = 5000): boolean {
    if (lastProgressSignalAt.value <= 0) {
      return false;
    }
    return Date.now() - lastProgressSignalAt.value <= windowMs;
  }

  function hasRecentVideoProgress(windowMs = 5000): boolean {
    if (lastVideoProgressAt.value <= 0) {
      return false;
    }
    return Date.now() - lastVideoProgressAt.value <= windowMs;
  }

  function getTimeSinceLatestPlaybackActivity(): number {
    const latestAt = Math.max(
      lastActiveTime.value || 0,
      lastStrongPlaybackSignalAt.value || 0,
      lastPlayableSignalAt.value || 0,
      lastProgressSignalAt.value || 0,
      lastVideoProgressAt.value || 0
    );

    if (latestAt <= 0) {
      return Number.POSITIVE_INFINITY;
    }

    return Math.max(Date.now() - latestAt, 0);
  }

  function hasMeaningfulPlaybackSince(sinceAt: number, windowMs = 5000): boolean {
    if (isTrueLivePlaybackFlow.value) {
      return lastActiveTime.value > sinceAt || hasRecentPlaybackSignal(windowMs);
    }

    return lastVideoProgressAt.value > sinceAt || hasRecentVideoProgress(windowMs);
  }

  function getSignalAge(signalAt: number): number {
    return signalAt > 0 ? Math.max(Date.now() - signalAt, 0) : Number.POSITIVE_INFINITY;
  }

  function buildPlaybackDebugSnapshot(extra?: Record<string, unknown>): Record<string, unknown> {
    const runtimeProfile = getPlaybackRuntimeProfile();
    return {
      playState: playerStore.playState,
      healthState: healthMonitor.state.value,
      initialized: playerStore.initialized,
      hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce.value,
      hasErrorOverlayShown: hasErrorOverlayShown.value,
      activeInterruptionSources: Array.from(activeInterruptionSources),
      isTrueLivePlaybackFlow: isTrueLivePlaybackFlow.value,
      isM3u8Live: isM3u8LiveStream(),
      platform: runtimeProfile.platform,
      playerKind: runtimeProfile.playerKind,
      streamFormat: runtimeProfile.streamFormat,
      isLive: runtimeProfile.isLive,
      lastActiveSignalAge: getSignalAge(lastActiveTime.value),
      lastPlayableSignalAge: getSignalAge(lastPlayableSignalAt.value),
      lastProgressSignalAge: getSignalAge(lastProgressSignalAt.value),
      lastStrongSignalAge: getSignalAge(lastStrongPlaybackSignalAt.value),
      lastVideoProgressAge: getSignalAge(lastVideoProgressAt.value),
      videoProgressStreak: videoProgressStreak.value,
      timeSinceLastActivity: getTimeSinceLatestPlaybackActivity(),
      ...extra
    };
  }

  function logPlaybackEventDebug(
    eventName: string,
    extra?: Record<string, unknown>,
    options?: { throttleMs?: number }
  ): void {
    const now = Date.now();
    const throttleMs = options?.throttleMs ?? PLAYBACK_EVENT_DEBUG_THROTTLE_MS;
    const lastAt = playbackEventDebugAtByType[eventName] ?? 0;
    if (throttleMs > 0 && now - lastAt < throttleMs) {
      return;
    }
    playbackEventDebugAtByType[eventName] = now;
    console.log(`[useLiveRoomPage] 播放事件诊断: ${eventName}`, buildPlaybackDebugSnapshot(extra));
  }

  function logHealthMonitorDecisionDebug(
    key: string,
    message: string,
    extra?: Record<string, unknown>,
    options?: { throttleMs?: number }
  ): void {
    const now = Date.now();
    const throttleMs = options?.throttleMs ?? HEALTH_MONITOR_DEBUG_THROTTLE_MS;
    const lastAt = healthMonitorDebugAtByKey[key] ?? 0;
    if (throttleMs > 0 && now - lastAt < throttleMs) {
      return;
    }
    healthMonitorDebugAtByKey[key] = now;
    console.warn(`[useLiveRoomPage] ${message}`, buildPlaybackDebugSnapshot(extra));
  }

  function clearDelayedHealthyResumeTimer(): void {
    if (!delayedHealthyResumeTimer) {
      return;
    }

    globalTimerRegistry.clearTimeout(delayedHealthyResumeTimer);
    delayedHealthyResumeTimer = null;
  }

  function clearDeferredResumePoller(): void {
    deferredResumePollerDeadline = 0;

    if (!deferredResumePoller) {
      return;
    }

    globalTimerRegistry.clearInterval(deferredResumePoller);
    deferredResumePoller = null;
  }

  function clearTrackingConsistencyRepairTimer(): void {
    if (!trackingConsistencyRepairTimer) {
      return;
    }

    globalTimerRegistry.clearTimeout(trackingConsistencyRepairTimer);
    trackingConsistencyRepairTimer = null;
  }

  function shouldScheduleTrackingConsistencyRepair(): boolean {
    if (scopeDisposed) return false;
    if (isTracking.value) return false;
    if (isRefreshingPlayer.value) return false;
    if (hasErrorOverlayShown.value) return false;
    if (activeInterruptionSources.size > 0) return false;
    if (!isNetworkAvailable.value) return false;
    if (healthMonitor.state.value !== HealthState.HEALTHY) return false;

    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 5000);
    return isStableNormalPlayback(playbackGuard.windowMs, playbackGuard);
  }

  function scheduleTrackingConsistencyRepair(reason: string): void {
    clearTrackingConsistencyRepairTimer();

    if (!shouldScheduleTrackingConsistencyRepair()) {
      return;
    }

    console.warn('[Recovery][Consistency] 检测到播放已恢复但观看统计未恢复，准备执行一致性自愈', {
      reason,
      playState: playerStore.playState,
      healthState: healthMonitor.state.value,
      isTracking: isTracking.value
    });

    trackingConsistencyRepairTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      async () => {
        trackingConsistencyRepairTimer = null;

        if (!shouldScheduleTrackingConsistencyRepair()) {
          return;
        }

        try {
          const repaired = await resumePlaybackRelatedActivities(
            `tracking-consistency-repair:${reason}`,
            getPlaybackDecision(PlaybackGuardScene.Session, 5000)
          );

          if (!repaired && shouldScheduleTrackingConsistencyRepair()) {
            scheduleTrackingConsistencyRepair(`${reason}:retry`);
          }
        } catch (error) {
          console.warn('[Recovery][Consistency] 一致性自愈执行失败:', error);
          if (shouldScheduleTrackingConsistencyRepair()) {
            scheduleTrackingConsistencyRepair(`${reason}:retry-error`);
          }
        }
      },
      TRACKING_CONSISTENCY_REPAIR_DELAY_MS,
      'UseLiveRoomPage-TrackingConsistencyRepair'
    );
  }

  type WatchResumeLikeResult =
    | {
        resumed?: boolean;
        courseEnded?: boolean;
        trackingState?: string;
        reason?: string;
      }
    | null
    | undefined;

  function hasTrackingRecoveredAfterWatchResume(
    result: WatchResumeLikeResult,
    reason: string,
    options?: { restoreWatchSession?: boolean }
  ): boolean {
    if (options?.restoreWatchSession === false) {
      if (isTracking.value) {
        return true;
      }

      console.warn('[Recovery][Watch] 页面层判定播放稳定，但观看统计仍未恢复到 TRACKING', {
        reason,
        resumed: result?.resumed,
        trackingState: result?.trackingState,
        resultReason: result?.reason,
        playState: playerStore.playState,
        healthState: healthMonitor.state.value,
        isTracking: isTracking.value
      });
      return false;
    }

    if (result?.resumed === true && isTracking.value) {
      return true;
    }

    console.warn('[Recovery][Watch] 观看统计恢复未完成，保持暂停态', {
      reason,
      resumed: result?.resumed,
      courseEnded: result?.courseEnded,
      trackingState: result?.trackingState,
      resultReason: result?.reason,
      playState: playerStore.playState,
      healthState: healthMonitor.state.value,
      isTracking: isTracking.value
    });
    return false;
  }

  function hasBackgroundInterruptedRecoveryEvidence(windowMs = 3000): boolean {
    const evidenceWindowMs = Math.max(windowMs, LIVE_STABLE_RECOVERY_MS, 3000);
    return (
      hasRecentStrongPlaybackSignal(evidenceWindowMs) ||
      hasRecentProgressSignal(evidenceWindowMs) ||
      hasRecentVideoProgress(evidenceWindowMs)
    );
  }

  function isStablePlaybackAfterBackgroundInterruption(windowMs = 3000, playbackGuard?: PlaybackGuardResult): boolean {
    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.Session, windowMs);
    if (!isStableNormalPlayback(windowMs, guard)) {
      return false;
    }

    if (!playbackStrategy.value.isLiveLike) {
      return true;
    }

    // 后台打断发生在“异常已开始、但尚未真正进入用户可见错误态”的窗口时，
    // 不能再信任 hide 前遗留的 playable 弱信号；否则恢复后可能实际上仍在卡顿，
    // 却因为旧信号命中放宽窗口而误判为“已恢复正常”。
    return hasBackgroundInterruptedRecoveryEvidence(windowMs);
  }

  function armDeferredResumePoller(triggerReason: ResumeReason): void {
    clearDeferredResumePoller();

    if (hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
      return;
    }

    deferredResumePollerDeadline = Date.now() + 8000;
    deferredResumePoller = globalTimerRegistry.setInterval(
      TimerNamespace.PLAYER,
      () => {
        if (scopeDisposed || isTracking.value) {
          clearDeferredResumePoller();
          return;
        }

        if (hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
          clearDeferredResumePoller();
          return;
        }

        if (Date.now() >= deferredResumePollerDeadline) {
          const interruptedRetrySnapshot = backgroundInterruptedRetrySnapshot.value;
          if (interruptedRetrySnapshot) {
            clearDeferredResumePoller();
            downgradeToManualRetryAfterResume(interruptedRetrySnapshot.message);
            return;
          }

          console.warn('[useLiveRoomPage] 延迟恢复轮询超时，保持当前暂停态', {
            triggerReason,
            playState: playerStore.playState,
            healthState: healthMonitor.state.value
          });
          clearDeferredResumePoller();
          return;
        }

        const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);
        const interruptedRetrySnapshot = backgroundInterruptedRetrySnapshot.value;
        const canResume = interruptedRetrySnapshot
          ? isStablePlaybackAfterBackgroundInterruption(playbackGuard.windowMs, playbackGuard)
          : isStableNormalPlayback(playbackGuard.windowMs, playbackGuard);

        if (!canResume) {
          return;
        }

        void resumePlaybackRelatedActivities(`page-${triggerReason}-deferred-poll`, playbackGuard)
          .then((resumed) => {
            if (resumed) {
              clearDeferredResumePoller();
              return;
            }

            if (interruptedRetrySnapshot) {
              clearDeferredResumePoller();
              downgradeToManualRetryAfterResume(interruptedRetrySnapshot.message);
            }
          })
          .catch((error) => {
            console.warn('[useLiveRoomPage] 延迟恢复轮询执行失败:', error);
          });
      },
      500,
      'UseLiveRoomPage-DeferredResumePoller'
    );
  }

  function tryReleaseRecoveredPlayerErrorInterruption(trigger: string, playbackGuard?: PlaybackGuardResult): boolean {
    if (!activeInterruptionSources.has(InterruptionSource.PlayerError)) {
      return false;
    }

    if (hasErrorOverlayShown.value) {
      return false;
    }

    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.Session, 3000);
    if (!isStableNormalPlayback(guard.windowMs, guard)) {
      return false;
    }

    activeInterruptionSources.delete(InterruptionSource.PlayerError);
    console.log('[useLiveRoomPage] 播放已恢复，清理遗留 player-error 中断源', {
      trigger,
      playState: guard.playState,
      healthState: healthMonitor.state.value,
      isConfirmed: guard.isConfirmed,
      isActive: guard.isActive,
      decisionReason: guard.reason
    });
    return true;
  }

  function tryHideRecoveredErrorOverlay(trigger: string, playbackGuard?: PlaybackGuardResult): boolean {
    if (!hasErrorOverlayShown.value) {
      return false;
    }

    if (activeInterruptionSources.has(InterruptionSource.NetworkDown)) {
      return false;
    }

    const healthState = healthMonitor.state.value;
    if (
      healthState === HealthState.RECOVERING ||
      healthState === HealthState.FATAL ||
      healthState === HealthState.STREAM_PENDING
    ) {
      return false;
    }

    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
    if (!guard.shouldHideOverlay) {
      return false;
    }

    const hasRecoveryEvidence =
      guard.playState === PlayerStatus.PLAYING ||
      hasRecentStrongPlaybackSignal(5000) ||
      hasRecentProgressSignal(3000) ||
      hasRecentVideoProgress(3000);

    if (!hasRecoveryEvidence) {
      return false;
    }

    console.log('[useLiveRoomPage] 播放已恢复，关闭遗留错误弹窗', {
      trigger,
      playState: guard.playState,
      healthState,
      decisionReason: guard.reason,
      activeInterruptionSources: [...activeInterruptionSources]
    });

    hideErrorOverlay({
      skipHealthReset: true,
      skipPlayStateReset: true
    });
    return true;
  }

  function resumePlaybackActivitiesAfterHealthy(reason: string): void {
    // ✅ 竞态保护：检查页面恢复是否正在执行
    // 避免 HealthMonitor 恢复与页面恢复并发触发，导致 resumeRewardActivities 重复调用
    if (resumePageFlowPromise) {
      console.log('[useLiveRoomPage] HealthMonitor 恢复跳过：页面恢复正在执行', { reason })
      // 等待页面恢复完成，由页面恢复统一触发奖励恢复
      return
    }

    clearDelayedHealthyResumeTimer();
    clearDeferredResumePoller();
    clearTrackingConsistencyRepairTimer();
    tryReleaseRecoveredPlayerErrorInterruption(`health:${reason}`, getPlaybackDecision(PlaybackGuardScene.Session, 5000));

    if (hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
      logHealthMonitorDecisionDebug(
        'health-recovered-resume-skipped',
        '恢复为 HEALTHY，但当前仍不满足恢复业务计时条件',
        {
          reason
        },
        { throttleMs: 0 }
      );
      return;
    }

    const isLiveLikePlayback = playbackStrategy.value.isLiveLike;
    const elapsedSinceInterruption =
      lastPlaybackInterruptionAt > 0 ? Date.now() - lastPlaybackInterruptionAt : Infinity;
    const remainingStableWindowMs = isLiveLikePlayback
      ? Math.max(LIVE_STABLE_RECOVERY_MS - elapsedSinceInterruption, 0)
      : 0;

    if (remainingStableWindowMs > 0) {
      logHealthMonitorDecisionDebug(
        'health-recovered-resume-deferred',
        '恢复为 HEALTHY，但仍处于稳定观察窗口，延后恢复业务计时',
        {
          reason,
          elapsedSinceInterruption,
          remainingStableWindowMs,
          stableWindowMs: LIVE_STABLE_RECOVERY_MS
        },
        { throttleMs: 0 }
      );

      delayedHealthyResumeTimer = globalTimerRegistry.setTimeout(
        TimerNamespace.PLAYER,
        () => {
          delayedHealthyResumeTimer = null;

          if (healthMonitor.state.value !== HealthState.HEALTHY) {
            logHealthMonitorDecisionDebug(
              'health-recovered-resume-cancelled',
              '延后恢复业务计时已取消：HealthMonitor 已离开 HEALTHY',
              {
                reason,
                healthState: healthMonitor.state.value
              },
              { throttleMs: 0 }
            );
            return;
          }

          if (hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
            logHealthMonitorDecisionDebug(
              'health-recovered-resume-recheck-skipped',
              '延后恢复业务计时时仍存在弹层或中断源，跳过恢复',
              {
                reason
              },
              { throttleMs: 0 }
            );
            return;
          }

          void resumePlaybackRelatedActivities(ResumeScene.HealthRecoveredDelayed, getPlaybackDecision(PlaybackGuardScene.Session, 5000));
        },
        remainingStableWindowMs,
        'UseLiveRoomPage-DelayedHealthyResume'
      );
      return;
    }

    void resumePlaybackRelatedActivities(ResumeScene.HealthRecovered, getPlaybackDecision(PlaybackGuardScene.Session, 5000));
  }

  function shouldDeferHealthMonitorRecovery(): boolean {
    if (!isRealDeviceMiniProgramM3u8Live()) {
      return false;
    }

    if (!hasConfirmedPlaybackOnce.value || !playerStore.initialized) {
      return false;
    }

    if (hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
      return false;
    }

    const playState = playerStore.playState;
    const isPlayingOrLoading = playState === PlayerStatus.PLAYING || playState === PlayerStatus.LOADING;
    if (!isPlayingOrLoading) {
      return false;
    }

    const lastPlayableSignalAge = getSignalAge(lastPlayableSignalAt.value);
    // 使用恢复阶段窗口，判断是否应延迟进入 RECOVERING
    const shouldDefer = lastPlayableSignalAge <= REAL_DEVICE_RECOVERY_WINDOW_MS;

    if (shouldDefer) {
      logHealthMonitorDecisionDebug('hm-defer-recovery', 'HealthMonitor 命中轻微卡顿兜底，延后进入 RECOVERING', {
        playState,
        lastPlayableSignalAge,
        deferWindowMs: REAL_DEVICE_RECOVERY_WINDOW_MS
      });
    }

    return shouldDefer;
  }

  function hasHealthMonitorRecoveryEvidence(windowMs = 5000): boolean {
    return hasRecentStrongPlaybackSignal(windowMs) || hasRecentProgressSignal(windowMs);
  }

  /**
   * 判断播放器是否仍处于”真实活跃”状态
   *
   * @description
   * live-player / video 均要求：状态为 PLAYING 或 LOADING，且近期有播放信号。
   * 不允许仅凭 PLAYING 状态判定活跃——播放器可能 report PLAYING 但无实际流数据
   * （如直播未开始、空源播放），导致恢复/重试误判。
   *
   * ✅ v2.1.0 iOS 真机修复：
   * - iOS 真机 m3u8 直播场景下，播放器可能正常播放（有画面/声音）但状态卡在 LOADING
   * - timeupdate 信号可能延迟或不派发，导致信号窗口过期
   * - 此时应放宽判定：LOADING 状态长时间存在且有 playableSignal，视为正常活跃
   * - 增加 LOADING 持续时间检查，避免”刚进入 LOADING”被误判为活跃
   *
   * ✅ v2.0.0 修复：
   * - 真直播播放链路（含 m3u8 直播）使用 video 组件时，currentTime 可能长时间为 0，
   *   因此优先使用播放信号而非 video 进度推进；
   * - 回放/点播（含直播回放 mp4）仍按 currentTime / progress 推进判断活跃。
   */
  function isPlaybackActuallyActive(windowMs = 3000): boolean {
    const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
    const isLoading = playerStore.playState === PlayerStatus.LOADING;
    const hasSignal = hasRecentPlaybackSignal(windowMs);
    const platform = PlatformAdapter.getPlatform();
    const isError = playerStore.playState === PlayerStatus.ERROR;
    const isM3u8LiveStrategy = playbackStrategy.value.kind === 'mp-live-m3u8';

    // ✅ iOS 真机 m3u8 直播场景特殊处理
    // 问题：真机（iOS/Android）小程序 video + m3u8 直播可能正常播放（有画面/声音）但：
    //      - playState 卡在 LOADING 不派发 play
    //      - timeupdate 信号可能延迟或不派发
    //      - 导致 watchdog 检查时信号窗口过期，误判进入 DEGRADED
    //
    // 解决：真机环境下放宽判定，不依赖 iOS 专属
    // ✅ v2.1.2 修复：检测假信号模式（playableSignal 短 + strongSignal 长）
    if (isM3u8LiveStrategy) {
      const weakSignalWindow = Math.max(Math.min(windowMs, 4000), 1500);
      const hasWeakSignal = hasRecentPlayableSignal(weakSignalWindow);

      // ✅ 真机放宽（核心修复）：iOS 和 Android 真机都有此问题
      // 只要 playState 是 LOADING/PLAYING 且播放器已初始化，且有 playableSignal 在扩展窗口内，
      // 就视为正常活跃。
      //
      // 安全约束：
      // 1. playState 不能是 ERROR（播放器明确报错时不应放宽）
      // 2. initialized = true（播放器确实在工作）
      // 3. lastPlayableSignalAt 在扩展窗口内（有信号证据）
      // 4. ✅ v2.1.3 修复：m3u8 策略不依赖强信号检测
      //
      // ✅ v2.1.3 关键修正：
      // m3u8 真直播策略下，timeupdate 被 MpLiveM3u8PlaybackStrategy 标记为 IGNORE，
      // 意味着 lastStrongPlaybackSignalAt 永不更新，恒为 0（即 lastStrongAge === Infinity）。
      // 因此假信号检测的 "isFakeSignalPattern = lastPlayableAge < 5000 && lastStrongAge > 10000"
      // 在 play 事件超过 10 秒后会误触发，导致正常播放被误判为假信号。
      //
      // 解决方案：m3u8 策略跳过强信号检测，仅依赖 playableSignal（play 事件更新）。
      // 真机验证结论：play 是可靠事件，progress 是不可靠事件（仅日志），
      // playableSignal 由 play 事件更新，可作为 m3u8 策略的唯一活跃依据。
      const isRealDevice = platform.isIOS || platform.isAndroid;
      if (isRealDevice && !isError && (isLoading || isPlaying) && playerStore.initialized) {
        const lastPlayableAge =
          lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;

        // ✅ v2.1.3：m3u8 策略跳过强信号检测
        // 仅检查 playableSignal 是否在有效窗口内 + playState 正常
        const extendedPlayableWindow = getRelaxedPlayableSignalWindow();

        if (lastPlayableAge <= extendedPlayableWindow) {
          console.log('[useLiveRoomPage] 真机放宽判定生效（m3u8策略跳过强信号检测）', {
            platform: platform.platform,
            playState: playerStore.playState,
            initialized: playerStore.initialized,
            lastPlayableAge,
            strategy: 'mp-live-m3u8',
            extendedPlayableWindow
          });
          return true;
        }

        // playableSignal 超时，说明确实不活跃
        console.warn('[useLiveRoomPage] m3u8 策略 playableSignal 超时，判定不活跃', {
          lastPlayableAge,
          extendedPlayableWindow,
          playState: playerStore.playState
        });
        return false;
      }

      return (isPlaying || isLoading) && (hasSignal || hasWeakSignal);
    }

    return hasRecentVideoProgress(windowMs) && (isPlaying || isLoading);
  }

  /**
   * 播放会话是否已真正建立
   *
   * @description
   * 比 isPlaybackActuallyActive 更严格：
   * - 真直播播放链路下，loadedmetadata/canplay + loading 只能说明”开始拉流”，
   *   不能说明”已经真正播起来”
   * - 因此 init/retry 会话成功判定必须至少看到 play/timeupdate 这类强播放信号
   * - 回放/点播（含直播回放 mp4）仍复用较宽松的 VOD 判定
   *
   * ✅ iOS 真机放宽：与 isPlaybackActuallyActive 保持一致的放宽逻辑，
   * 确保 DEGRADED 观察期结束时也能正确判定。
   */
  function isPlaybackSessionConfirmed(windowMs = 3000): boolean {
    const platform = PlatformAdapter.getPlatform();
    const isError = playerStore.playState === PlayerStatus.ERROR;
    const isM3u8LiveStrategy = playbackStrategy.value.kind === 'mp-live-m3u8';

    // ✅ 真机放宽：与 isPlaybackActuallyActive 保持一致的放宽逻辑
    // 确保 DEGRADED 观察期、RECOVERING 恢复确认都能正确判定
    const isRealDevice = platform.isIOS || platform.isAndroid;
    if (isRealDevice && isM3u8LiveStrategy && !isError && playerStore.initialized) {
      const isLoading = playerStore.playState === PlayerStatus.LOADING;
      const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
      // 关键：必须检查 playState 是 LOADING 或 PLAYING
      if (isLoading || isPlaying) {
        const extendedPlayableWindow = getRelaxedPlayableSignalWindow();
        const lastPlayableSignalAge =
          lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;

        if (lastPlayableSignalAge <= extendedPlayableWindow) {
          return true;
        }
      }
    }

    if (isM3u8LiveStrategy) {
      const canUseWeakInitConfirmation = (() => {
        const runtimeProfile = getPlaybackRuntimeProfile();
        return (
          initSessionRunning.value &&
          runtimeProfile.platform === 'mp-weixin' &&
          runtimeProfile.playerKind === 'video' &&
          runtimeProfile.streamFormat === 'm3u8' &&
          runtimeProfile.isLive &&
          playerStore.initialized &&
          playerStore.playState === PlayerStatus.PLAYING &&
          hasRecentPlayableSignal(Math.min(windowMs, 1500))
        );
      })();

      return (
        playerStore.playState === PlayerStatus.PLAYING &&
        (hasRecentStrongPlaybackSignal(windowMs) || canUseWeakInitConfirmation)
      );
    }

    return isPlaybackActuallyActive(windowMs);
  }

  // PlaybackGuardScene 已从 types/resume.ts 导入，无需本地定义

  interface PlaybackGuardResult {
    scene: PlaybackGuardScene;
    windowMs: number;
    isActive: boolean;
    isConfirmed: boolean;
    shouldResolveSession: boolean;
    shouldSkipRetry: boolean;
    shouldSuppressError: boolean;
    shouldBlockOverlayShow: boolean;
    shouldHideOverlay: boolean;
    timeSinceLastActivity: number;
    playState: PlayerStatus;
    reason: string;
  }

  function resolveResumeCheckPlaybackScene(scene: ResumeCheckScene): PlaybackGuardScene {
    // retry-success 走 retry 口径，复用页面层已有“重试后是否已恢复正常播放”的判断链路；
    // 其余场景当前统一走 session 口径，后续如 page-show / network-up 需要差异化，可在这里继续扩展。
    if (scene === 'retry-success') {
      return PlaybackGuardScene.Retry;
    }

    return PlaybackGuardScene.Session;
  }

  function resolveResumeCheckCode(canResume: boolean, playbackGuard: PlaybackGuardResult): ResumeCheckCode {
    // code 只负责给调用方提供稳定分支依据：
    // - 已恢复：ok
    // - 播放器明确异常：player-error
    // - 播放器未进入可播放状态：player-not-playing
    // - 播放器已在播放链路里，但尚未达到“稳定正常播放”：playback-not-stable
    if (canResume) {
      return 'ok';
    }

    if (playbackGuard.playState === PlayerStatus.ERROR) {
      return InterruptionSource.PlayerError;
    }

    if (playbackGuard.playState !== PlayerStatus.PLAYING) {
      return 'player-not-playing';
    }

    return 'playback-not-stable';
  }

  /**
   * 播放判定内部引擎。
   *
   * @description
   * 这里统一收口所有“最近是否真的在播 / 是否已经完成会话确认”的底层事实，
   * 再按 scene 派生出：
   * - 是否允许判定会话成功
   * - 是否应该跳过重试
   * - 是否应该压制错误
   * - 是否应该拦截/关闭错误弹层
   *
   * 注意：
   * - 这是统一来源，但不是所有场景共用同一个布尔表达式；
   * - overlay-show 故意比 retry/error 更严格，避免把真正没播起来的场景误判成“正常播放”。
   */
  function getPlaybackGuardResult(scene: PlaybackGuardScene, windowMs = 3000): PlaybackGuardResult {
    const isActive = isPlaybackActuallyActive(windowMs);
    const isConfirmed = isPlaybackSessionConfirmed(windowMs);
    const timeSinceLastActivity = getTimeSinceLatestPlaybackActivity();

    const result: PlaybackGuardResult = {
      scene,
      windowMs,
      isActive,
      isConfirmed,
      shouldResolveSession: false,
      shouldSkipRetry: false,
      shouldSuppressError: false,
      shouldBlockOverlayShow: false,
      shouldHideOverlay: false,
      timeSinceLastActivity,
      playState: playerStore.playState as PlayerStatus,
      reason: 'inactive'
    };

    // ✅ 真机放宽判定变量（overlay-show / overlay-hide 共用）
    // 真机 m3u8 直播可能正常播放但 playState 卡在 LOADING，
    // 如果放宽生效（isActive = true），也应允许拦截错误弹层和隐藏弹层。
    const platform = PlatformAdapter.getPlatform();
    const isRealDevice = platform.isIOS || platform.isAndroid;
    const isLiveM3u8RelaxedStrategy = playbackStrategy.value.kind === 'mp-live-m3u8';
    const isRealDeviceRelaxedActive =
      isRealDevice && isLiveM3u8RelaxedStrategy && isActive && playerStore.initialized;

    switch (scene) {
      case PlaybackGuardScene.Session:
        result.shouldResolveSession = isConfirmed || isActive;
        result.reason = result.shouldResolveSession
          ? isConfirmed
            ? 'session-confirmed'
            : 'active-fallback'
          : 'session-not-ready';
        break;

      case PlaybackGuardScene.Retry:
      case PlaybackGuardScene.Refresh:
        result.shouldSkipRetry = isActive;
        result.reason = isActive ? 'playback-still-active' : 'retry-required';
        break;

      case PlaybackGuardScene.OverlayShow:
        // 错误弹层展示要比普通”活跃”判定更严格：
        // - 仅凭 LOADING + 最近弱信号（如 canplay/play 残留）不能说明真正恢复成功；
        // - 否则会出现”实际没播起来，但 fatal 弹层被误拦截并消失”的问题。
        //
        // 因此这里要求：
        // 1. 已达到严格会话确认；或
        // 2. 至少处于 PLAYING 且仍有活跃信号
        // 3. 真机放宽判定生效（isRealDeviceRelaxedActive）
        // 才允许拦截错误弹层。
        result.shouldBlockOverlayShow = isLiveM3u8RelaxedStrategy
          ? isConfirmed || (isActive && result.playState === PlayerStatus.PLAYING) || isRealDeviceRelaxedActive
          : isConfirmed || isActive;

        result.reason = result.shouldBlockOverlayShow
          ? isConfirmed
            ? 'session-confirmed'
            : isRealDeviceRelaxedActive
              ? 'real-device-relaxed-active'
              : 'playback-still-active'
          : isActive
            ? isLiveM3u8RelaxedStrategy
              ? 'loading-not-confirmed'
              : 'overlay-blocked-by-active-playback'
            : 'overlay-allowed';
        break;

      case PlaybackGuardScene.OverlayHide:
        // ✅ 真机放宽：与 overlay-show 保持一致，真机放宽生效时也应隐藏错误弹层
        result.shouldHideOverlay = isConfirmed || isActive || isRealDeviceRelaxedActive;
        result.reason = result.shouldHideOverlay
          ? isConfirmed
            ? 'session-confirmed'
            : isRealDeviceRelaxedActive
              ? 'real-device-relaxed-active'
              : 'playback-still-active'
          : 'overlay-keep';
        break;

      case PlaybackGuardScene.Waiting:
        if (!playbackStrategy.value.usesWaitingAsCoreRiskSignal) {
          result.shouldSuppressError = true;
          result.reason = 'waiting-non-core-signal';
        } else {
          result.shouldSuppressError = isActive;
          result.reason = isActive ? 'transient-waiting-during-active-playback' : 'waiting-needs-observe';
        }
        break;

      case PlaybackGuardScene.Error:
        result.shouldSuppressError = isActive;
        result.shouldSkipRetry = isActive;
        result.reason = isActive ? 'transient-error-during-active-playback' : 'error-needs-handle';
        break;
    }

    return result;
  }

  /**
   * 播放状态统一判定入口（业务层应优先使用该方法）。
   *
   * @description
   * 播放、错误处理、重试、弹层显示/关闭都应通过该入口获取判定结果，
   * 避免在页面层分散拼接 isPlaybackActuallyActive / isPlaybackSessionConfirmed。
   */
  function getPlaybackDecision(scene: PlaybackGuardScene, windowMs = 3000): PlaybackGuardResult {
    return getPlaybackGuardResult(scene, windowMs);
  }

  /**
   * 语义化包装：用于依赖”活跃播放”概念的模块（如 HealthMonitor / 错误处理）。
   *
   * @description
   * 真机 m3u8 直播场景放宽判定：
   * - 问题：真机（iOS/Android）timeupdate 信号不稳定，可能导致信号过期误判
   * - 解决：playState=LOADING/PLAYING + playableSignal 存在（放宽窗口到 20 秒）也视为活跃
   * - 避免误判进入 DEGRADED → RECOVERING → FATAL
   */
  function isPlaybackActiveByDecision(windowMs = 3000, options?: { forHealthMonitor?: boolean }): boolean {
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Error, windowMs);

    // ✅ 真机健康哨兵兜底：
    // 小程序真机 live/m3u8 场景下，播放器可能持续处于 PLAYING，但 timeupdate/progress 长时间不派发。
    // 此时仅依赖”最近信号时间”会把 HEALTHY 误判成 DEGRADED。
    // 对 HealthMonitor 单独放宽：只要已经完成过首播确认、当前仍是 PLAYING、且没有显式错误弹层/中断，
    // ✅ v2.1.2 修复：必须要求有 playableSignal（progress/playable 信号）才放宽
    // 真机播放器可能 emit play 但实际没播放（无 timeupdate/progress），不能只依赖 playState
    if (
      options?.forHealthMonitor &&
      isRealDeviceMiniProgramM3u8Live() &&
      hasConfirmedPlaybackOnce.value &&
      playerStore.initialized &&
      playerStore.playState === PlayerStatus.PLAYING &&
      !hasErrorOverlayShown.value &&
      activeInterruptionSources.size === 0
    ) {
      // ✅ v2.1.2 新增：检查 playableSignal 是否存在
      // playableSignal（progress/playable 事件）表示播放器正在缓冲/加载，是真实播放的证据
      // ✅ v2.1.3 修正：m3u8 策略不依赖强信号检测
      // 理由与 isPlaybackActuallyActive 相同：lastStrongPlaybackSignalAt 恒为 0，
      // 信号过期检测依赖 lastStrongAge === Infinity 会误判正常播放。
      const lastPlayableAge =
        lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;
      const playableWindow = getRelaxedPlayableSignalWindow({ forHealthMonitor: true });

      if (lastPlayableAge <= playableWindow) {
        logHealthMonitorDecisionDebug('hm-active-playing-fallback', 'HealthMonitor 活跃判定命中 PLAYING 兜底（有 playableSignal）', {
          windowMs,
          lastPlayableAge,
          playableWindow,
          strategy: 'mp-live-m3u8',
          decision: 'playing-fallback-active'
        });
        return true;
      }

      // playableSignal 超时，说明播放器不活跃
      // ✅ v2.1.3：m3u8 策略不再依赖强信号检测，直接判定不活跃
      logHealthMonitorDecisionDebug('hm-active-playing-fallback-rejected', 'HealthMonitor 活跃判定拒绝 PLAYING 兜底（playableSignal 超时）', {
        windowMs,
        lastPlayableAge,
        playableWindow,
        strategy: 'mp-live-m3u8',
        decision: 'playing-fallback-rejected',
        decisionReason: 'playable-signal-expired'
      });
      return false;
    }

    // ✅ 真机放宽判定（与 isPlaybackActuallyActive 保持完全一致的条件）
    const platform = PlatformAdapter.getPlatform();
    const isError = playerStore.playState === PlayerStatus.ERROR;
    const isRealDevice = platform.isIOS || platform.isAndroid;
    // 关键：使用与 isPlaybackActuallyActive 相同的条件
    if (isRealDevice && playbackStrategy.value.kind === 'mp-live-m3u8' && !isError && playerStore.initialized) {
      const isLoading = playerStore.playState === PlayerStatus.LOADING;
      const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
      if (isLoading || isPlaying) {
        const extendedPlayableWindow = getRelaxedPlayableSignalWindow({
          forHealthMonitor: options?.forHealthMonitor
        });
        const lastPlayableSignalAge =
          lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;

        // ✅ v2.1.3 修正：m3u8 策略不依赖强信号检测
        // 仅检查 playableSignal 是否在有效窗口内
        if (lastPlayableSignalAge <= extendedPlayableWindow) {
          if (options?.forHealthMonitor) {
            logHealthMonitorDecisionDebug('hm-active-relaxed-window', 'HealthMonitor 活跃判定命中真机放宽窗口', {
              windowMs,
              extendedPlayableWindow,
              lastPlayableSignalAge,
              strategy: 'mp-live-m3u8',
              decision: 'relaxed-playable-window-active'
            });
          }
          return true;
        }

        // playableSignal 超时，说明不活跃
        logHealthMonitorDecisionDebug('hm-active-relaxed-window-expired', 'HealthMonitor 放宽窗口判定拒绝（playableSignal 超时）', {
          windowMs,
          extendedPlayableWindow,
          lastPlayableSignalAge,
          strategy: 'mp-live-m3u8',
          decision: 'playable-signal-expired'
        });
        return false;
      }
    }

    if (options?.forHealthMonitor && !playbackGuard.isActive) {
      logHealthMonitorDecisionDebug('hm-active-false', 'HealthMonitor 活跃判定失败', {
        windowMs,
        decision: 'inactive',
        decisionReason: playbackGuard.reason
      });
    }

    return playbackGuard.isActive;
  }

  /**
   * 语义化包装：用于依赖”严格会话确认”概念的模块（如 HealthMonitor / 首播确认）。
   *
   * @description
   * 真机 m3u8 直播场景放宽判定：
   * - 问题：真机（iOS/Android）timeupdate 信号不稳定，导致 isConfirmed 始终 false
   * - 解决：playState=LOADING/PLAYING + playableSignal 存在（放宽窗口到 20 秒）也视为已确认
   * - 避免奖励链路未开放问题
   */
  function isPlaybackConfirmedByDecision(windowMs = 3000, options?: { forHealthMonitor?: boolean }): boolean {
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, windowMs);
    const isHealthMonitorRecoveryPhase =
      options?.forHealthMonitor &&
      (healthMonitor.state.value === HealthState.DEGRADED ||
        healthMonitor.state.value === HealthState.RECOVERING ||
        healthMonitor.state.value === HealthState.FATAL ||
        healthMonitor.state.value === HealthState.STREAM_PENDING);
    const hasRecoveryEvidence = hasHealthMonitorRecoveryEvidence(Math.max(windowMs, 3000));

    // ✅ 真机健康哨兵兜底：
    // 对 HealthMonitor 而言，已经确认过且当前稳定处于 PLAYING 的真机小程序直播，
    // 比”最近是否收到 timeupdate/progress”更可靠。
    // 仅在 HealthMonitor 消费该判断时放宽，避免误进 DEGRADED/RECOVERING。
    // ✅ v2.1.2 修复：必须要求有 playableSignal 才放宽
    if (
      options?.forHealthMonitor &&
      isRealDeviceMiniProgramM3u8Live() &&
      hasConfirmedPlaybackOnce.value &&
      playerStore.initialized &&
      playerStore.playState === PlayerStatus.PLAYING &&
      (!isHealthMonitorRecoveryPhase || hasRecoveryEvidence) &&
      !hasErrorOverlayShown.value &&
      activeInterruptionSources.size === 0
    ) {
      // ✅ v2.1.2 新增：检查 playableSignal
      const lastPlayableAge =
        lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;
      const playableWindow = getRelaxedPlayableSignalWindow({ forHealthMonitor: true });

      if (lastPlayableAge <= playableWindow) {
        logHealthMonitorDecisionDebug('hm-confirmed-playing-fallback', 'HealthMonitor 确认判定命中 PLAYING 兜底（有 playableSignal）', {
          windowMs,
          lastPlayableAge,
          playableWindow,
          decision: isHealthMonitorRecoveryPhase
            ? 'playing-fallback-confirmed-with-recovery-evidence'
            : 'playing-fallback-confirmed',
          hasRecoveryEvidence
        });
        return true;
      }

      // ✅ v2.1.2 新增：无 playableSignal 时拒绝放宽
      logHealthMonitorDecisionDebug('hm-confirmed-playing-fallback-rejected', 'HealthMonitor 确认判定拒绝 PLAYING 兜底（无 playableSignal）', {
        windowMs,
        lastPlayableAge,
        playableWindow,
        decision: 'playing-fallback-rejected',
        decisionReason: 'no-playable-signal',
        hasRecoveryEvidence
      });
    }

    // ✅ 真机放宽判定（与 isPlaybackSessionConfirmed 保持完全一致的条件）
    const platform = PlatformAdapter.getPlatform();
    const isError = playerStore.playState === PlayerStatus.ERROR;
    const isRealDevice = platform.isIOS || platform.isAndroid;
    if (isRealDevice && playbackStrategy.value.kind === 'mp-live-m3u8' && !isError && playerStore.initialized) {
      const isLoading = playerStore.playState === PlayerStatus.LOADING;
      const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
      if (isLoading || isPlaying) {
        const extendedPlayableWindow = getRelaxedPlayableSignalWindow({
          forHealthMonitor: options?.forHealthMonitor
        });
        const lastPlayableSignalAge =
          lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;

        // ✅ v2.1.3 修正：m3u8 策略不依赖强信号检测
        // 仅检查 playableSignal 是否在有效窗口内
        if (lastPlayableSignalAge <= extendedPlayableWindow) {
          if (options?.forHealthMonitor && isHealthMonitorRecoveryPhase && !hasRecoveryEvidence) {
            logHealthMonitorDecisionDebug(
              'hm-confirmed-relaxed-window-blocked',
              'HealthMonitor 恢复确认命中放宽窗口，但缺少恢复证据，拒绝提前判定恢复成功',
              {
                windowMs,
                extendedPlayableWindow,
                lastPlayableSignalAge,
                strategy: 'mp-live-m3u8',
                hasRecoveryEvidence,
                lastProgressSignalAge: getSignalAge(lastProgressSignalAt.value)
              }
            );
          } else {
            if (options?.forHealthMonitor) {
              logHealthMonitorDecisionDebug('hm-confirmed-relaxed-window', 'HealthMonitor 确认判定命中真机放宽窗口', {
                windowMs,
                extendedPlayableWindow,
                lastPlayableSignalAge,
                strategy: 'mp-live-m3u8',
                decision: 'relaxed-playable-window-confirmed'
              });
            }
            return true;
          }
        }
      }
    }

    if (options?.forHealthMonitor && !playbackGuard.isConfirmed) {
      logHealthMonitorDecisionDebug('hm-confirmed-false', 'HealthMonitor 确认判定失败', {
        windowMs,
        decision: 'unconfirmed',
        decisionReason: playbackGuard.reason
      });
    }

    return playbackGuard.isConfirmed;
  }

  /**
   * 统一输出播放状态诊断日志。
   *
   * @description
   * - 正常播放：最近存在真实播放信号，且当前未进入 fatal / 覆盖层错误态。
   * - 播放异常：没有拿到真实播放信号，或已进入 fatal / 错误覆盖层。
   * - timeupdate 频率较高，因此这里做签名去重 + 时间节流，避免控制台被刷屏。
   * - 正常播放日志 10s 一次，异常日志 3s 一次，显式错误日志通过 force 立即输出。
   */
  function logPlaybackStatusDebug(
    scene: 'timeupdate' | 'error',
    playbackGuard: PlaybackGuardResult,
    extra?: Record<string, unknown>,
    options?: { force?: boolean }
  ): void {
    const now = Date.now();
    const healthState = healthMonitor.state.value;
    const isNormalPlaying =
      (playbackGuard.isConfirmed || playbackGuard.isActive) &&
      !hasErrorOverlayShown.value &&
      healthState !== HealthState.FATAL;
    const throttleMs = isNormalPlaying
      ? PLAYBACK_STATUS_NORMAL_LOG_THROTTLE_MS
      : PLAYBACK_STATUS_ABNORMAL_LOG_THROTTLE_MS;
    const statusLabel = isNormalPlaying ? '正常播放' : '播放异常';
    const signature = [
      scene,
      statusLabel,
      playbackGuard.playState,
      healthState,
      playbackGuard.reason,
      String(hasErrorOverlayShown.value),
      String(showPlayerErrorOverlay.value),
      String(healthMonitor.isErrorOverlayVisible)
    ].join('|');

    if (
      !options?.force &&
      signature === lastPlaybackStatusDebugSignature &&
      now - lastPlaybackStatusDebugAt < throttleMs
    ) {
      return;
    }

    lastPlaybackStatusDebugSignature = signature;
    lastPlaybackStatusDebugAt = now;

    const logger = isNormalPlaying ? console.log : console.warn;
    logger(`[useLiveRoomPage] 播放状态诊断: ${statusLabel}`, {
      scene,
      playState: playbackGuard.playState,
      healthState,
      isConfirmed: playbackGuard.isConfirmed,
      isActive: playbackGuard.isActive,
      hasErrorOverlay: hasErrorOverlayShown.value,
      overlayVisible: showPlayerErrorOverlay.value,
      legacyOverlayVisible: healthMonitor.isErrorOverlayVisible,
      timeSinceLastActivity: playbackGuard.timeSinceLastActivity,
      reason: playbackGuard.reason,
      ...extra
    });
  }

  /**
   * 判断是否为 m3u8 真直播流（使用 video 组件播放）
   *
   * @description
   * 明确排除直播回放：
   * - 真直播 m3u8：走直播恢复 / 稳定窗口 / 推流观察链路
   * - 直播回放 m3u8/mp4：统一按回放/点播链路处理
   */
  function isM3u8LiveStream(): boolean {
    return playbackStrategy.value.kind === 'mp-live-m3u8';
  }

  /**
   * 统一处理播放活跃信号（play/timeupdate/canplay）
   *
   * @description
   * - 更新最近活跃时间，用于会话成功判定与恢复超时兜底
   * - 委托 HealthMonitor 处理状态转换
   */
  function onPlaybackSignal(signal: 'play' | 'timeupdate' | 'canplay' | 'loadedmetadata'): void {
    const signalDecision = playbackStrategy.value.getSignalDecision(signal);

    if (signalDecision.markPlayable) {
      lastPlayableSignalAt.value = Date.now();
      markActiveSourceProbeRecovered(`signal:${signal}`);
    }

    // 小程序 video + m3u8 真直播场景下，play/canplay/loadedmetadata 都可能早于真实出流，
    // 甚至在后续被 pause()/AbortError 立即打断。
    // 首播 STREAM_PENDING 轮询阶段必须继续只认 timeupdate，
    // 否则轮询重建后抛出的 play/canplay 会把状态误抬到 HEALTHY，
    // 随后又因没有持续播放信号被 watchdog 打回 DEGRADED/RECOVERING。
    if (!signalDecision.syncHealthMonitor) {
      logPlaybackEventDebug(
        `signal-${signal}-weak-only`,
        {
          skippedHealthMonitorSync: true,
          reason: playbackStrategy.value.kind
        },
        { throttleMs: 0 }
      );
      return;
    }

    // ✅ 关键门控：playState = ERROR 时的残留信号处理
    // 问题场景：
    // 1. 播放器发生 bufferStalledError → playState = ERROR（但 HealthMonitor 保持 HEALTHY，因为 IGNORE 策略）
    // 2. 播放器仍在发送 timeupdate 信号（残留信号）
    // 3. onPlaybackSignal → restartWatchdog → 9秒后检查 isPlaybackActive
    // 4. isPlaybackActive 因为 playState = ERROR 返回 false → 误判"无播放信号"进入 DEGRADED
    //
    // 解决方案：
    // - 如果 HealthMonitor 状态为 HEALTHY 且 playState = ERROR，不传递信号给 HealthMonitor
    // - 这是"残留信号"场景，不应该影响健康判断
    // - 播放器应该等待错误处理流程（如果错误是 IGNORE 策略，播放器可能自行恢复）
    //
    // 例外情况：
    // - DEGRADED/RECOVERING/STREAM_PENDING/FATAL 状态下仍需传递信号，以便恢复判定
    const healthState = healthMonitor.state.value;
    const playState = playerStore.playState;
    const isResidualSignalDuringError = healthState === HealthState.HEALTHY && playState === PlayerStatus.ERROR;

    if (isResidualSignalDuringError) {
      console.log('[useLiveRoomPage] 播放器 ERROR 状态下的残留信号，跳过 HealthMonitor 信号同步', {
        signal,
        healthState,
        playState
      });
      // 注意：仍然更新 lastActiveTime/lastStrongPlaybackSignalAt，因为信号确实存在
      // 但不传递给 HealthMonitor，避免误判
      lastActiveTime.value = Date.now();
      if (signalDecision.markStrong) {
        lastStrongPlaybackSignalAt.value = lastActiveTime.value;
      }
      logPlaybackEventDebug(`signal-${signal}-during-error`, {
        skippedHealthMonitorSync: true
      });
      return;
    }

    lastActiveTime.value = Date.now();
    if (signalDecision.markStrong) {
      lastStrongPlaybackSignalAt.value = lastActiveTime.value;
    }
    logPlaybackEventDebug(`signal-${signal}`, undefined, {
      throttleMs: signal === 'timeupdate' ? 5000 : 0
    });
    // 委托 HealthMonitor 处理（替代原来的 clearIgnoreObserveTimer 等）
    if (signalDecision.syncHealthMonitor) {
      healthMonitor.onPlaybackSignal(signal);
    }
  }

  function hideLoading(): void {
    PlatformAdapter.hideLoading();
  }

  /**
   * 清理可恢复错误残留，避免 playerStore.error 长时间滞留阻断后续恢复门禁。
   *
   * @description
   * handleError 会先把错误写入 playerStore，供分类器和 UI 使用。
   * 但对于 IGNORE / SHIELD / RETRY / POLLING_RETRY 这类“可恢复/无需弹层”的路径，
   * 若 error 对象不及时清掉，则：
   * - playerStore.hasError 会持续为 true
   * - PlayerWatchGate.checkCanResume() 会误判“播放器仍有错误”
   * - 后续页面恢复 / 重试成功后的统计恢复会被无意义阻断
   *
   * 这里仅清理 error 对象；是否恢复 playState 由调用方按场景决定。
   */
  function clearRecoverablePlayerError(reason: string, options?: { restorePlayState?: PlayerStatus | null }): void {
    const shouldClearError = playerStore.error !== null;
    const restorePlayState = options?.restorePlayState ?? null;
    const shouldRestorePlayState = restorePlayState !== null && playerStore.playState === PlayerStatus.ERROR;

    if (!shouldClearError && !shouldRestorePlayState) {
      return;
    }

    if (shouldClearError) {
      playerStore.setError(null);
    }

    if (shouldRestorePlayState && restorePlayState) {
      playerStore.updatePlayState(restorePlayState);
    }

    console.log('[useLiveRoomPage] 清理可恢复错误残留', {
      reason,
      restoredPlayState: shouldRestorePlayState ? restorePlayState : null
    });
  }

  function clearUnexpectedPauseRecoveryProbe(reason: string): void {
    if (!unexpectedPauseRecoveryTimer) {
      return;
    }

    globalTimerRegistry.clearTimeout(unexpectedPauseRecoveryTimer);
    unexpectedPauseRecoveryTimer = null;
    console.log('[useLiveRoomPage] 清理非预期暂停自动恢复探测', {
      reason,
      playState: playerStore.playState,
      healthState: healthMonitor.state.value
    });
  }

  function getUnexpectedPauseRecoveryBlockReason(): string | null {
    if (!isRealDeviceMiniProgramM3u8Live()) return 'not-real-device-mini-program-m3u8-live';
    if (!hasConfirmedPlaybackOnce.value) return 'playback-not-confirmed';
    if (!playerStore.initialized) return 'player-not-initialized';
    if (playerStore.playState !== PlayerStatus.PAUSED) return `playstate-${playerStore.playState}`;
    if (courseStatus.value !== CourseStatusEnum.success || isCourseEnded.value) return 'course-not-active';
    if (!isNetworkAvailable.value) return 'network-unavailable';
    if (hasErrorOverlayShown.value) return 'overlay-visible';
    if (isRefreshingPlayer.value) return 'refreshing-player';
    if (healthMonitor.state.value !== HealthState.HEALTHY) return `health-${healthMonitor.state.value}`;
    if (activeInterruptionSources.size > 0) return `interrupted-${[...activeInterruptionSources].join(',')}`;

    const timeSinceLastActivity = getTimeSinceLatestPlaybackActivity();
    if (timeSinceLastActivity > UNEXPECTED_PAUSE_RECOVERY_SIGNAL_MAX_AGE_MS) {
      return `stale-signal-${timeSinceLastActivity}`;
    }

    if (Date.now() - lastUnexpectedPauseRecoveryAt < UNEXPECTED_PAUSE_RECOVERY_COOLDOWN_MS) {
      return 'cooldown';
    }

    return null;
  }

  function scheduleUnexpectedPauseRecoveryProbe(): void {
    clearUnexpectedPauseRecoveryProbe('reschedule');

    const blockReason = getUnexpectedPauseRecoveryBlockReason();
    if (blockReason) {
      return;
    }

    console.log('[useLiveRoomPage] 检测到非预期暂停候选，准备自动恢复探测', {
      delayMs: UNEXPECTED_PAUSE_RECOVERY_DELAY_MS,
      playState: playerStore.playState,
      healthState: healthMonitor.state.value,
      timeSinceLastActivity: getTimeSinceLatestPlaybackActivity()
    });

    unexpectedPauseRecoveryTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        unexpectedPauseRecoveryTimer = null;

        const latestBlockReason = getUnexpectedPauseRecoveryBlockReason();
        if (latestBlockReason) {
          console.log('[useLiveRoomPage] 非预期暂停自动恢复已取消', {
            reason: latestBlockReason,
            playState: playerStore.playState,
            healthState: healthMonitor.state.value
          });
          return;
        }

        lastUnexpectedPauseRecoveryAt = Date.now();
        console.warn('[useLiveRoomPage] 检测到播放器非预期暂停，触发自动恢复', {
          playState: playerStore.playState,
          healthState: healthMonitor.state.value,
          timeSinceLastActivity: getTimeSinceLatestPlaybackActivity()
        });

        void handleRefreshPlayer().catch((error) => {
          console.warn('[useLiveRoomPage] 非预期暂停自动恢复失败:', error);
        });
      },
      UNEXPECTED_PAUSE_RECOVERY_DELAY_MS,
      'UseLiveRoomPage-UnexpectedPauseRecovery'
    );
  }

  function isRecoverableIgnoredStallError(error: any): boolean {
    const message = String(error?.errMsg || error?.message || '').toLowerCase();
    return (
      message.includes('bufferstallederror') ||
      message.includes('bufferseekoverhole') ||
      message.includes('buffernudgeonstall')
    );
  }

  function shouldPromoteIgnoredErrorToEarlyDegraded(
    error: any,
    options?: { preErrorPlayState?: PlayerStatus; preErrorIsActive?: boolean }
  ): boolean {
    if (!isRealDeviceMiniProgramM3u8Live()) return false;
    if (!hasConfirmedPlaybackOnce.value) return false;
    if (healthMonitor.state.value !== HealthState.HEALTHY) return false;
    if (hasErrorOverlayShown.value) return false;
    if (activeInterruptionSources.size > 0) return false;
    if (!isRecoverableIgnoredStallError(error)) return false;

    const preErrorPlayState = options?.preErrorPlayState;
    const hasWaitingLikeSignal =
      preErrorPlayState === PlayerStatus.LOADING ||
      (preErrorPlayState === PlayerStatus.PLAYING && options?.preErrorIsActive === true);

    return hasWaitingLikeSignal;
  }

  /**
   * 统一暂停页面级活动（中断源追踪版）。
   *
   * @description
   * 使用 Set 追踪所有活跃的中断源，确保：
   * - 首个源触发时执行暂停操作（仅一次）
   * - 后续源叠加时跳过（已暂停）
   *
   * 中断源：page-hide（页面隐藏）、audio-interruption（电话/闹钟）、network-down（断网）
   */
  // 后台打断后的手动重试态快照：仅用于 page-hide / audio-interruption 场景。
  function clearBackgroundInterruptedRetrySnapshot(reason: string): void {
    if (!backgroundInterruptedRetrySnapshot.value) {
      return;
    }

    console.log('[useLiveRoomPage] 清理后台打断的手动重试快照', {
      reason,
      mode: backgroundInterruptedRetrySnapshot.value.mode,
      capturedAt: backgroundInterruptedRetrySnapshot.value.capturedAt
    });
    backgroundInterruptedRetrySnapshot.value = null;
  }

  function resolveManualRetryMessage(mode: BackgroundInterruptedRetryMode): string {
    const existingMessage = String(
      playerErrorMessage.value || pendingPlayerErrorMessage.value || playerStore.error?.message || playerStore.error?.errMsg || ''
    ).trim();

    if (existingMessage) {
      return existingMessage;
    }

    if (mode === 'stream_pending') {
      return '直播流恢复已中断，请点击重试';
    }

    if (mode === 'recovering') {
      return '播放恢复已中断，请点击重试';
    }

    return '当前播放异常，请点击重试';
  }

  function captureBackgroundInterruptedRetrySnapshot(source: InterruptionSource): void {
    if (source !== InterruptionSource.PageHide && source !== InterruptionSource.AudioInterruption) {
      return;
    }

    const healthState = healthMonitor.state.value;
    const overlayMode = playerOverlayMode.value;
    const hasVisibleOverlay = showPlayerErrorOverlay.value;
    const isPlayerError = playerStore.playState === PlayerStatus.ERROR;

    let mode = resolveBackgroundInterruptedRetryModeFromOverlay(overlayMode, hasVisibleOverlay);
    if (!mode && healthState === HealthState.DEGRADED) {
      // 用户可能在 DEGRADED -> RECOVERING/FATAL 之前就切后台，
      // 这时若直接 reset 恢复链路，会丢失后续升级到手动恢复入口的机会。
      mode = 'recovering';
    } else if (!mode && healthState === HealthState.RECOVERING) {
      mode = 'recovering';
    } else if (!mode && healthState === HealthState.STREAM_PENDING) {
      mode = 'stream_pending';
    } else if (!mode && isPlayerError) {
      mode = 'recovering';
    }

    if (!mode) {
      clearBackgroundInterruptedRetrySnapshot(`skip-capture:${source}`);
      return;
    }

    backgroundInterruptedRetrySnapshot.value = {
      mode,
      message: resolveManualRetryMessage(mode),
      capturedAt: Date.now()
    };

    console.log('[useLiveRoomPage] 记录后台打断的手动重试快照', {
      source,
      mode,
      overlayMode,
      hasVisibleOverlay,
      playState: playerStore.playState,
      healthState
    });
  }

  function showManualRetryOverlayAfterResume(message: string): void {
    if (isRefreshingPlayer.value) {
      console.warn('[useLiveRoomPage] 手动刷新进行中，跳过恢复后手动重试弹层降级');
      return;
    }

    const finalMessage =
      String(message || resolveManualRetryMessage('recovering')).trim() || '当前播放异常，请点击重试';
    const manualRetryError: PlayerError = {
      code: 'BACKGROUND_INTERRUPTED_RETRY',
      message: finalMessage,
      errMsg: finalMessage,
      fatal: true,
      type: 'background-interrupted-retry',
      playerType: resolvedPlayerType.value,
      src: effectivePlaybackUrl.value || rawSourceUrl.value
    };

    resetPlaybackTracking();
    pendingPlayerErrorMessage.value = finalMessage;
    playerStore.setError(manualRetryError);
    playerStore.updatePlayState(PlayerStatus.ERROR);
    updateM3u8LiveRuntimeState('fatal', 'background-interrupted-manual-retry');
    presentPlayerOverlay('fatal', finalMessage);

    console.warn('[useLiveRoomPage] 页面恢复后降级为手动重试态', {
      message: finalMessage,
      healthState: healthMonitor.state.value
    });
  }

  function downgradeToManualRetryAfterResume(message: string): void {
    // 手动重试兜底态下，不应继续保留红包/完播奖励的恢复态倒计时。
    features.pauseRewardActivities();
    showManualRetryOverlayAfterResume(message);
    // 重启页面级 UI 定时器（仅未开播倒计时/轮询），不恢复业务计时器
    ui.restartTimers();
  }

  /**
   * 统一暂停“播放相关业务活动”。
   *
   * @description
   * 页面层只表达：
   * - watch session 应按哪种语义暂停
   * - 奖励活动应统一暂停
   *
   * 具体是页面 hide 语义，还是播放异常语义，交由参数决定：
   * - `page-hide`：按页面进入后台处理，清理恢复/重试状态并暂停 watch session
   * - `playback-interruption`：按播放中断处理，仅暂停 watch session 并保留后续恢复编排
   * - `none`：仅暂停奖励活动，不触碰 watch session（例如 player-error 已由其它链路接管）
   *
   * 这样可以避免 pausePageActivities() 与 pausePlaybackRelatedActivities()
   * 在页面层继续散落重复的暂停动作。
   */
  function pausePlaybackBusinessActivities(options: {
    watchSessionPause: WatchSessionPauseSemantic;
  }): void {
    // 页面层统一只表达“暂停奖励活动”，不再关心内部是红包还是完播奖励倒计时。
    features.pauseRewardActivities();

    if (options.watchSessionPause === 'none') {
      return;
    }

    if (options.watchSessionPause === WatchSessionPauseSemantic.PageHide) {
      // 页面暂停时统一清理所有恢复/重试状态，避免后台阶段仍继续尝试自动恢复。
      resetAllRecoveryState();
      pauseForPageHide();
      return;
    }

    clearDelayedHealthyResumeTimer();
    clearDeferredResumePoller();
    clearTrackingConsistencyRepairTimer();
    pauseWatchSessionForPlaybackInterruption();
    lastPlaybackInterruptionResumeReason = '';
    lastPlaybackInterruptionAt = Date.now(); // 记录中断时刻，用于稳定窗口判断
  }

  /**
   * 统一暂停页面级活动（中断源追踪版）。
   *
   * @description
   * ✅ v2.1.6 新增策略感知暂停：
   * - mp4 回放策略：主动调用 player.pause()，减少后台资源消耗
   * - m3u8 直播策略：保持推流，不暂停播放器（依赖 HealthMonitor 自动恢复）
   */
  function pausePageActivities(source: InterruptionSource): void {
    clearUnexpectedPauseRecoveryProbe(`pause-page:${source}`);
    const wasEmpty = activeInterruptionSources.size === 0;
    activeInterruptionSources.add(source);

    if (source === InterruptionSource.NetworkDown) {
      isNetworkAvailable.value = false;
    }

    captureBackgroundInterruptedRetrySnapshot(source);

    // 仅首个中断源触发时执行暂停（幂等保护）
    if (!wasEmpty) return;

    console.log('[useLiveRoomPage] 暂停页面活动，中断源:', source, '当前活跃源:', [...activeInterruptionSources]);

    // ✅ v2.1.6 策略感知：mp4 回放策略主动暂停播放器
    // 原因：后台播放浪费资源，恢复时从暂停位置继续，无跳帧
    // m3u8 直播策略保持推流，不暂停播放器（避免断流后恢复延迟高）
    if (source !== InterruptionSource.PlayerError) {
      const strategy = playbackStrategy.value.kind;
      if (strategy === 'mp-live-replay-mp4') {
        console.log('[useLiveRoomPage] mp4策略：主动暂停播放器，中断源:', source);
        playerBridge.pause().catch(e => {
          console.warn('[useLiveRoomPage] mp4暂停播放器失败:', e);
        });
      } else {
        console.log('[useLiveRoomPage] m3u8策略：保持推流，不暂停播放器，中断源:', source);
      }
    }

    // player-error 只需要暂停奖励活动；
    // watch session 的暂停/恢复由播放异常链路统一管理，避免和页面 hide 语义重复叠加。
    pausePlaybackBusinessActivities({
      watchSessionPause: source === InterruptionSource.PlayerError ? WatchSessionPauseSemantic.None : WatchSessionPauseSemantic.PageHide
    });
  }

  /**
   * 统一恢复页面级活动（中断源追踪版）。
   *
   * @description
   * 清除对应的中断源，仅当所有源都清除后才执行恢复：
   * - page-show 清除 page-hide
   * - audio-end 清除 audio-interruption
   * - network-up 清除 network-down
   *
   * 恢复操作通过 Promise 锁防止并发重复执行。
   */
  async function resumePageActivities(reason: ResumeReason): Promise<void> {
    const source = resumeToPauseMap[reason];
    activeInterruptionSources.delete(source);

    if (reason === ResumeReason.NetworkUp) {
      isNetworkAvailable.value = true;
    }

    tryReleaseRecoveredPlayerErrorInterruption(`resume-page:${reason}`);

    // ✅ 开播倒计时优先恢复：不依赖中断源状态和播放验证
    // 原因：开播倒计时是 UI 层状态，与播放状态无关，应立即恢复
    // 修复：小窗口恢复后倒计时不恢复的问题
    ui.restartTimers();

    // 仍有活跃中断源 → 不恢复播放相关活动（观看计时、奖励倒计时）
    if (activeInterruptionSources.size > 0) {
      console.log('[useLiveRoomPage] 恢复请求被挂起，仍有活跃中断源:', [...activeInterruptionSources]);
      return;
    }

    // Promise 锁防重入（onShow、audioEnd、networkUp 可能同时触发）
    if (resumePageFlowPromise) {
      return resumePageFlowPromise;
    }

    console.log('[useLiveRoomPage] 执行恢复，恢复原因:', reason);
    resumePageFlowPromise = (async () => {
      try {
        let pageResumeStatus: CourseStatusEnum | undefined;

        // ✅ v2.1.6 策略感知：mp4 回放策略主动恢复播放器
        // 原因：暂停后恢复时从暂停位置继续，无需等待信号自恢复
        // m3u8 直播策略保持依赖 HealthMonitor / M3u8ActiveProbeRecovery 自动恢复
        const strategy = playbackStrategy.value.kind;
        const shouldResumePlayer = reason !== ResumeReason.ErrorCleared
          && strategy === 'mp-live-replay-mp4';

        if (shouldResumePlayer) {
          console.log('[useLiveRoomPage] mp4策略：主动恢复播放器，恢复原因:', reason);
          try {
            await playerBridge.play();
            // 主动恢复成功，更新播放活跃信号
            lastActiveTime.value = Date.now();
            lastPlayableSignalAt.value = Date.now();
          } catch (e) {
            console.warn('[useLiveRoomPage] mp4恢复播放器失败:', e);
          }
        } else if (reason !== ResumeReason.ErrorCleared) {
          console.log('[useLiveRoomPage] m3u8策略：依赖自动恢复链路，恢复原因:', reason);
        }

        if (reason !== ResumeReason.ErrorCleared) {
          const pageResult = await resumeForPageShow();
          pageResumeStatus = pageResult?.prefetchedStatus;
        }
        // watch session 和奖励恢复统一依赖 isStableNormalPlayback() 判断：
        // - restoreWatchSession: true（默认）恢复 watch session
        // - pageResumeStatus: 传入时使用 resumeWatchSessionForPageShow（带三阶段门禁）
        const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);
        const canResumeNormally = isStableNormalPlayback(playbackGuard.windowMs, playbackGuard);
        const interruptedRetrySnapshot = backgroundInterruptedRetrySnapshot.value;
        const canResumeAfterInterruptedRetry = interruptedRetrySnapshot
          ? isStablePlaybackAfterBackgroundInterruption(playbackGuard.windowMs, playbackGuard)
          : canResumeNormally;

        if (interruptedRetrySnapshot && !canResumeAfterInterruptedRetry) {
          armDeferredResumePoller(reason);
          ui.restartTimers();
          return;
        }

        if (reason === ResumeReason.NetworkUp && !canResumeNormally && !interruptedRetrySnapshot) {
          const isPlayerError = playerStore.playState === PlayerStatus.ERROR;
          if (isPlayerError) {
            downgradeToManualRetryAfterResume('当前播放异常，请点击重试');
            return;
          }
        }

        const resumed = await resumePlaybackRelatedActivities(`page-${reason}`, playbackGuard, {
          restoreWatchSession: true,
          pageResumeStatus
        });

        if (interruptedRetrySnapshot) {
          if (resumed) {
            clearBackgroundInterruptedRetrySnapshot(`resume:${reason}`);
          } else {
            armDeferredResumePoller(reason);
            ui.restartTimers();
            return;
          }
        }

        if (reason === ResumeReason.NetworkUp && !interruptedRetrySnapshot && !resumed) {
          const isPlayerError = playerStore.playState === PlayerStatus.ERROR;
          if (isPlayerError) {
            downgradeToManualRetryAfterResume('当前播放异常，请点击重试');
            return;
          }
        }
        // 重启倒计时等 UI 定时器（OS 挂起/电话中断期间 setInterval 可能已失效）
        if (!resumed) {
          armDeferredResumePoller(reason);
        }
        ui.restartTimers();
      } finally {
        resumePageFlowPromise = null;
      }
    })();

    return resumePageFlowPromise;
  }

  /**
   * 基于 video 真实进度推进恢复观看计时。
   *
   * @description
   * 微信小程序真机接打电话返回后，video 可能已经继续播放，但不会重新派发 play。
   * 这里以 currentTime 持续推进作为“已恢复播放”的事实信号，补触发观看计时恢复。
   * 仅用于回放/点播链路（含直播回放 mp4）；真直播播放链路仍以播放信号为准。
   */
  async function recoverTrackingFromVideoProgress(): Promise<void> {
    if (isTrueLivePlaybackFlow.value || isTracking.value || isRecoveringTrackingFromVideoProgress) {
      return;
    }

    if (!isNetworkAvailable.value || hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
      return;
    }

    isRecoveringTrackingFromVideoProgress = true;
    try {
      await resumePlaybackRelatedActivities(ResumeScene.VideoProgress, getPlaybackDecision(PlaybackGuardScene.Session, 3000));
    } catch (error) {
      console.warn('[useLiveRoomPage] 基于 video 进度恢复观看计时失败:', error);
    } finally {
      isRecoveringTrackingFromVideoProgress = false;
    }
  }

  /**
   * 清理当前播放会话的 timeout/poller
   *
   * @description
   * 所有会话结束路径（成功/失败/被覆盖）都必须调用，避免旧会话残留轮询污染新会话。
   */
  function clearPlaybackSessionTimers(): void {
    if (playbackSessionTimeout) {
      globalTimerRegistry.clearTimeout(playbackSessionTimeout);
      playbackSessionTimeout = null;
    }
    if (playbackSessionPoller) {
      globalTimerRegistry.clearInterval(playbackSessionPoller);
      playbackSessionPoller = null;
    }
  }

  /**
   * 终止当前活动播放会话（由新会话覆盖）
   *
   * @param reason - 覆盖原因，用于 reject 上一个会话 Promise
   */
  function supersedeActivePlaybackSession(reason: string): void {
    clearPlaybackSessionTimers();
    if (activePlaybackSessionReject) {
      activePlaybackSessionReject(new Error(reason));
      activePlaybackSessionReject = null;
    }
  }

  /**
   * 统一清理并重置播放活跃信号和 video 进度追踪状态
   *
   * @description
   * 在致命弹窗显示、手动刷新、URL 变化等场景中重置所有播放检测状态，
   * 确保后续恢复/重试判定只能依赖 play() 之后的新信号，
   * 避免旧信号干扰新的播放恢复判定。
   */
  function resetPlaybackTracking(): void {
    lastActiveTime.value = 0;
    lastStrongPlaybackSignalAt.value = 0;
    lastPlayableSignalAt.value = 0;
    lastProgressSignalAt.value = 0;
    videoProgressStreak.value = 0;
    lastVideoProgressAt.value = 0;
    lastPlaybackInterruptionAt = 0;
  }

  function markPlaybackConfirmed(): void {
    initialPendingPollingGraceUntil.value = 0;
    pendingRecoveryAction.value = null;
    hasConfirmedPlaybackOnce.value = true;
    clearBackgroundInterruptedRetrySnapshot('playback-confirmed');
    healthMonitor.onSessionConfirmed();
  }

  function markPlaybackActiveWithoutConfirmation(): void {
    healthMonitor.onSessionConfirmed();
  }

  /**
   * 判断当前是否已进入”稳定正常播放”，可用于恢复观看计时与奖励链路。
   *
   * @description
   * 与普通 isActive 的区别：
   * - 这里不接受单个弱信号直接恢复业务；
   * - 真直播播放链路 / m3u8 真直播：要求 isConfirmed 且自最近一次中断后至少经过 LIVE_STABLE_RECOVERY_MS；
   * - 点播/回放：允许在明确的连续进度推进后恢复，避免把正常 seek/恢复也卡死。
   *
   * 稳定窗口设计意图：
   * - 真直播播放链路 / m3u8 真直播的 timeupdate 可能在中断恢复后立即触发（播放器内部状态），
   *   单次 timeupdate 不代表真正的稳定播放；
   * - 要求至少 LIVE_STABLE_RECOVERY_MS 的持续时间，确保播放已经稳定下来。
   */
  function isStableNormalPlayback(windowMs = 3000, playbackGuard?: PlaybackGuardResult): boolean {
    // 性能优化：调用方若已在同一轮事件中拿到 playbackGuard，则直接复用，
    // 避免在 timeupdate 热路径里重复执行 getPlaybackDecision()。
    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.Session, windowMs);

    // ✅ 真机放宽：优先检查真机放宽条件，与 isPlaybackActuallyActive 保持一致
    const platform = PlatformAdapter.getPlatform();
    const isRealDevice = platform.isIOS || platform.isAndroid;
    const isError = playerStore.playState === PlayerStatus.ERROR;
    if (isRealDevice && playbackStrategy.value.kind === 'mp-live-m3u8' && !isError && playerStore.initialized) {
      const isLoading = playerStore.playState === PlayerStatus.LOADING;
      const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
      if (isLoading || isPlaying) {
        const extendedPlayableWindow = getRelaxedPlayableSignalWindow();
        const lastPlayableSignalAge =
          lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;
        if (lastPlayableSignalAge <= extendedPlayableWindow) {
          // 无中断记录（从未中断或已恢复），直接通过
          if (lastPlaybackInterruptionAt <= 0) {
            return true;
          }
          // 中断后必须至少等待 LIVE_STABLE_RECOVERY_MS 才认为稳定
          const elapsedSinceInterruption = Date.now() - lastPlaybackInterruptionAt;
          if (elapsedSinceInterruption >= LIVE_STABLE_RECOVERY_MS) {
            return true;
          }
        }
      }
    }

    if (playbackStrategy.value.isLiveLike) {
      // 真直播播放链路 / m3u8 真直播：要求 isConfirmed + 自最近中断后至少经过稳定窗口
      if (!guard.isConfirmed) {
        return false;
      }
      // 无中断记录（从未中断或已恢复），直接通过
      if (lastPlaybackInterruptionAt <= 0) {
        return true;
      }
      // 中断后必须至少等待 LIVE_STABLE_RECOVERY_MS 才认为稳定
      const elapsedSinceInterruption = Date.now() - lastPlaybackInterruptionAt;
      if (elapsedSinceInterruption < LIVE_STABLE_RECOVERY_MS) {
        return false;
      }
      return true;
    }

    // 点播/回放：保持原有逻辑（isConfirmed 或连续进度推进）
    if (guard.isConfirmed) {
      return true;
    }

    return guard.isActive && playerStore.playState === PlayerStatus.PLAYING && videoProgressStreak.value >= 2;
  }

  /**
   * 统一恢复观看计时与奖励链路。
   *
   * @description
   * 所有“恢复业务活动”的入口都必须经过这里，统一依赖稳定正常播放判断，
   * 避免单个 timeupdate / 弱活跃信号直接把观看计时和奖励倒计时拉起。
   */
  async function resumePlaybackRelatedActivities(
    reason: string,
    playbackGuard?: PlaybackGuardResult,
    options?: { restoreWatchSession?: boolean; pageResumeStatus?: CourseStatusEnum }
  ): Promise<boolean> {
    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.Session, 3000);
    const isStable = isStableNormalPlayback(guard.windowMs, guard);
    // 记录本次恢复判断快照，避免同一份稳定播放事实在短时间内重复触发恢复。
    const signature = `${reason}|${guard.playState}|${guard.reason}|${String(guard.isConfirmed)}|${String(guard.isActive)}`;

    if (!isStable) {
      console.warn('[useLiveRoomPage] 跳过恢复观看计时与奖励倒计时: 播放尚未达到稳定正常播放', {
        reason,
        playState: guard.playState,
        healthState: healthMonitor.state.value,
        isConfirmed: guard.isConfirmed,
        isActive: guard.isActive,
        timeSinceLastActivity: guard.timeSinceLastActivity,
        decisionReason: guard.reason,
        videoProgressStreak: videoProgressStreak.value,
        isLiveMode: isLiveMode.value,
        isM3u8Live: isM3u8LiveStream()
      });
      return false;
    }

    if (signature === lastPlaybackInterruptionResumeReason && isTracking.value) {
      return true;
    }

    let watchResumeResult: WatchResumeLikeResult;
    if (options?.restoreWatchSession !== false) {
      try {
        // 页面恢复场景：使用 resumeWatchSessionForPageShow（带三阶段门禁和课程状态刷新）
        // 普通恢复场景：使用 handlePlayerRetrySuccessForWatchSession（轻量级重试恢复）
        if (options?.pageResumeStatus !== undefined) {
          watchResumeResult = await resumeWatchSessionForPageShow(options.pageResumeStatus);
        } else {
          watchResumeResult = await handlePlayerRetrySuccessForWatchSession();
        }
      } catch (error) {
        console.warn('[useLiveRoomPage] 恢复观看计时失败，保留暂停态:', error);
        scheduleTrackingConsistencyRepair(`watch-resume-exception:${reason}`);
        return false;
      }

      if (!hasTrackingRecoveredAfterWatchResume(watchResumeResult, reason, options)) {
        scheduleTrackingConsistencyRepair(`watch-not-resumed:${reason}`);
        return false;
      }
    } else if (!hasTrackingRecoveredAfterWatchResume(undefined, reason, options)) {
      scheduleTrackingConsistencyRepair(`tracking-not-ready:${reason}`);
      return false;
    }

    try {
      // 页面层统一恢复奖励活动；
      // 具体是红包重激活还是完播奖励倒计时刷新，由 features 层自行封装。
      await features.resumeRewardActivities({ reason });
    } catch (error) {
      console.warn('[Recovery][Feature] 活动倒计时恢复失败，保留暂停态:', error);
      scheduleTrackingConsistencyRepair(`feature-restore-failed:${reason}`);
      return false;
    }

    activeInterruptionSources.delete(InterruptionSource.PlayerError);
    clearDelayedHealthyResumeTimer();
    clearDeferredResumePoller();
    clearTrackingConsistencyRepairTimer();
    lastPlaybackInterruptionPauseReason = '';
    lastPlaybackInterruptionResumeReason = signature;
    lastPlaybackInterruptionAt = 0; // 恢复成功，清除中断时间戳

    console.log('[Recovery][Feature] 观看统计与活动倒计时恢复成功', {
      reason,
      playState: guard.playState,
      healthState: healthMonitor.state.value,
      isConfirmed: guard.isConfirmed,
      isActive: guard.isActive,
      timeSinceLastActivity: guard.timeSinceLastActivity,
      decisionReason: guard.reason,
      videoProgressStreak: videoProgressStreak.value
    });
    return true;
  }

  function armInitialPendingPollingGrace(windowMs = 60000): void {
    initialPendingPollingGraceUntil.value = getDateAfterCalibration().getTime() + windowMs;
  }

  /**
   * 统一基于最新播放判定暂停观看计时与奖励倒计时。
   *
   * @description
   * 这里不再依赖旧的 fatal / force_reload 门槛，而是统一消费 getPlaybackDecision：
   * - 判定“当前不是正常播放”后，立即暂停 watch session 与奖励倒计时；
   * - 后续恢复仍走既有 play / retry-success / timeupdate 恢复链路；
   * - DEGRADED 观察期不会主动调这里，避免瞬态抖动时频繁误伤。
   *
   * 这样可保证播放错误处理、自动重试、红包/观看时长暂停恢复共享同一套事实来源。
   */
  function pausePlaybackRelatedActivities(reason: string, playbackGuard?: PlaybackGuardResult): void {
    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.Error, 3000);

    if (guard.isConfirmed || guard.isActive) {
      return;
    }

    pausePlaybackBusinessActivities({
      watchSessionPause: WatchSessionPauseSemantic.PlaybackInterruption
    });

    const signature = `${reason}|${guard.playState}|${guard.reason}`;
    if (signature === lastPlaybackInterruptionPauseReason) {
      return;
    }

    lastPlaybackInterruptionPauseReason = signature;
    console.warn('[useLiveRoomPage] 暂停观看计时与奖励倒计时: 播放已判定为非正常播放', {
      reason,
      playState: guard.playState,
      healthState: healthMonitor.state.value,
      isConfirmed: guard.isConfirmed,
      isActive: guard.isActive,
      timeSinceLastActivity: guard.timeSinceLastActivity,
      decisionReason: guard.reason
    });
  }

  /**
   * 统一关闭错误弹层（单一出口）
   *
   * @description
   * 联动重置所有错误状态，确保 hasErrorOverlayShown 与 showPlayerErrorOverlay 同步。
   *
   * 1. hasErrorOverlayShown → false（允许后续错误正常处理）
   * 2. showPlayerErrorOverlay → false（UI 弹窗消失，同时重置 playerStore 错误状态）
   * 3. 退出 recovery 模式（清理恢复定时器）
   *
   * 所有恢复路径（自动恢复 / 手动重试）都必须通过此函数关闭弹窗，
   * 避免两个 ref 不同步导致状态泄漏。
   */
  function hideErrorOverlay(options?: {
    releaseInterruption?: boolean;
    skipHealthReset?: boolean;
    preserveBackgroundRetrySnapshot?: boolean;
    /** 快速路径场景：播放器仍活跃，不应重置 playState */
    skipPlayStateReset?: boolean;
  }): void {
    const hasLegacyOverlay = hasLegacyPlayerOverlayVisible();
    const nextM3u8RuntimeTransition = resolveM3u8RuntimeStateOnHideErrorOverlay(options);
    if (!hasLegacyOverlay && !nextM3u8RuntimeTransition) {
      if (options?.releaseInterruption !== false) {
        activeInterruptionSources.delete(InterruptionSource.PlayerError);
      }
      if (!options?.preserveBackgroundRetrySnapshot) {
        clearBackgroundInterruptedRetrySnapshot('hide-error-overlay-no-overlay');
      }
      return;
    }
    videoProgressStreak.value = 0;
    lastVideoProgressAt.value = 0;
    clearOverlayMessageState();
    clearLegacyPlayerOverlay({ skipPlayStateReset: options?.skipPlayStateReset });
    if (!options?.skipHealthReset) {
      healthMonitor.reset();
    }
    if (nextM3u8RuntimeTransition) {
      updateM3u8LiveRuntimeState(nextM3u8RuntimeTransition.event, nextM3u8RuntimeTransition.reason);
    }
    if (!options?.preserveBackgroundRetrySnapshot) {
      clearBackgroundInterruptedRetrySnapshot('hide-error-overlay');
    }
    resetOverlayRecoveryState();
    // ✅ 预确认观看状态，让后续 play 事件不被编排器静默丢弃
    // 场景：播放器自恢复（2007/2008/timeupdate/handlePlay）关闭错误弹窗时，
    // 若不 confirmStatus，后续 onPlayerPlay 因 statusConfirmed=false 被忽略
    prepareRetryForWatchSession();

    if (options?.releaseInterruption !== false) {
      void resumePageActivities(ResumeReason.ErrorCleared);
    }
  }

  /**
   * 显示错误弹层并暂停播放器
   *
   * @description
   * 由 HealthMonitor 的 onShowErrorOverlay 回调触发，也可直接调用（init 播放会话失败等场景）。
   * 显示错误弹窗时，同时暂停播放器，防止播放器继续运行并触发级联错误。
   */
  async function showErrorOverlayAndPausePlayer(
    message?: string,
    options?: {
      skipWatchSessionPause?: boolean;
      reportUserVisibleFatal?: boolean;
      allowWhileRefreshing?: boolean;
    }
  ): Promise<void> {
    if (isRefreshingPlayer.value && !options?.allowWhileRefreshing) {
      console.warn('[useLiveRoomPage] 手动刷新进行中，跳过错误弹层展示');
      return;
    }

    // 安全检查：若播放器仍处于持续活跃状态，则不展示用户可见错误弹层。
    // 这里使用比“会话确认”更宽松的活跃判定，避免直播持续有画面/声音时被瞬态错误误伤。
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayShow, 5000);
    if (playbackGuard.shouldBlockOverlayShow) {
      console.warn('[useLiveRoomPage] showErrorOverlay 跳过: 播放器仍处于活跃状态', {
        playState: playbackGuard.playState,
        lastActiveAge: playbackGuard.timeSinceLastActivity,
        reason: playbackGuard.reason
      });
      return;
    }

    const hadOverlayShown = hasErrorOverlayShown.value;
    const finalMessage = syncPlayerOverlayMessage('fatal', message);

    cancelActiveSourceProbeRecovery('show-error-overlay');
    updateM3u8LiveRuntimeState('fatal', 'show-error-overlay');
    resetPlaybackTracking();

    const shouldReportUserVisibleFatal = options?.reportUserVisibleFatal !== false && !hadOverlayShown;

    // 将播放器致命错误纳入统一中断源管理
    pausePageActivities(InterruptionSource.PlayerError);

    // 检查播放器状态（避免 play/pause 冲突）
    const currentPlayState = playerStore.playState as PlayerStatus;
    const shouldPause = currentPlayState === PlayerStatus.PLAYING;

    // 仅在 PLAYING 状态下暂停播放器
    if (shouldPause) {
      try {
        await playerBridge.pause();
      } catch (err) {
        const errMsg = String(err);
        if (errMsg.includes('AbortError') || errMsg.includes('interrupted')) {
        } else {
          console.warn('[useLiveRoomPage] 暂停播放器失败:', err);
        }
      }
    }

    // 停止观看计时：仅 direct fatal 路径需要兜底暂停，分类后的 fatal 已在 handleError 中门控处理
    if (!options?.skipWatchSessionPause) {
      handlePlayerErrorForWatchSession({ code: 'FATAL', message: '播放器致命错误，显示错误弹窗', fatal: true });
    }

    if (shouldReportUserVisibleFatal) {
      emitUserVisibleFatalEvent(finalMessage);
    }
    if (!shouldUseActiveSourceProbe()) {
      ui.showPlayerError(finalMessage);
    }
  }

  function showRecoveringOverlay(message?: string): void {
    updateM3u8LiveRuntimeState('retry-start', 'show-recovering-overlay');
    presentPlayerOverlay('recovering', message || pendingPlayerErrorMessage.value);
  }

  // ✅ 会话级播放验证器（初始化/重试共用）
  // 成功条件：PLAYING 且存在近期播放活跃信号（避免 play() 伪成功）
  function startPlaybackSession(
    scene: 'init' | 'retry',
    options?: {
      skipExplicitPlay?: boolean;
      skipSourceProbe?: boolean;
    }
  ): Promise<void> {
    return (async () => {
      updateM3u8LiveRuntimeState(scene === 'init' ? 'init-start' : 'retry-start', `start-playback-session:${scene}`);
      // m3u8 真直播场景在会话开启前先做一次主动探测：
      // - init：尽早把“流尚未就绪”导向 STREAM_PENDING，而不是纯等超时
      // - retry：避免源已不可达时仍反复执行 play/reload
      if (!options?.skipSourceProbe && shouldUseActiveSourceProbe()) {
        const probeOk = await runActiveSourceProbe(`${scene}-session-preflight`);
        if (!probeOk) {
          throw new Error(`Source probe failed before ${scene} session: ${m3u8ActiveProbeRecovery.getLastFailureMessage() || 'probe-failed'}`);
        }
      }

      return new Promise<void>((resolve, reject) => {
        supersedeActivePlaybackSession('Playback session superseded by newer session');
        const sessionId = ++activePlaybackSessionId;
        const startCheckTime = Date.now();
        const sessionTimeout = scene === 'init' ? SESSION_TIMEOUT_MS : SESSION_TIMEOUT_RETRY_MS;
        const runtimeProfile = getPlaybackRuntimeProfile();
        const shouldRequireStrictConfirmationForInit =
          scene === 'init' &&
          runtimeProfile.platform === 'mp-weixin' &&
          runtimeProfile.playerKind === 'video' &&
          runtimeProfile.streamFormat === 'm3u8' &&
          runtimeProfile.isLive;
        activePlaybackSessionReject = (reason: Error) => {
          if (sessionId !== activePlaybackSessionId) return;
          clearPlaybackSessionTimers();
          reject(reason);
        };

        console.warn('[PlaybackSession] session_start', {
          sessionId,
          scene,
          timeoutMs: sessionTimeout
        });

        if (scene === 'retry' && !options?.skipExplicitPlay) {
          // retry 场景显式调用 play()，init 场景只做会话验证避免重复触发
          playerBridge.play().catch((playErr) => {
            const errMsg = String(playErr);
            // AbortError/interrupted 是 play 被中断（如 seek 覆盖），属于预期行为，静默
            if (errMsg.includes('AbortError') || errMsg.includes('interrupted')) {
              console.warn('[PlaybackSession] play_invoke_aborted', { sessionId, scene });
              return;
            }
            // 非 AbortError 的 play 失败（如 URL 无效）：立即 reject 会话，避免空等超时
            console.warn('[PlaybackSession] play_invoke_fatal', {
              sessionId,
              scene,
              error: errMsg
            });
            if (sessionId === activePlaybackSessionId) {
              clearPlaybackSessionTimers();
              activePlaybackSessionReject = null;
              reject(new Error(`Play invoke failed: ${errMsg}`));
            }
          });
        }

      playbackSessionTimeout = globalTimerRegistry.setTimeout(
        TimerNamespace.PLAYER,
        () => {
          if (sessionId !== activePlaybackSessionId) return;
          clearPlaybackSessionTimers();
          activePlaybackSessionReject = null;

          // 安全检查：超时时再次确认播放器是否实际活跃。
          // 这里分两层：
          // 1. 严格确认：会话已被明确判定为“真实播放建立”
          // 2. 活跃保护：尤其是小程序 video + m3u8 真直播场景，可能已正常出画/出声，
          //    但 play/timeupdate 仍晚于 canplay，导致严格确认尚未成立。
          //    此时不应把 init 首播误判为失败。
          const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);
          const shouldResolveSession = shouldRequireStrictConfirmationForInit
            ? playbackGuard.isConfirmed
            : playbackGuard.shouldResolveSession;
          if (shouldResolveSession) {
            console.warn('[PlaybackSession] session_timeout_but_active', {
              sessionId,
              scene,
              playState: playbackGuard.playState,
              confirmed: playbackGuard.isConfirmed,
              active: playbackGuard.isActive,
              reason:
                shouldRequireStrictConfirmationForInit && !playbackGuard.isConfirmed
                  ? 'strict-confirmation-required'
                  : playbackGuard.reason,
              elapsedMs: Date.now() - startCheckTime
            });
            resolve();
            return;
          }

          console.warn('[PlaybackSession] session_timeout', {
            sessionId,
            scene,
            elapsedMs: Date.now() - startCheckTime
          });
          reject(new Error(`Playback session timeout (${sessionTimeout}ms)`));
        },
        sessionTimeout,
        'playback-session-timeout'
      );

      playbackSessionPoller = globalTimerRegistry.setInterval(
        TimerNamespace.PLAYER,
        () => {
          if (sessionId !== activePlaybackSessionId) {
            clearPlaybackSessionTimers();
            return;
          }

          // 会话期间如果已经进入致命错误弹层，快速失败
          if (hasErrorOverlayShown.value) {
            clearPlaybackSessionTimers();
            activePlaybackSessionReject = null;
            reject(new Error('Playback session aborted: fatal overlay shown'));
            return;
          }

          const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 2000);
          const shouldResolveSession = shouldRequireStrictConfirmationForInit
            ? playbackGuard.isConfirmed
            : playbackGuard.shouldResolveSession;
          if (shouldResolveSession) {
            clearPlaybackSessionTimers();
            activePlaybackSessionReject = null;
            console.warn('[PlaybackSession] session_success', {
              sessionId,
              scene,
              confirmed: playbackGuard.isConfirmed,
              active: playbackGuard.isActive,
              reason:
                shouldRequireStrictConfirmationForInit && !playbackGuard.isConfirmed
                  ? 'strict-confirmation-required'
                  : playbackGuard.reason,
              elapsedMs: Date.now() - startCheckTime
            });
            resolve();
          }
        },
        200,
        'playback-session-poller'
      );
      });
    })();
  }

  /**
   * 启动初始化播放会话（init scene）
   *
   * @description
   * 仅在 initialize 成功后触发一次，统一使用 8 秒会话超时验证首次播放。
   */
  function startInitPlaybackSessionIfNeeded(): void {
    if (!initSessionArmed.value || initSessionRunning.value) return;
    if (isRefreshingPlayer.value || hasErrorOverlayShown.value) return;
    if (initStatus.value !== 'success') return;
    // 首播 8 秒超时应从“初始化成功且播放地址就绪”开始算，
    // 不应再被底层播放器 initialized 门禁延后，否则会出现体感上远超 8 秒才进入轮询。
    if (!effectivePlaybackUrl.value) return;

    initSessionRunning.value = true;
    startPlaybackSession('init')
      .then(async () => {
        initSessionArmed.value = false;
        const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);

        // 只有严格确认成功，才认为”首播已真正建立”。
        // active-fallback 仅说明当前存在弱活跃迹象，不能剥夺后续首播失败进入 STREAM_PENDING 的资格。
        if (playbackGuard.isConfirmed) {
          console.warn('[useLiveRoomPage] init 首播确认成功：进入已确认播放态', {
            reason: playbackGuard.reason,
            playState: playbackGuard.playState,
            timeSinceLastActivity: playbackGuard.timeSinceLastActivity
          });
          markPlaybackConfirmed();

          // // ✅ 首播确认成功后，恢复观看计时与奖励倒计时
          // // 真机 m3u8 直播场景 timeupdate 可能不稳定，需在初始化成功后主动恢复
          await resumePlaybackRelatedActivities('init-confirmed', playbackGuard);
          return;
        }

        console.warn('[useLiveRoomPage] init 会话仅命中活跃兜底，保留首播轮询资格', {
          reason: playbackGuard.reason,
          playState: playbackGuard.playState,
          timeSinceLastActivity: playbackGuard.timeSinceLastActivity
        });
        armInitialPendingPollingGrace();
        console.warn('[useLiveRoomPage] init active-fallback 已开启 STREAM_PENDING 兜底窗口', {
          graceUntil: initialPendingPollingGraceUntil.value,
          graceWindowMs: Math.max(initialPendingPollingGraceUntil.value - getDateAfterCalibration().getTime(), 0)
        });
        markPlaybackActiveWithoutConfirmation();
      })
      .catch((err) => {
        initSessionArmed.value = false;
        if (hasErrorOverlayShown.value) return;
        console.warn('[useLiveRoomPage] init 播放会话失败:', err);
        const errorMessage = String(err instanceof Error ? err.message : err || '').toLowerCase();
        const shouldEnterStreamPending =
          playbackStrategy.value.supportsPendingPolling &&
          playbackStrategy.value.shouldEnterPendingPollingOnInitFailure({
            errorMessage,
            isStreamStartPhase: isStreamStartPhase()
          });

        if (shouldEnterStreamPending) {
          console.warn('[useLiveRoomPage] init 会话失败降级为 STREAM_PENDING，进入轮询等待');
          healthMonitor.onError('polling_retry', true);
          return;
        }

        healthMonitor.reset();
        showErrorOverlayAndPausePlayer();
      })
      .finally(() => {
        initSessionRunning.value = false;
      });
  }

  const pendingResumeSeekSeconds = ref(0);
  const appliedResumeSeekKey = ref('');

  // ============================================
  // ✅ 循环模式进度同步逻辑（录播/伪直播 + 直播回放循环播放）
  // ============================================

  /**
   * 辅助函数：将日期字符串转换为时间戳（兼容多种格式）
   */
  function toTimestamp(dateTimeString: string): number {
    if (!dateTimeString) return 0;
    // 尝试 ISO 格式解析
    let isoString = dateTimeString.replace(' ', 'T');
    if (!isoString.includes('.') && !isoString.includes('Z') && !isoString.includes('+')) {
      isoString += '.000+08:00';
    }
    const timestamp = new Date(isoString).getTime();
    // 如果解析失败，尝试直接解析
    if (Number.isNaN(timestamp)) {
      return new Date(dateTimeString).getTime() || 0;
    }
    return timestamp;
  }

  /**
   * 判断当前时间是否在第一段播放周期
   *
   * @description
   * - 第一段：当前时间 < (课程开始时间 + 视频时长)
   * - 后续段：当前时间 >= (课程开始时间 + 视频时长)
   *
   * @returns true = 第一段（按时间同步），false = 后续段（从进度恢复）
   */
  function isInFirstChunk(): boolean {
    if (!liveRoomConfigReactive.isStreamCycleMode) {
      return true; // 非循环模式，始终视为第一段
    }

    const playStartTime = liveCourseDetailReactive.playStartTime;
    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0));

    if (!playStartTime || duration <= 0) {
      return true;
    }

    const nowTimestamp = getDateAfterCalibration().getTime();
    const startTimestamp = toTimestamp(playStartTime);
    const firstChunkEndTime = startTimestamp + duration * 1000;

    return nowTimestamp < firstChunkEndTime;
  }

  /**
   * 根据时间同步播放进度（页面恢复专用）
   *
   * @description
   * 此函数主要用于 iOS Safari 场景下的进度同步：
   * - iOS Safari 在页面切换时会自动暂停视频
   * - 返回页面时需要重新同步进度到当前时间点
   *
   * @remarks
   * - 初始化时的进度恢复由 resolvePlayerResumeSeconds 统一处理
   * - 此函数仅在页面恢复等特殊场景下调用
   * - 仅处理第一段（时间同步），后续段已在初始化时处理
   */
  async function syncProgressByDate(): Promise<void> {
    if (liveCourseDetailReactive.playType !== 0) {
      return; // 仅录播/伪直播允许按开播时间同步，直播回放必须沿用个人观看进度
    }

    if (!liveRoomConfigReactive.isStreamCycleMode) {
      return; // 非循环模式，不处理
    }

    if (!isInFirstChunk()) {
      // 后续段：进度恢复已在初始化时处理
      return;
    }

    // 第一段：按时间同步进度
    const playStartTime = liveCourseDetailReactive.playStartTime;
    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0));

    if (!playStartTime || duration <= 0) {
      return;
    }

    const nowTimestamp = getDateAfterCalibration().getTime();
    const startTimestamp = toTimestamp(playStartTime);
    const progressSeconds = Math.floor((nowTimestamp - startTimestamp) / 1000);

    // 边界检查
    if (progressSeconds < 0 || progressSeconds >= duration) {
      return;
    }

    try {
      await playerBridge.seek(progressSeconds);
    } catch (error) {
      console.warn('[useLiveRoomPage] 进度同步失败:', error);
    }
  }

  /**
   * 计算录播课程的续播起始秒数
   *
   * @description
   * - 第一段（isInFirstChunk）：从课程开始时间计算进度
   * - 后续段：
   *   - 循环模式：使用 watchSec % duration
   *   - 普通模式：使用 lastPosition 或 watchSec
   * - 避免跳转到视频末尾（距离结束 1 秒内时回退）
   */
  function resolvePlayerResumeSeconds() {
    // 真直播不做续播跳转；录播/直播回放沿用已看进度，避免回放生成后从 0 开始导致计时冻结。
    if (!isPlaybackLikeMode(liveCourseDetailReactive.playType, liveCourseDetailReactive.hasLivePlayback)) {
      return 0;
    }

    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0));
    const playStartTime = liveCourseDetailReactive.playStartTime;

    // ✅ 循环模式第一段：从课程开始时间计算进度（录播/伪直播专属，直播回放 playType=1 不走此分支）
    if (
      liveCourseDetailReactive.playType === 0 &&
      liveRoomConfigReactive.isStreamCycleMode &&
      isInFirstChunk() &&
      playStartTime &&
      duration > 0
    ) {
      const nowTimestamp = getDateAfterCalibration().getTime();
      const startTimestamp = toTimestamp(playStartTime);
      const progressSeconds = Math.floor((nowTimestamp - startTimestamp) / 1000);

      // 边界检查：进度在有效范围内
      if (progressSeconds > 0 && progressSeconds < duration) {
        // 避免跳转到视频末尾
        if (duration - progressSeconds <= 1) {
          return Math.max(duration - 1, 0);
        }
        return Math.min(progressSeconds, duration - 1);
      }
    }

    // ✅ 后续段或非循环模式：从上次观看进度恢复
    const lastPosition = Math.max(0, Math.floor(Number(liveCourseDetailReactive.lastPosition || 0)));
    const watchSec = Math.max(0, Math.floor(Number(liveCourseDetailReactive.watchSec || 0)));

    let resumeSeconds = lastPosition;

    if (duration > 0 && watchSec > 0) {
      const progressFromWatchSec = watchSec % duration;
      resumeSeconds = liveRoomConfigReactive.isStreamCycleMode
        ? progressFromWatchSec
        : Math.max(lastPosition, progressFromWatchSec);
    }

    if (duration > 0) {
      if (duration - resumeSeconds <= 1) {
        return Math.max(duration - 1, 0);
      }

      return Math.min(resumeSeconds, duration - 1);
    }

    return resumeSeconds;
  }

  const playerSourceKey = computed(() => {
    return [
      liveCourseDetailReactive.mediaSrc,
      liveCourseDetailReactive.videoCode,
      liveCourseDetailReactive.playType,
      liveRoomConfigReactive.isStreamCycleMode // ✅ 新增：包含循环模式状态
    ].join('::');
  });

  /**
   * 播放器类型（使用共享判断函数）
   *
   * @description
   * 统一使用 resolvePlayerType 共享函数判断播放器能力类型。
   * 小程序直播与 mp4 回放都依赖 VIDEO 能力，但页面层组件已拆分：
   * - 直播链路：BasePlayer
   * - mp4 回放链路：Mp4PlaybackPlayer
   *
   * @see resolvePlayerType
   */
  const resolvedPlayerType = computed(() => {
    return resolvePlayerType({
      mediaSrc: liveCourseDetailReactive.mediaSrc,
      playType: liveCourseDetailReactive.playType,
      isStreamCycleMode: liveRoomConfigReactive.isStreamCycleMode
    });
  });

  /**
   * 是否为真直播模式（使用共享判断函数）
   *
   * @description
   * 这是业务语义上的“直播课模式”判断，不直接等价于播放恢复链路。
   * 直播回放（playType=1 + hasLivePlayback=1）在业务上仍属于直播课，
   * 但播放状态 / 重试 / 计时恢复等链路应改走回放逻辑。
   *
   * 真直播模式下：
   * - 进度由 tick() 主定时器驱动
   * - handleTimeUpdate 跳过处理
   * - 播放器强制自动播放
   *
   * @see isTrueLiveMode
   */
  const isLiveMode = computed(() => {
    return isTrueLiveMode(liveCourseDetailReactive.playType, liveRoomConfigReactive.isStreamCycleMode);
  });

  // 仅用于播放链路：直播回放（playType=1 + hasLivePlayback=1）按回放/点播处理，
  // 不再走真直播的恢复、稳定窗口、推流轮询等分支。
  const isTrueLivePlaybackFlow = computed(() => {
    return isLiveMode.value && liveCourseDetailReactive.hasLivePlayback !== 1;
  });

  // 页面层只负责“挑选策略”，不再直接散落一堆 m3u8/mp4 if：
  // - 策略层定义信号可信度
  // - 页面层消费策略结果做恢复编排
  const playbackStrategy = computed(() => {
    return createPlaybackStrategy({
      platform: getPlatform(),
      playType: liveCourseDetailReactive.playType,
      hasLivePlayback: liveCourseDetailReactive.hasLivePlayback,
      mediaSrc: effectivePlaybackUrl.value || rawSourceUrl.value || liveCourseDetailReactive.mediaSrc || ''
    });
  });

  // ==================== 播放策略切换时的状态清理 ====================
  // 当策略从 m3u8 直播切换到 mp4 回放时，必须清理所有 m3u8 专属状态：
  // - 主动探测计时器（避免触发旧恢复动作）
  // - 播放信号追踪（避免旧信号污染 mp4 判断）
  // - player-error 中断源（新策略重新判断）
  watch(
    () => playbackStrategy.value.kind,
    (newKind, oldKind) => {
      // 策略切换：从 m3u8 直播切换到其他策略时，清理所有 m3u8 专属状态
      if (oldKind === 'mp-live-m3u8' && newKind !== 'mp-live-m3u8') {
        console.log('[useLiveRoomPage] 播放策略切换：清理 m3u8 直播专属状态', {
          from: oldKind,
          to: newKind
        });
        // 取消主动探测恢复流程
        cancelActiveSourceProbeRecovery('strategy-switch');
        // 重置 m3u8 运行时状态
        updateM3u8LiveRuntimeState('reset', 'strategy-switch');
        // 清理所有播放信号追踪（避免旧信号污染新链路）
        resetPlaybackTracking();
        // 清理 player-error 中断源（新策略重新判断）
        activeInterruptionSources.delete(InterruptionSource.PlayerError);
      }

      // 非 m3u8 直播策略：确保运行时状态为 idle
      if (newKind !== 'mp-live-m3u8') {
        if (m3u8LiveRuntimeState.value !== 'idle') {
          m3u8LiveRuntimeState.value = 'idle';
          m3u8LiveRuntimeReason.value = 'non-m3u8-live-strategy';
        }
      }
    },
    { immediate: true }
  );

  const enableProgressGesture = computed(() => {
    return liveCourseDetailReactive.hasLivePlayback !== 1 && !liveRoomConfigReactive.isStreamCycleMode;
  });

  const playerInitialTime = computed(() => pendingResumeSeekSeconds.value);

  // ✅ 循环播放配置（录播/伪直播、直播回放均使用 isStreamCycleMode）
  const playerLoop = computed(() => liveRoomConfigReactive.isStreamCycleMode);

  function getPlaybackRuntimeProfile(): PlaybackRuntimeProfile {
    const normalizedUrl = normalizePlaybackSrc(rawSourceUrl.value || '');
    let streamFormat: PlaybackRuntimeProfile['streamFormat'] =
      playbackStrategy.value.streamFormat === 'unknown'
        ? 'unknown'
        : playbackStrategy.value.streamFormat;

    if (streamFormat === 'unknown' && /\.m3u8(?=([?#]|$))/i.test(normalizedUrl)) {
      streamFormat = 'm3u8';
    } else if (/\.flv(?=([?#]|$))/i.test(rawSourceUrl.value || '')) {
      streamFormat = 'flv';
    } else if (streamFormat === 'unknown' && /\.mp4(?=([?#]|$))/i.test(normalizedUrl)) {
      streamFormat = 'mp4';
    }

    const platform = getPlatform();
    const playerKind = resolvedPlayerType.value === PlayerType.LIVE_PLAYER ? 'live-player' : 'video';
    // 注意：这里的 isLive 服务于播放器恢复策略，而不是课程业务语义。
    const isLive = playbackStrategy.value.isLiveLike;

    return {
      platform,
      playerKind,
      streamFormat,
      isLive,
      preferReloadRetry: playbackStrategy.value.preferReloadRetry,
      supportsPendingPolling: playbackStrategy.value.supportsPendingPolling,
      hasInnerNativeRecovery: platform === 'app',
      falseErrorWhilePlayingLikely:
        (platform === 'mp-weixin' && playerKind === 'video' && streamFormat === 'm3u8') || platform === 'app'
    };
  }

  function shouldRelyOnAutoplayAfterReload(
    runtimeProfile: PlaybackRuntimeProfile = getPlaybackRuntimeProfile()
  ): boolean {
    return runtimeProfile.preferReloadRetry;
  }

  function syncPendingRecoveryAction(retryMode?: PlaybackRetryMode | null): void {
    if (!retryMode || retryMode === 'none') {
      pendingRecoveryAction.value = null;
      return;
    }

    // 这里提前把“本轮自动恢复应该执行什么动作”固化下来，
    // 避免后续 runtime profile 波动时，同一轮重试前后解析出不同动作。
    pendingRecoveryAction.value = playbackStrategy.value.resolveAutoRecoveryAction({
      platform: getPlaybackRuntimeProfile().platform,
      retryMode
    });
  }

  function getResolvedAutoRecoveryAction(retryMode?: PlaybackRetryMode): PlaybackRecoveryAction {
    return (
      // 优先消费已冻结的 pending action；
      // 若当前不在一轮明确的重试上下文里，才临时按策略实时解析。
      pendingRecoveryAction.value ||
      playbackStrategy.value.resolveAutoRecoveryAction({
        platform: getPlaybackRuntimeProfile().platform,
        retryMode
      })
    );
  }

  function getResolvedManualRefreshAction(): PlaybackRecoveryAction {
    return playbackStrategy.value.resolveManualRefreshAction({
      platform: getPlaybackRuntimeProfile().platform
    });
  }

  function buildPlayerTelemetryBase(): PlayerTelemetryBase {
    const runtimeProfile = getPlaybackRuntimeProfile();

    return {
      platform: runtimeProfile.platform,
      playerKind: runtimeProfile.playerKind,
      streamFormat:
        runtimeProfile.streamFormat === 'm3u8' ||
        runtimeProfile.streamFormat === 'flv' ||
        runtimeProfile.streamFormat === 'unknown'
          ? runtimeProfile.streamFormat
          : 'other'
    };
  }

  function emitSilentRetryEvent(event: LiveEvents, snapshot: SilentRetrySnapshot): void {
    globalBus.emit(event, {
      ...buildPlayerTelemetryBase(),
      phase: snapshot.phase,
      attempt: snapshot.attempt,
      maxAttempts: snapshot.maxAttempts,
      elapsedMs: snapshot.elapsedMs
    });
  }

  function emitUserVisibleFatalEvent(reason?: string, snapshot?: SilentRetrySnapshot | null): void {
    globalBus.emit(LiveEvents.PLAYER_USER_VISIBLE_FATAL, {
      ...buildPlayerTelemetryBase(),
      reason,
      phase: snapshot?.phase,
      attempt: snapshot?.attempt,
      maxAttempts: snapshot?.maxAttempts,
      elapsedMs: snapshot?.elapsedMs
    });
  }

  async function waitForPlayerInitialized(maxAttempts = 10, intervalMs = 200): Promise<boolean> {
    let attempt = 0;

    while (!playerStore.initialized && attempt < maxAttempts && !scopeDisposed) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      attempt++;
    }

    return playerStore.initialized;
  }

  async function executeAutoRetryAction(): Promise<void> {
    let playbackGuard = getPlaybackDecision(PlaybackGuardScene.Retry, 3000);
    updateM3u8LiveRuntimeState('retry-start', 'execute-auto-retry');

    // ✅ v2.1.2 新增：真机环境下强制清除旧信号后再判断
    // 真机播放失败时 progress/playable 可能持续派发（残留信号），误导活跃判断
    // 在重试前清除信号，让判断基于"重试后的真实信号"
    if (playbackStrategy.value.shouldClearWeakSignalsBeforeRetry) {
      // 清除旧信号，避免残留 playableSignal 误导
      const lastPlayableAge =
        lastPlayableSignalAt.value > 0 ? Date.now() - lastPlayableSignalAt.value : Infinity;

      // 如果 playableSignal 很短（< 5秒），但 strongSignal 很长（> 10秒），说明是假信号
      const lastStrongAge =
        lastStrongPlaybackSignalAt.value > 0 ? Date.now() - lastStrongPlaybackSignalAt.value : Infinity;

      if (lastPlayableAge < 5000 && lastStrongAge > 10000) {
        // ✅ v2.1.2 新增：检测到假信号模式，清除 playableSignal
        console.warn('[useLiveRoomPage] 检测到假信号模式，清除 playableSignal 后重新判断', {
          lastPlayableAge,
          lastStrongAge,
          playState: playbackGuard.playState
        });
        lastPlayableSignalAt.value = 0;
        lastProgressSignalAt.value = 0;
        // 重新获取判断结果
        playbackGuard = getPlaybackDecision(PlaybackGuardScene.Retry, 3000);
      }
    }

    if (playbackGuard.shouldSkipRetry) {
      console.warn('[useLiveRoomPage] auto retry 跳过: 播放器仍处于活跃状态', {
        playState: playbackGuard.playState,
        lastActiveAge: playbackGuard.timeSinceLastActivity,
        reason: playbackGuard.reason
      });
      return;
    }

    cancelActiveSourceProbeRecovery('auto-retry-start');
    if (shouldUseActiveSourceProbe()) {
      const probeOk = await runActiveSourceProbe('auto-retry');
      if (!probeOk) {
        throw new Error(`Source probe failed before auto retry: ${m3u8ActiveProbeRecovery.getLastFailureMessage() || 'probe-failed'}`);
      }
    }

    const recoveryAction = getResolvedAutoRecoveryAction();

    // 页面层不再关心“什么场景该 reload / play / soft-recover”，
    // 这里只执行策略层已经给出的动作，避免恢复逻辑再次耦合到业务判断。
    switch (recoveryAction) {
      case 'soft-recover':
        await executeAutoSoftRecoverAction();
        return;
      case 'reload':
        await executeAutoReloadRetryAction();
        return;
      case 'play':
      default:
        await playerBridge.play();
    }
  }

  async function executeAutoSoftRecoverAction(): Promise<void> {
    resetPlaybackTracking();

    try {
      await playerBridge.play();
      return;
    } catch (error) {
      console.warn('[useLiveRoomPage] APP 自动软恢复 play 失败，尝试轻量重建:', error);
    }

    await executeAutoReloadRetryAction({
      waitInitAttempts: 6,
      waitInitIntervalMs: 150
    });
  }

  async function executeAutoReloadRetryAction(options?: {
    waitInitAttempts?: number;
    waitInitIntervalMs?: number;
  }): Promise<void> {
    const runtimeProfile = getPlaybackRuntimeProfile();
    const relyOnAutoplayAfterReload = shouldRelyOnAutoplayAfterReload(runtimeProfile);

    // ✅ iOS 静音恢复：重试前标记临时静音
    // iOS 自动播放政策：静音状态下允许自动播放
    // 播放恢复后 IOSMutedRecoveryManager 会自动取消静音
    iosMutedRecovery.markTempMuted();

    resetPlaybackTracking();
    retryKey.value += 1;

    if (courseStatus.value !== CourseStatusEnum.success) {
      courseStatus.value = CourseStatusEnum.success;
    }

    const urlWithCacheClear = effectivePlaybackUrl.value;
    playerStore.updatePlaybackUrl(urlWithCacheClear);
    playerStore.updatePlayState(PlayerStatus.LOADING);

    playerKey.value += 1;

    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 100));

    const initialized = await waitForPlayerInitialized(
      options?.waitInitAttempts ?? 8,
      options?.waitInitIntervalMs ?? 200
    );

    if (scopeDisposed) {
      return;
    }

    if (!initialized) {
      console.warn('[useLiveRoomPage] 自动恢复时播放器未在预期时间内初始化完成，继续尝试 play');
    }

    // 小程序 video + m3u8 重建后组件本身会基于 autoplay 自动拉起播放。
    // 若此处再显式调用 play()，容易与旧实例销毁期的 pause() 交叉，触发：
    // “The play() request was interrupted by a call to pause()”
    // 因此自动重试链路优先依赖 autoplay，仅在初始化未完成时保留显式 play 兜底。
    if (relyOnAutoplayAfterReload && initialized) {
      console.log('[useLiveRoomPage] 自动重建后依赖 autoplay 恢复播放，跳过显式 play()', {
        playerKind: runtimeProfile.playerKind,
        streamFormat: runtimeProfile.streamFormat
      });
      return;
    }

    try {
      await playerBridge.play();
    } catch (error) {
      const errMsg = String(error);
      if (!errMsg.includes('AbortError') && !errMsg.includes('interrupted')) {
        console.warn('[useLiveRoomPage] 自动重建后 play 触发失败:', error);
      }
    }
  }

  watch(
    playerSourceKey,
    () => {
      pendingResumeSeekSeconds.value = resolvePlayerResumeSeconds();
      appliedResumeSeekKey.value = '';
    },
    { immediate: true }
  );

  watch(
    () => rawSourceUrl.value,
    (newUrl, oldUrl) => {
      if (!newUrl || newUrl === oldUrl) return;
      hasConfirmedPlaybackOnce.value = false;
    },
    { immediate: true }
  );

  watch(
    () => initStatus.value,
    (status) => {
      if (status === 'loading') {
        initSessionArmed.value = true;
        initSessionRunning.value = false;
        initialPendingPollingGraceUntil.value = 0;
      } else if (status === 'error') {
        initSessionArmed.value = false;
        initSessionRunning.value = false;
        initialPendingPollingGraceUntil.value = 0;
      }
    }
  );

  watch(
    [
      () => initStatus.value,
      () => playerStore.initialized,
      () => effectivePlaybackUrl.value,
      () => hasErrorOverlayShown.value,
      () => isRefreshingPlayer.value
    ],
    () => {
      startInitPlaybackSessionIfNeeded();
    },
    { immediate: true }
  );

  // ==================== 未开播→直播中 播放源切换时清理错误状态 ====================
  // 场景：未开播阶段播放器以空/无效 src 挂载，可能因无源报错进入致命错误弹窗。
  // 当倒计时归零后 handleCountdownFinished 写入新 mediaSrc，effectivePlaybackUrl 变化，
  // 此时必须清理旧的错误状态（hasErrorOverlayShown、自动重试等），否则：
  // - startInitPlaybackSessionIfNeeded 被 hasErrorOverlayShown 阻塞
  // - handleError 被拦截，后续错误无法正确处理
  watch(
    () => effectivePlaybackUrl.value,
    (newUrl, oldUrl) => {
      // 仅在有实际 URL 变化时处理（从空/旧值 → 新有效值）
      if (!newUrl || newUrl === oldUrl) return;
      // 自动重试期间 URL 带缓存清理参数变化属于预期行为：
      // 此时覆盖层应完全由 HealthMonitor 状态驱动，不应在 watcher 中额外清空，
      // 否则会出现“弹窗被隐藏一下又重新显示”的闪烁/错乱。
      if (isAutoRetrying.value) return;
      // 只要已切到新的有效播放地址，旧的后台中断快照就不应再污染新播放上下文。
      clearBackgroundInterruptedRetrySnapshot('playback-url-changed');
      // 没有错误弹窗或自动重试，无需处理
      if (!hasErrorOverlayShown.value && !isAutoRetrying.value) return;

      console.log('[useLiveRoomPage] 播放源变化，清理旧错误状态:', {
        oldUrl: oldUrl ? `${oldUrl.slice(0, 50)}...` : '(empty)',
        newUrl: `${newUrl.slice(0, 50)}...`
      });

      // 统一清理所有恢复/重试/观察状态
      // 清理错误弹窗（联动重置 hasErrorOverlayShown + showPlayerErrorOverlay）
      hideErrorOverlay();
      // 重置错误辅助状态（去抖器、致命错误追踪器）
      playerRetry.resetAll();
      // 重置重试计数器（URL 已换新，旧的 retryKey 无效）
      retryKey.value = 0;
    }
  );

  /**
   * 尝试应用续播跳转
   * - 仅在 loadedMetadata/canPlay 时触发
   * - 使用 sourceKey + resumeSeconds 双重校验避免重复跳转
   */
  function tryApplyResumeSeek() {
    const resumeSeconds = pendingResumeSeekSeconds.value;
    if (resumeSeconds <= 0) {
      return;
    }

    const resumeKey = `${playerSourceKey.value}::${resumeSeconds}`;
    if (appliedResumeSeekKey.value === resumeKey) {
      return;
    }

    playerBridge
      .seek(resumeSeconds)
      .then(() => {
        appliedResumeSeekKey.value = resumeKey;
      })
      .catch((error) => {
        console.warn('[useLiveRoomPage] 恢复播放进度失败:', error);
      });
  }

  /**
   * 播放结束事件处理
   * - 直播流结束时优先尝试无感切到回放
   * - 回放接管失败时才进入页面结束态
   */
  function handleEnded() {
    clearUnexpectedPauseRecoveryProbe('ended');
    cancelActiveSourceProbeRecovery('ended');
    // 直播流自然结束时，优先尝试无感切到回放，其次才进入页面结束态。
    if (switchToLivePlayback()) {
      return;
    }

    ui.handleEnded();
    features.handleAnswerPlaybackEnded();
  }

  /**
   * 播放器状态变化事件处理
   * - 状态码 2004（直播结束/断流）优先尝试回放接管
   */
  function handleStateChange(event: any) {
    clearUnexpectedPauseRecoveryProbe(`statechange:${event?.detail?.code ?? 'unknown'}`);
    const code = event?.detail?.code;

    // 2004（直播结束）和 2006（连接断开）都是直播断流信号，优先尝试无感切到回放。
    if ((code === 2004 || code === 2006) && switchToLivePlayback()) {
      return;
    }

    ui.handleStateChange(event);

    // 2007/2008 = 播放恢复信号：若错误弹窗曾显示但播放器自行恢复，统一关闭弹层
    if ((code === 2007 || code === 2008) && hasErrorOverlayShown.value) {
      const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
      tryHideRecoveredErrorOverlay(`statechange:${code}`, playbackGuard);
    }

    if (code === 2004) {
      features.handleAnswerPlaybackEnded();
    }
  }

  function handleTimeUpdate(event: any) {
    clearUnexpectedPauseRecoveryProbe('timeupdate');
    const currentTime = Number(event?.detail?.currentTime || event?.currentTime || 0);
    const hasVideoProgress = playbackStrategy.value.shouldTreatCurrentTimeAdvanceAsVideoProgress({
      isRealDevice: PlatformAdapter.getPlatform().isIOS || PlatformAdapter.getPlatform().isAndroid,
      currentTime,
      lastCurrentTime: lastVideoCurrentTime.value
    });

    if (playbackStrategy.value.usesTimeupdateAsPrimaryEvidence) {
      if (hasVideoProgress) {
        videoProgressStreak.value += 1;
        lastVideoProgressAt.value = Date.now();
        markActiveSourceProbeRecovered('timeupdate-progress');
      }
      lastVideoCurrentTime.value = currentTime;
    }

    // timeupdate 是“当前是否已经真实播起来”的关键事实信号。
    // 这里统一打印诊断日志，方便直接区分：
    // - 正常播放：最近拿到了真实播放信号，且未进入 fatal / 错误覆盖层。
    // - 播放异常：当前仍没有拿到真实播放信号，或者已经进入错误态。
    //
    // ✅ 关键修正（v3）：调整顺序，先更新信号，再做状态纠正。
    // 原顺序是：ui.handleTimeUpdate → onPlaybackSignal
    // 问题：ui.handleTimeUpdate 中的 shouldCorrectStateByTimeUpdate 检查 isActive，
    //      而 isActive 依赖 lastActiveTime（由 onPlaybackSignal 更新），
    //      导致状态纠正检查用的是旧信号，可能误判为 inactive，阻止纠正。
    //
    // 新顺序：onPlaybackSignal → ui.handleTimeUpdate
    // 效果：1. 先更新 lastActiveTime / lastStrongPlaybackSignalAt
    //      2. HealthMonitor 状态转换（可能从 DEGRADED/RECOVERING → HEALTHY）
    //      3. UI 状态纠正（此时 isActive 检查用的是最新信号）
    //
    onPlaybackSignal('timeupdate');
    // ✅ v2.0.0 新增：检测画面停滞（currentTime 不变）
    // 仅在 HEALTHY 状态下检测，检测到停滞时进入 VIDEO_STALLED 状态
    healthMonitor.onTimeUpdateWithCurrentTime(currentTime);
    ui.handleTimeUpdate(event);

    if (hasVideoProgress) {
      // 回放/点播链路下，真机电话返回后 video 可能“已续播但没发 play”，
      // 这里用进度推进做自愈恢复。
      // 放到 UI 状态纠偏和 HealthMonitor 信号同步之后，确保恢复链路看到的是同一份最新播放事实。
      void recoverTrackingFromVideoProgress();
    }

    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);
    logPlaybackStatusDebug('timeupdate', playbackGuard, {
      currentTime,
      hasVideoProgress,
      streamType: playbackStrategy.value.isLiveLike ? 'live' : 'vod'
    });

    if (isStableNormalPlayback(playbackGuard.windowMs, playbackGuard)) {
      void resumePlaybackRelatedActivities('timeupdate-stable', playbackGuard, {
        restoreWatchSession: false
      });
    }

    // ✅ 错误弹窗自恢复完全由 HealthMonitor 管理：
    // onPlaybackSignal('timeupdate') 已在 UI 状态纠偏之后通知 HealthMonitor，
    // HealthMonitor 在 FATAL/RECOVERING 状态下会基于最新 playState 检查 isPlaybackConfirmed，
    // 决定是否转换到 HEALTHY，
    // 然后通过 exitState → onHideErrorOverlay → hideErrorOverlay({skipHealthReset:true}) 关闭弹窗。
    // 不再在此处独立调用 hideErrorOverlay()，避免绕过 HealthMonitor 的正常状态转换流程。

    // ✅ 真直播播放链路跳过后续 timeupdate 事件处理（由 tick() 主定时器驱动）
    // 避免 250ms 高频调用对性能的影响
    if (isTrueLivePlaybackFlow.value) {
      return;
    }
    features.handlePlaybackWarmup(currentTime);
  }

  function handlePlay() {
    clearUnexpectedPauseRecoveryProbe('play');
    markActiveSourceProbeRecovered('play');
    updateM3u8LiveRuntimeState('play', 'video-play-event');
    onPlaybackSignal('play');
    ui.handlePlay();
    // ✅ 统一规则：play 事件确认活跃后由 HealthMonitor 决定是否关闭弹窗
    // 不再区分 isLiveMode，因为 m3u8 直播也使用 video 组件
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
    tryHideRecoveredErrorOverlay('play', playbackGuard);
  }

  function handlePause() {
    ui.handlePause();
    // 先记录 runtime state，再判断是否跳过恢复编排。
    // 这样即使事件最终被页面级中断门禁拦下，也能保留真实的播放器事件轨迹，方便排查时序问题。
    updateM3u8LiveRuntimeState('pause', 'video-pause-event');
    if (hasManagedPlaybackPauseInterruption()) {
      logPlaybackEventDebug('pause-skip-managed-interruption', {
        activeInterruptionSources: [...activeInterruptionSources]
      });
      return;
    }
    if (shouldUseActiveSourceProbe()) {
      armActiveSourceProbeRecovery('pause');
      return;
    }
    scheduleUnexpectedPauseRecoveryProbe();
  }

  function handleLoadedMetadata() {
    // ✅ v2.0.0 新增：loadedmetadata 表示视频元数据已加载，画面帧已准备好渲染
    // 这是判断"画面是否已显示"的关键信号
    hasVideoFrame.value = true;
    onPlaybackSignal('loadedmetadata');
    tryApplyResumeSeek();
  }

  function handleCanPlay() {
    onPlaybackSignal('canplay');
    tryApplyResumeSeek();
    // ✅ 进度恢复逻辑已在 resolvePlayerResumeSeconds 中统一处理
  }

  function handleProgress(event?: any) {
    void event;
    clearUnexpectedPauseRecoveryProbe('progress');
    const now = Date.now();
    // ✅ v2.1.2 修复：progress 事件不能无条件更新 playableSignal
    // 真机播放失败时仍派发 progress，需要检查是否有 buffered 数据
    // 如果有 buffered 且 buffered.length > 0，才更新 playableSignal
    const bufferedInfo = event?.detail?.buffered || event?.buffered;
    const hasBufferedData = bufferedInfo && bufferedInfo.length > 0;
    const platform = PlatformAdapter.getPlatform();
    const isRealDevice = platform.isIOS || platform.isAndroid;
    const progressContext = {
      isRealDevice,
      hasBufferedData
    };

    // 只有有 buffered 数据时才更新 playableSignal
    if (playbackStrategy.value.shouldAcceptProgressAsPlayableSignal(progressContext)) {
      lastPlayableSignalAt.value = now;
      markActiveSourceProbeRecovered('progress-playable');
    }
    lastProgressSignalAt.value = now;
    logPlaybackEventDebug(
      'progress',
      {
        timeSinceStrongSignal: getSignalAge(lastStrongPlaybackSignalAt.value),
        hasBufferedData
      },
      { throttleMs: 5000 }
    );

    // ✅ 真机 m3u8 直播特殊处理：
    // 真机小程序 video + m3u8 直播可能正常播放但 timeupdate 信号不稳定
    // progress 事件表示播放器正在加载/缓冲数据，也应被视为播放活跃信号
    // ✅ v2.1.2 修复：必须有 buffered 数据才更新 lastActiveTime
    if (playbackStrategy.value.shouldTreatProgressAsActiveSignal(progressContext)) {
      // ✅ v2.1.2 新增：只有有 buffered 数据才更新 lastActiveTime
      // 无 buffered 数据的 progress 是假信号，播放器实际没加载
      if (hasBufferedData) {
        markActiveSourceProbeRecovered('progress-buffered');
        // 更新 lastActiveTime，作为活跃信号（用于 watchdog 检查）
        lastActiveTime.value = now;

        if (hasErrorOverlayShown.value) {
          const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
          tryHideRecoveredErrorOverlay('progress', playbackGuard);
        }

        // ✅ 节流：使用 lastPlayableSignalAt 判断距离上次 progress 的时间
        // progress 可能高频触发（每秒多次），但传递给 HealthMonitor 需要节流
        // 只有当距离上次传递给 HealthMonitor >= 2 秒时才传递
        const hmState = healthMonitor.state.value;
        // ✅ v2.1.2 修复：扩展到 HEALTHY + STREAM_PENDING 状态
        // STREAM_PENDING 状态下也需要接收 progress 信号，以便恢复到 HEALTHY
        if (
          playbackStrategy.value.shouldSyncHealthMonitorFromProgress(progressContext)
          && (hmState === HealthState.HEALTHY || hmState === HealthState.STREAM_PENDING)
        ) {
          // 检查距离上次强信号（timeupdate）的时间
          // 如果没有强信号（lastStrongPlaybackSignalAt = 0），每次 progress 都传递
          // 如果有强信号，距离 >= 2 秒才传递，避免高频
          const lastStrongTime = lastStrongPlaybackSignalAt.value || 0;
          const timeSinceStrongSignal = now - lastStrongTime;

          // 节流条件：
          // 1. 从未有过强信号（真机不派发 timeupdate）：每次 progress 都传递
          // 2. 有强信号但距上次 >= 2 秒：传递（补充维持活跃）
          // 3. 有强信号且距上次 < 2 秒：跳过（已有其他信号维持）
          // ✅ v2.1.2 修复：STREAM_PENDING 状态下不节流，尽快恢复
          const shouldPass =
            hmState === HealthState.STREAM_PENDING || // STREAM_PENDING 不节流
            lastStrongTime === 0 ||
            timeSinceStrongSignal >= 2000;

          if (shouldPass) {
            healthMonitor.onPlaybackSignal('timeupdate');
          }
        }
      } else {
        // ✅ v2.1.2 新增：无 buffered 数据的 progress，记录但不更新活跃信号
        console.warn('[useLiveRoomPage] progress 无 buffered 数据，跳过活跃信号更新');
      }
    }
  }

  /**
   * 处理小程序 video waiting 事件
   *
   * @description
   * waiting 是 m3u8 卡顿最常见信号，统一接入 recovery 监督，5s 未恢复升级为致命处理。
   */
  function handleWaiting(event?: any) {
    void event;
    clearUnexpectedPauseRecoveryProbe('waiting');
    ui.handleWaiting();
    // 与 pause 保持一致：先写 runtime state / debug，再决定是否跳过恢复编排。
    // waiting 在后台切换、断网恢复等阶段常常是“补发事件”，保留轨迹比直接 return 更利于定位问题。
    updateM3u8LiveRuntimeState('waiting', 'video-waiting-event');
    logPlaybackEventDebug('waiting', undefined, { throttleMs: 0 });
    if (hasManagedPlaybackPauseInterruption()) {
      logPlaybackEventDebug('waiting-skip-managed-interruption', {
        activeInterruptionSources: [...activeInterruptionSources]
      });
      return;
    }
    // 已进入致命错误态时不再进入停播观察流程
    if (hasErrorOverlayShown.value) return;
    // 直播持续有画面/声音时，video 仍可能偶发 waiting。
    // 此时不应推进到 DEGRADED/RECOVERING，更不应再走用户可见错误弹层。
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Waiting, 4000);
    if (playbackGuard.shouldSuppressError) {
      return;
    }
    if (shouldUseActiveSourceProbe()) {
      armActiveSourceProbeRecovery('waiting');
      return;
    }
    // 委托 HealthMonitor 处理 waiting 信号
    healthMonitor.onWaiting();
  }

  /**
   * 错误策略执行入口（单一出口）
   *
   * @description
   * 将 errorHandler 的分类结果映射到具体动作，避免 handleError 中出现多处分支和重复副作用。
   */
  function applyErrorStrategy(
    result: ErrorHandlingResult,
    error: any,
    options?: { preErrorPlayState?: PlayerStatus; preErrorIsActive?: boolean }
  ): void {
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Error, 5000);
    const recoverablePlayState =
      options?.preErrorPlayState && options.preErrorPlayState !== PlayerStatus.ERROR
        ? options.preErrorPlayState
        : options?.preErrorIsActive
          ? PlayerStatus.PLAYING
          : null;

    syncPendingRecoveryAction(result.retryMode as PlaybackRetryMode);

    if (result.strategy === 'shield') {
      clearRecoverablePlayerError('shield', {
        restorePlayState: recoverablePlayState
      });
      return;
    }

    const effectiveStrategy = playbackStrategy.value.resolveHealthErrorStrategy({
      errorStrategy: result.strategy as PlaybackHealthErrorStrategy,
      retryMode: result.retryMode as PlaybackRetryMode
    });

    if (effectiveStrategy !== result.strategy) {
      console.warn('[useLiveRoomPage] 错误策略已按播放场景重写', {
        strategyKind: playbackStrategy.value.kind,
        originalStrategy: result.strategy,
        effectiveStrategy,
        retryMode: result.retryMode
      });
    }

    switch (effectiveStrategy) {
      case 'ignore':
        if (shouldPromoteIgnoredErrorToEarlyDegraded(error, options)) {
          console.warn('[useLiveRoomPage] IGNORE 可恢复卡顿：提前进入 DEGRADED 观察态并展示 loading', {
            playState: options?.preErrorPlayState,
            healthState: healthMonitor.state.value,
            errorMessage: error?.errMsg || error?.message || ''
          });
          healthMonitor.onWaiting();
        }
        clearRecoverablePlayerError('ignore', {
          restorePlayState: recoverablePlayState
        });
        return;

      case PlaybackGuardScene.Retry: {
        if (playbackGuard.shouldSkipRetry) {
          clearRecoverablePlayerError('retry-skip-active', {
            restorePlayState: recoverablePlayState
          });
          console.warn('[useLiveRoomPage] RETRY 跳过: 播放器仍处于活跃状态', {
            playState: playbackGuard.playState,
            lastActiveAge: playbackGuard.timeSinceLastActivity,
            reason: playbackGuard.reason
          });
          return;
        }

        clearRecoverablePlayerError('retry-enter-recovering');
        const isStreamStart = isStreamStartPhase();
        healthMonitor.onError('retry', isStreamStart);
        return;
      }

      case 'polling_retry':
        if (playbackGuard.shouldSkipRetry) {
          clearRecoverablePlayerError('polling-retry-skip-active', {
            restorePlayState: recoverablePlayState
          });
          console.warn('[useLiveRoomPage] POLLING_RETRY 跳过: 播放器仍处于活跃状态', {
            playState: playbackGuard.playState,
            lastActiveAge: playbackGuard.timeSinceLastActivity,
            reason: playbackGuard.reason
          });
          return;
        }

        clearRecoverablePlayerError('polling-retry-enter-stream-pending');
        console.warn('[useLiveRoomPage] 推流未就绪（POLLING_RETRY），进入轮询等待');
        healthMonitor.onError('polling_retry', true);
        return;

      case 'force_reload':
        console.warn('[useLiveRoomPage] 强制刷新错误（FORCE_RELOAD），显示错误弹层:', error.errMsg || error.message);
        pendingPlayerErrorMessage.value = result.userMessage || '';
        healthMonitor.onError('force_reload', false);
        return;

      case 'fatal':
        console.warn('[useLiveRoomPage] 致命错误（FATAL），显示错误弹层:', result.userMessage);
        pendingPlayerErrorMessage.value = result.userMessage || '';
        healthMonitor.onError('fatal', false);
        return;

      default:
        clearRecoverablePlayerError('shield', {
          restorePlayState: recoverablePlayState
        });
        return;
    }
  }

  /**
   * 判断是否处于推流刚开始阶段
   *
   * @description
   * 课程状态为 success 且距开播时间较近（< 120s）时视为推流刚开始阶段。
   * 此时 m3u8 真直播流可能尚未就绪，错误应降级为轮询重试。
   * 直播回放 / 录播 / 点播不应进入该分支。
   */
  function isStreamStartPhase(): boolean {
    if (courseStatus.value !== CourseStatusEnum.success) return false;
    if (hasConfirmedPlaybackOnce.value) return false;
    // 非真直播播放链路无推流概念，不应进入 STREAM_PENDING 轮询
    if (playbackStrategy.value.kind !== 'mp-live-m3u8') return false;
    const nowTimestamp = getDateAfterCalibration().getTime();

    // 初始化播放会话仍在进行中：即便直播开始时间已超过 2 分钟，也应继续按“首播未确认”处理。
    if (initSessionRunning.value) {
      return true;
    }

    // init 仅命中 active-fallback 后，给后续首个/首轮网络错误保留一段时间的 STREAM_PENDING 资格。
    if (initialPendingPollingGraceUntil.value > nowTimestamp) {
      return true;
    }

    if (!liveCourseDetailReactive.playStartTime) return true; // 无开始时间信息，保守为 true
    const startMs = toTimestamp(liveCourseDetailReactive.playStartTime);
    if (!Number.isFinite(startMs) || startMs <= 0) {
      return true;
    }
    const elapsed = nowTimestamp - startMs;
    return elapsed < 120000; // 开播后 2 分钟内视为推流开始阶段（未来时间也视为 true）
  }

  /**
   * 播放器错误处理（统一入口）
   *
   * @description
   * 错误处理流程：
   * 1. 检查错误弹窗是否已显示（防止级联触发）
   * 2. 检查播放器是否已因致命错误而停止
   * 3. 使用 errorDebouncer 去抖（防止重复处理）
   * 4. 使用 errorHandler 分类错误
   * 5. 根据分类结果执行相应处理：
   *    - IGNORE：直接忽略（不进入 recovery，避免误判）
   *    - SHIELD：跳过处理（推流期间预期错误）
   *    - RETRY：进入恢复模式（显示 loading 等待恢复）
   *    - FORCE_RELOAD：显示错误弹层（用户手动刷新）
   *    - FATAL：显示错误弹层（不可恢复）
   *
   * @param error - 错误对象
   */
  function handleError(error: any) {
    cancelActiveSourceProbeRecovery('error');
    clearUnexpectedPauseRecoveryProbe('error');
    // 1. 检查错误弹窗是否已显示（已显示则忽略后续错误，防止级联触发）
    if (hasErrorOverlayShown.value) {
      return;
    }

    // 2. 检查播放器是否已因致命错误而停止
    if (playerRetry.fatalErrorTracker.getIsStopped()) {
      return;
    }

    // 3. 使用错误去抖动器防止重复处理
    if (!playerRetry.errorDebouncer.shouldShowError(error)) {
      return;
    }

    // 4. 先抓一份“写入 error 前”的播放快照。
    //    原因：ui.handleError(error) 会把 playState 同步成 error，
    //    如果先写 store 再做分类，bufferStalledError 这类 IGNORE/SHIELD 瞬态错误
    //    会因为 playState=error 被误判成“当前非正常播放”，进而误暂停观看计时与奖励倒计时。
    const playbackGuardBeforeStoreError = getPlaybackDecision(PlaybackGuardScene.Error, 5000);

    // 5. 同步播放器错误到 store，供 UI / 调试使用
    ui.handleError(error);

    const runtimeProfile = getPlaybackRuntimeProfile();
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Error, 5000);

    // 6. 构建错误上下文（播放中感知）
    //    这里统一使用”报错前快照”参与分类，避免被 store 内的 error 状态污染。
    const errorContext: ErrorContext = {
      isPlaybackActive: playbackGuardBeforeStoreError.isActive,
      timeSinceLastSignal: playbackGuardBeforeStoreError.timeSinceLastActivity,
      isStreamStartPhase: isStreamStartPhase(),
      runtimeProfile,
      // ✅ v2.0.0 新增：画面是否已显示（用于检测”声音有画面无”情况）
      // loadedmetadata 事件触发后才为 true
      hasVideoFrame: hasVideoFrame.value,
      // ✅ v2.0.0 新增：播放器是否真正在播放（playState=PLAYING 且无错误）
      // 使用报错前的 playState 判断，避免被当前错误污染
      isActuallyPlaying: playbackGuardBeforeStoreError.playState === PlayerStatus.PLAYING
    };

    // 7. 使用 errorHandler 分类错误（上下文感知版）
    const result = errorHandler.handleError(error, errorContext);

    if (runtimeProfile.playerKind === 'video' && runtimeProfile.streamFormat === 'm3u8' && runtimeProfile.isLive) {
      const streamStartTimestamp = liveCourseDetailReactive.playStartTime
        ? toTimestamp(liveCourseDetailReactive.playStartTime)
        : 0;
      const calibratedNowTimestamp = getDateAfterCalibration().getTime();
      const withinInitialPendingPollingGrace = initialPendingPollingGraceUntil.value > calibratedNowTimestamp;
      console.warn('[useLiveRoomPage] 首播轮询资格判定', {
        strategy: result.strategy,
        streamStartPhase: errorContext.isStreamStartPhase,
        hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce.value,
        initStatus: initStatus.value,
        initialPendingPollingGraceUntil: initialPendingPollingGraceUntil.value,
        withinInitialPendingPollingGrace,
        playStartTime: liveCourseDetailReactive.playStartTime,
        streamStartTimestamp,
        calibratedNowTimestamp,
        streamStartElapsedMs: streamStartTimestamp > 0 ? calibratedNowTimestamp - streamStartTimestamp : null,
        preErrorPlayState: playbackGuardBeforeStoreError.playState,
        preErrorIsActive: playbackGuardBeforeStoreError.isActive,
        preErrorTimeSinceLastActivity: playbackGuardBeforeStoreError.timeSinceLastActivity,
        playState: playbackGuard.playState,
        healthState: healthMonitor.state.value,
        timeSinceLastActivity: playbackGuard.timeSinceLastActivity
      });
    }

    logPlaybackStatusDebug(
      'error',
      playbackGuard,
      {
        errorCode: error?.code || 'UNKNOWN',
        errorMessage: error?.errMsg || error?.message || '',
        streamStartPhase: errorContext.isStreamStartPhase,
        hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce.value,
        strategy: result.strategy,
        affectsWatchSession: result.affectsWatchSession,
        preErrorPlayState: playbackGuardBeforeStoreError.playState,
        preErrorIsActive: playbackGuardBeforeStoreError.isActive,
        preErrorTimeSinceLastActivity: playbackGuardBeforeStoreError.timeSinceLastActivity
      },
      { force: true }
    );

    // 8. 仅在确认中断时暂停观看会话，避免 warning / retry 误伤埋点
    if (result.affectsWatchSession) {
      handlePlayerErrorForWatchSession(error);
    }

    // 9. 业务计时/奖励暂停也要与错误分类保持同一套事实来源：
    //    - IGNORE/SHIELD：属于瞬态/屏蔽错误，不应仅因 playState=error 就误暂停；
    //    - 其余策略仍复用统一播放判定，必要时暂停并等待恢复链路自动拉起。
    if (
      result.strategy !== errorHandler.ErrorHandlingStrategy.IGNORE &&
      result.strategy !== errorHandler.ErrorHandlingStrategy.SHIELD
    ) {
      pausePlaybackRelatedActivities(InterruptionSource.PlayerError, playbackGuard);
    }

    // 10. 单一入口执行策略转移
    applyErrorStrategy(result, error, {
      preErrorPlayState: playbackGuardBeforeStoreError.playState,
      preErrorIsActive: playbackGuardBeforeStoreError.isActive
    });
  }

  /**
   * 刷新播放器（错误 UI 刷新按钮回调）
   *
   * @description
   * 借鉴 livecore-lite 的 handleRetryPlay 设计：
   * 1. 隐藏错误 UI
   * 2. 重置所有状态
   * 3. 恢复播放地址（回放优先）
   * 4. 更新 playerKey 触发组件重建
   * 5. ⭐ 等待播放器初始化完成（轮询检查）
   * 6. ⭐ 显式调用 play() 开始播放
   */
  async function handleRefreshPlayer() {
    clearUnexpectedPauseRecoveryProbe('refresh-player');
    clearDeferredResumePoller();
    clearDelayedHealthyResumeTimer();
    clearBackgroundInterruptedRetrySnapshot('manual-refresh');
    updateM3u8LiveRuntimeState('retry-start', 'manual-refresh');
    const manualRefreshAction = getResolvedManualRefreshAction();

    if (manualRefreshAction === 'soft-recover') {
      await handleRefreshPlayerBySoftRecover();
      return;
    }

    await handleRefreshPlayerByReload();
  }

  async function handleRefreshPlayerBySoftRecover() {
    if (isRefreshingPlayer.value) {
      console.warn('[useLiveRoomPage] 刷新播放正在进行中，忽略重复点击');
      return;
    }

    isRefreshingPlayer.value = true;

    try {
      hideErrorOverlay({ releaseInterruption: false });
      playerRetry.resetAll();
      prepareRetryForWatchSession();

      await startPlaybackSession('retry');
      retryKey.value = 0;
      markPlaybackConfirmed();
      await resumePlaybackRelatedActivities(ResumeScene.RetrySoftSuccess, getPlaybackDecision(PlaybackGuardScene.Session, 3000));
    } catch (error) {
      console.warn('[useLiveRoomPage] APP 软恢复失败，回退到重建式刷新:', error);
      isRefreshingPlayer.value = false;
      await handleRefreshPlayerByReload();
      return;
    } finally {
      isRefreshingPlayer.value = false;
    }
  }

  async function handleRefreshPlayerByReload() {
    if (isRefreshingPlayer.value) {
      console.warn('[useLiveRoomPage] 刷新播放正在进行中，忽略重复点击');
      return;
    }

    isRefreshingPlayer.value = true;
    updateM3u8LiveRuntimeState('retry-start', 'manual-refresh-reload');
    const runtimeProfile = getPlaybackRuntimeProfile();
    const relyOnAutoplayAfterReload = shouldRelyOnAutoplayAfterReload(runtimeProfile);

    // ⭐ 快速路径：播放器实际仍在活跃播放中（自动恢复），无需重建
    // 只关闭错误弹窗 + 恢复计时，跳过昂贵的组件销毁重建流程
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Refresh, 3000);
    if (playbackGuard.shouldSkipRetry) {
      console.warn('[useLiveRoomPage] 快速路径: 播放器活跃中，跳过重建', {
        playState: playbackGuard.playState,
        lastActiveAge: playbackGuard.timeSinceLastActivity,
        reason: playbackGuard.reason
      });
      // 快速路径：播放器仍活跃，不重置 playState，只隐藏弹层
      hideErrorOverlay({ skipHealthReset: true, skipPlayStateReset: true });
      playerRetry.resetAll();
      prepareRetryForWatchSession();
      // ⭐ 先确认播放状态，再恢复业务活动。
      // 否则 isStableNormalPlayback() 对直播/m3u8 只认 isConfirmed，
      // 此时 isConfirmed 尚未生效，快速路径无法恢复奖励/倒计时。
      markPlaybackConfirmed();
      try {
        await resumePlaybackRelatedActivities(ResumeScene.RetryFastPath, getPlaybackDecision(PlaybackGuardScene.Session, 3000));
      } catch {
        /* 恢复失败不阻塞 */
      }
      isRefreshingPlayer.value = false;
      return;
    }

    // 重置 initSessionArmed，防止重试过程中旧 init 会话误触发
    initSessionArmed.value = false;
    // ✅ 显示 loading 提示（使用明确文字，让用户知道正在重试）
    PlatformAdapter.showLoading('正在重试...', true);
    // 1. 统一关闭错误弹层（联动重置 hasErrorOverlayShown + showPlayerErrorOverlay + playerStore 错误状态）
    hideErrorOverlay({ releaseInterruption: false });

    // ⭐ 重置所有状态
    playerRetry.resetAll();
    lastVideoCurrentTime.value = 0;
    resetPlaybackTracking();

    // 更新 retryKey，触发 URL 缓存清除
    retryKey.value += 1;

    // ✅ 关键：重置 courseStatus 为 success，确保 BasePlayer 能渲染
    if (courseStatus.value !== CourseStatusEnum.success) {
      courseStatus.value = CourseStatusEnum.success;
    }

    // 2. ⭐ 使用 effectivePlaybackUrl（已包含回放优先、FLV转换、缓存参数）
    // 【优化】effectivePlaybackUrl 现已考虑回放地址优先 + FLV转换，直接使用
    const urlWithCacheClear = effectivePlaybackUrl.value;

    // 更新 playerStore 播放地址和状态
    playerStore.updatePlaybackUrl(urlWithCacheClear);
    playerStore.updatePlayState(PlayerStatus.LOADING);

    // 5. ⭐ 更新 playerKey，触发 BasePlayer 组件重新挂载
    playerKey.value += 1;

    // ⭐ 借鉴 livecore-lite：等待组件重新挂载
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 100));

    try {
      const initialized = await waitForPlayerInitialized(10, 200);

      // 作用域已销毁，中止后续操作
      if (scopeDisposed) {
        hideLoading();
        return;
      }

      if (!initialized) {
        console.error('[useLiveRoomPage] 播放器初始化超时');
        // ⭐ 初始化超时，尝试直接 play
      }

      // ✅ 预确认状态：在 play() 之前调用，让后续 play 事件不会被忽略
      // 【问题修复】onPlayerError 会 unconfirmStatus，导致 play 事件被忽略
      prepareRetryForWatchSession();

      // 6. 统一播放会话验证（8秒超时，成功条件=真实播放信号）
      await startPlaybackSession('retry', {
        skipExplicitPlay: relyOnAutoplayAfterReload && initialized
      });

      // ⭐ 验证成功：重置 retryKey（下次重试重新计数）
      retryKey.value = 0;

      // 会话成功后委托 HealthMonitor 监测后续卡顿/断流
      markPlaybackConfirmed();
      await resumePlaybackRelatedActivities(ResumeScene.RetryReloadSuccess, getPlaybackDecision(PlaybackGuardScene.Session, 3000));

      hideLoading();
    } catch (err) {
      hideLoading();
      console.error('[useLiveRoomPage] 刷新播放失败:', err);
      // ✅ 统一入口：使用 showErrorOverlayAndPausePlayer 而非直接 ui.showPlayerError
      // 确保 hasErrorOverlayShown 标志位正确同步，后续错误被正确拦截
      isRefreshingPlayer.value = false;
      showErrorOverlayAndPausePlayer(undefined, {
        allowWhileRefreshing: true
      });
      // 如果播放失败，错误会在 handleError 中处理
    } finally {
      isRefreshingPlayer.value = false;
    }
  }

  const pageSession = useLiveRoomPageSession({
    liveInfo,
    initialize,
    cleanup,
    onPageHide: () => {
      // 页面暂离与网络中断复用同一暂停入口，避免计时语义分叉。
      pausePageActivities(InterruptionSource.PageHide);
    },
    onPageShow: async () => {
      // 页面恢复统一走恢复管线，确保课程状态、观看计时、活动倒计时按顺序拉起。
      await resumePageActivities(ResumeReason.PageShow);
    },
    // 音频中断回调（仅在 MP-WEIXIN 下由 useLiveRoomPageSession 内部调用）
    onAudioInterruptionBegin: () => {
      pausePageActivities(InterruptionSource.AudioInterruption);
    },
    onAudioInterruptionEnd: async () => {
      await resumePageActivities(ResumeReason.AudioEnd);
    }
  });

  // #ifdef MP-WEIXIN
  /**
   * 小程序网络状态兜底。
   *
   * @description
   * 真机弱网/断网时，video 不一定可靠派发 pause/error；
   * 这里直接以网络状态作为页面级暂停/恢复信号，避免断网期间观看时长继续累计。
   */
  const handleNetworkStatusChange = (res: { isConnected?: boolean }) => {
    const isConnected = res?.isConnected !== false;

    if (!isConnected) {
      pausePageActivities(InterruptionSource.NetworkDown);
      return;
    }

    void resumePageActivities(ResumeReason.NetworkUp);
  };

  uni.getNetworkType({
    success: (res: any) => {
      const networkType = String(res?.networkType || '').toLowerCase();
      const isConnected = networkType !== '' && networkType !== 'none' && networkType !== 'unknown';
      isNetworkAvailable.value = isConnected;
      if (!isConnected) {
        activeInterruptionSources.add(InterruptionSource.NetworkDown);
      }
    }
  });
  uni.onNetworkStatusChange(handleNetworkStatusChange);
  // #endif

  watch(
    () => healthMonitor.state.value,
    (state, previousState) => {
      const preserveBackgroundRetrySnapshot = shouldPreserveBackgroundRetrySnapshot();
      const enteringRecovering = state === HealthState.RECOVERING && previousState !== HealthState.RECOVERING;
      const leavingRecoveringOrFatal =
        (previousState === HealthState.RECOVERING || previousState === HealthState.FATAL) &&
        state !== HealthState.RECOVERING &&
        state !== HealthState.FATAL;

      if (!hasErrorOverlayShown.value && !isRefreshingPlayer.value) {
        if (state === HealthState.DEGRADED || state === HealthState.RECOVERING) {
          PlatformAdapter.showLoading('', true);
        } else if (state === HealthState.STREAM_PENDING) {
          PlatformAdapter.showLoading('', true);
        } else {
          hideLoading();
        }
      } else if (state !== HealthState.DEGRADED && state !== HealthState.STREAM_PENDING) {
        hideLoading();
      }

      if (enteringRecovering) {
        if (activeInterruptionSources.delete(InterruptionSource.PlayerError)) {
          console.log('[useLiveRoomPage] HealthMonitor 进入 RECOVERING：清理遗留 player-error 中断源');
        }
      } else if (leavingRecoveringOrFatal && showPlayerErrorOverlay.value) {
        console.log('[useLiveRoomPage] HealthMonitor 已离开恢复/致命阶段，关闭错误弹窗', {
          previousState,
          state
        });
        hideErrorOverlay({
          skipHealthReset: true,
          preserveBackgroundRetrySnapshot,
          skipPlayStateReset: true
        });

        if (!isRefreshingPlayer.value) {
          if (state === HealthState.DEGRADED) {
            PlatformAdapter.showLoading('', true);
          } else if (state === HealthState.STREAM_PENDING) {
            PlatformAdapter.showLoading('', true);
          }
        }
      }

      // HealthMonitor 的恢复态转换并不一定来自 handleError；
      // 例如健康哨兵可直接把 HEALTHY -> DEGRADED -> RECOVERING。
      // 因此这里补一层状态监听，确保“播放不正常时暂停观看计时/奖励倒计时”
      // 始终复用同一套最新播放判定，而不是只覆盖播放器 error 事件链路。
      if (state === HealthState.RECOVERING || state === HealthState.STREAM_PENDING || state === HealthState.FATAL) {
        const scene = state === HealthState.STREAM_PENDING ? PlaybackGuardScene.Waiting : PlaybackGuardScene.Error;
        pausePlaybackRelatedActivities(`health-${state}`, getPlaybackDecision(scene, 5000));
        return;
      }

      if (state === HealthState.HEALTHY || state === HealthState.IDLE) {
        lastPlaybackInterruptionPauseReason = '';
        lastPlaybackInterruptionAt = 0;
      }
    }
  );

  watch(
    () => [
      healthMonitor.state.value,
      hasErrorOverlayShown.value,
      activeInterruptionSources.size,
      isTracking.value,
      playerStore.playState,
      isRefreshingPlayer.value,
      isNetworkAvailable.value
    ],
    () => {
      if (shouldScheduleTrackingConsistencyRepair()) {
        scheduleTrackingConsistencyRepair('reactive-watch');
        return;
      }

      clearTrackingConsistencyRepairTimer();
    }
  );

  // ✅ 回放就绪时清理错误弹窗状态（IM PLAYBACK_READY 事件触发 applyPlaybackState 重建播放器，
  // 但不会清理 hasErrorOverlayShown / showPlayerErrorOverlay，需要在此处联动）
  const onPlaybackRefreshed = (): void => {
    clearBackgroundInterruptedRetrySnapshot('playback-refreshed');
    hideErrorOverlay();
  };
  globalBus.on(LiveEvents.PLAYBACK_REFRESHED, onPlaybackRefreshed);

  // ✅ 组件卸载时清理所有自身定时器（避免内存泄漏）
  onScopeDispose(() => {
    m3u8ActiveProbeRecovery.destroy();
    clearDelayedHealthyResumeTimer();
    clearDeferredResumePoller();
    clearTrackingConsistencyRepairTimer();
    scopeDisposed = true;
    supersedeActivePlaybackSession('Scope disposed');
    // 统一清理所有恢复/重试/观察状态
    resetAllRecoveryState();
    clearBackgroundInterruptedRetrySnapshot('scope-dispose');
    healthMonitor.destroy();
    clearUnexpectedPauseRecoveryProbe('scope-dispose');
    hideLoading();
    // ✅ 清理 iOS 静音恢复管理器
    iosMutedRecovery.destroy();
    // #ifdef MP-WEIXIN
    uni.offNetworkStatusChange(handleNetworkStatusChange);
    // #endif
    // 清理事件监听
    globalBus.off(LiveEvents.PLAYBACK_REFRESHED, onPlaybackRefreshed);
  });

  return {
    initStatus,
    errorMessage,
    liveInfo,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    watchedSeconds,
    businessMessage,
    onlineCount,
    courseStatus,
    isCourseEnded,
    playerBridge,
    playerId: ui.playerId,
    playerKey, // ✅ 播放器组件重建 key（刷新按钮触发更新）
    effectivePlaybackUrl, // ⭐ 新增：带缓存清除参数的播放地址（借鉴 RoomPlayer）
    retryKey, // ⭐ 新增：重试计数器（供调试和 URL 缓存清除）
    playbackUrl: ui.playbackUrl,
    playerInitialTime,
    playerLoop,
    playerType: resolvedPlayerType, // ✅ 动态播放器类型（使用共享函数）
    isLiveMode, // ✅ 真直播模式判断（供外部使用）
    enableProgressGesture,
    // ✅ 循环模式进度同步相关方法（录播/伪直播进度恢复、页面恢复等场景）
    isInFirstChunk,
    syncProgressByDate,
    commentInput: ui.commentInput,
    showStatusView: ui.showStatusView,
    statusTitle: ui.statusTitle,
    showCommentPanel: ui.showCommentPanel,
    showMoreEntry: ui.showMoreEntry,
    showShareEntry: ui.showShareEntry,
    showDescEntry: ui.showDescEntry,
    descLabel: computed(() => liveCourseDetailReactive.shareName || '课程介绍'),
    descContent: computed(() => liveCourseDetailReactive.shareDesc || ''),
    commentMaxLength: ui.commentMaxLength,
    ...features,
    commentPlaceholder: ui.commentPlaceholder,
    commentDisabled: ui.commentDisabled,
    sendDisabled: ui.sendDisabled,
    updateCommentInput: ui.updateCommentInput,
    handleSendComment: ui.handleSendComment,
    // 开播倒计时
    countdownText: ui.countdownText,
    showCountdown: ui.showCountdown,
    isNotStarted: ui.isNotStarted,
    handleRetry: pageSession.handleRetry,
    handlePlay,
    handlePause,
    handleWaiting,
    handleEnded,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleCanPlay,
    handleProgress,
    handleError,
    handleStateChange,
    // ✅ 播放器错误 UI 状态
    showPlayerErrorOverlay,
    playerOverlayMode,
    playerErrorMessage,
    m3u8LiveRuntimeState: computed(() => m3u8LiveRuntimeState.value),
    m3u8LiveRuntimeReason: computed(() => m3u8LiveRuntimeReason.value),
    isRecovering, // ✅ 播放器恢复中状态（computed 派生自 HealthMonitor）
    isAutoRetrying, // ✅ 致命错误后自动静默重试中（computed 派生自 HealthMonitor）
    showPlayerRefreshButton, // ✅ 仅在自动重试彻底耗尽且错误弹层真正可见时显示手动刷新按钮
    isStreamPending: computed(() => healthMonitor.isStreamPending), // ✅ 推流未就绪轮询中
    // ✅ v2.0.0 新增：播放状态感知（用于弹层显示条件）
    isActuallyPlaying: computed(() => playerStore.playState === PlayerStatus.PLAYING),
    hasVideoFrame, // ✅ v2.0.0 新增：画面显示状态
    handleRefreshPlayer, // ✅ 刷新播放器（由 useLiveRoomPage 处理）
    // ✅ Phase 3 新增：统一恢复检查器
    resumeChecker
  };
}
