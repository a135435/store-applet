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
import {
  PlayerType,
  PlayerStatus,
  isPlaybackStateActive,
  isPlaybackStateConfirmed,
  type PlayerError
} from '@/subPackages/JTLive/modules/player/types';
import {
  resolvePlayerType,
  isPlaybackLikeMode,
  isTrueLiveMode,
  normalizePlaybackSrc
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
  MANAGED_PLAYBACK_PAUSE_INTERRUPTTION_SOURCES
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
  INITIAL_PENDING_POLLING_GRACE_MS
} from '@/subPackages/JTLive/constants/timing';
import { useLiveInit } from './useLiveInit';
import { useLiveRoomFeatures } from './useLiveRoomFeatures';
import { useLiveRoomPageSession } from './useLiveRoomPageSession';
import { useLiveRoomUI } from './useLiveRoomUI';
import { useStreamLineSwitch } from '@/subPackages/JTLive/hooks/useStreamLineSwitch';
import type { ResumeCheckCode, ResumeCheckScene } from '@/subPackages/JTLive/modules/watch';
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store';
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry';
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter';
import { getPlatform } from '@/subPackages/JTLive/core/utils/env';
import { reportPlayerStall, reportRoomEvent } from '@/subPackages/JTLive/modules/player/liveMonitor';
import { globalBus } from '@/subPackages/JTLive/core/event/bus';
import { LiveEvents, type PlayerSilentRetryEventPayload } from '@/subPackages/JTLive/core/event/types';
import { createCacheStorage } from '@/utils/cache/storage';
import { CacheConfig } from '@/utils/S/cache/config';

export function useLiveRoomPage() {
  // ✅ 时间校准工具（用于录播/伪直播进度同步和直播时间校准）
  const { getDateAfterCalibration } = useLocalTimeCalibration();

  // ✅ v2.2.1 提前声明：首播确认状态（需在 useLiveInit 之前声明，供 playState watcher 检查）
  const hasConfirmedPlaybackOnce = ref(false);

  // 首播确认延迟定时器：PLAYING 持续 ≥3s 才真正确认，防止 Android 短暂虚假 PLAYING 提前触发倒计时
  let playbackConfirmTimer: ReturnType<typeof setTimeout> | null = null;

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
    isPlaybackSwitchingToLivePlayback,
    switchToLivePlayback,
    initialize,
    cleanup,
    sendComment,
    onlineCount,
    watchedSeconds,
    isMediaCompleted,
    isTracking,
    flushWatchSession,
    drainWatchReportQueue,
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
    },
    hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce // ✅ v2.2.1 新增：首播确认检查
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
    sendComment,
    hasConfirmedPlaybackOnce,
  });

  // ============================================
  // ✅ 直播线路切换（注入 playerBridge.quickSwitch 实现 stop→play 显式控制）
  // ============================================
  const streamLineSwitch = useStreamLineSwitch({
    doSwitch: (url: string) => playerBridge.quickSwitch(url, true),
    updateMediaSrc: (url: string) => { liveCourseDetailReactive.mediaSrc = url },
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
    shouldPauseBusinessOnPlayerPause: () => !isM3u8LiveStream(),
    // 业务层传递：稳定播放判定（观看时长/奖励恢复）
    shouldHandlePlayerTimeUpdate: () => isStableNormalPlayback(3000),
    // 状态纠正门禁：区分首播阶段与错误恢复窗口
    shouldCorrectStateByTimeUpdate: () => {
      // Bug 3 修复：策略切换去抖窗口内忽略旧策略残留的 timeupdate
      if (Date.now() < strategySwitchDebounceUntil) return false;

      // 对齐 Demo：m3u8 恢复窗口内只信任 play GOLD 信号，
      // 不能让残留 timeupdate 把 RETRYING / ERROR 直接抬回 PLAYING。
      if (isM3u8LiveStream()) {
        if (
          playerStore.playState === PlayerStatus.ERROR ||
          playerStore.playState === PlayerStatus.RETRYING ||
          hasErrorOverlayShown.value
        ) {
          return false;
        }

        // 首播期仅允许从 LOADING / READY 被 timeupdate 兜底纠偏，
        // 避免重试重建后的残留 timeupdate 把新会话提前判成 PLAYING。
        if (!hasConfirmedPlaybackOnce.value) {
          return (
            playerStore.playState === PlayerStatus.LOADING ||
            playerStore.playState === PlayerStatus.READY ||
            // init 首播阶段允许从 BUFFERING 被 timeupdate 纠偏回播放态：
            // - 解决首帧 play 后立刻 waiting、但后续只补 timeupdate 不再补 play 的真机链路；
            // - 仅限 initSessionRunning，避免放宽到 retry/重建阶段，被旧实例残留 timeupdate 污染。
            (initSessionRunning.value && playerStore.playState === PlayerStatus.BUFFERING)
          );
        }
      }

      // 首播阶段（尚未达到 confirmed）：允许纠正状态，帮助 init 会话确认成功
      if (!hasConfirmedPlaybackOnce.value) {
        return true;
      }

      const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);

      // 错误 / 重试态下不允许残留 timeupdate 直接把状态纠正成 playing，
      // 其余链路由唯一权威状态机 playState 决定是否继续纠偏。
      if (playerStore.playState === PlayerStatus.ERROR || playerStore.playState === PlayerStatus.RETRYING) {
        return false;
      }

      // ENDED + 真实进度推进 = 矛盾状态，直接允许纠正。
      // 场景：iOS mp4 回放视频自然结束后重新轮播，旧 "ended" 事件将 playState 设为 ENDED，
      // 但 timeupdate 持续报告推进的 currentTime，说明视频实际仍在播放。
      // 真正结束的视频不会产生推进的 timeupdate，所以这是安全的纠正。
      // 注意：不能用 playbackGuard.isActive 判断，因为它内部调用 isPlaybackStateActive(ENDED)=false，
      // 会形成 ENDED → isActive=false → 不纠正 → ENDED 的自锁循环。
      // 直接使用 hasRecentVideoProgress 绕过 playState 检查。
      if (playerStore.playState === PlayerStatus.ENDED && hasRecentVideoProgress(5000)) {
        return true;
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

  function getRelaxedPlayableSignalWindow(options?: { forHealthMonitor?: boolean; baseWindowMs?: number }): number {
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
    const playState = playerStore.playState;
    const healthState = healthMonitor.state.value;
    const isRecoveryPhase =
      playState === PlayerStatus.BUFFERING ||
      playState === PlayerStatus.RETRYING ||
      playState === PlayerStatus.ERROR ||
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

  // Bug 3 修复：策略切换去抖窗口，防止 Android 上回放切换时旧策略残留信号触发重复初始化
  let strategySwitchDebounceUntil = 0
  let strategySwitchRetryTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null

  function clearStrategySwitchRetryTimer(): void {
    if (strategySwitchRetryTimer) {
      globalTimerRegistry.clearTimeout(strategySwitchRetryTimer);
      strategySwitchRetryTimer = null;
    }
  }

  function armStrategySwitchRetry(): void {
    clearStrategySwitchRetryTimer();
    const delay = Math.max(strategySwitchDebounceUntil - Date.now(), 0);
    strategySwitchRetryTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        strategySwitchRetryTimer = null;
        startInitPlaybackSessionIfNeeded();
      },
      delay,
      'strategy-switch-init-retry'
    );
  }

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
    getLastPlayableAge: () => getSignalAge(lastPlayableSignalAt.value),
    // strongSignal 年龄（mp4 场景）
    // 回放链路（页面恢复 / 电话恢复 / 网络恢复 / 播放错误恢复）最终都会收敛到 resumeChecker，
    // 而 mp4 策略的恢复门禁依赖最近一次 timeupdate 形成的 strongSignal：
    // - 有近期 strongSignal：认为回放已经重新稳定播放，可以恢复观看计时与奖励倒计时
    // - 没有近期 strongSignal：继续保持暂停态，等待后续真实播放信号
    //
    // 这里必须返回真实信号年龄，不能写死 Infinity；
    // 否则 mp4 回放场景会被永久判定为 signal-expired，导致页面恢复后 watch session、
    // 红包、积分、完播奖励都无法继续恢复。
    //
    // m3u8 直播策略不会消费该字段，因此返回真实年龄不会影响直播恢复链路。
    getLastStrongAge: () => getSignalAge(lastStrongPlaybackSignalAt.value),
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
    // 活跃中断源数量。
    // PlayerError 是“播放异常恢复链路自身”的中断源：自动重试成功 / HealthMonitor 恢复 HEALTHY 后，
    // 它可能仍短暂残留，等待统一恢复成功后在 resumePlaybackRelatedActivities() 末尾清理。
    // 如果这里把仅剩 PlayerError 也报给 watch gate，会导致：
    // - playState watcher 已把 watch tick 拉起；
    // - handlePlayerRetrySuccessForWatchSession() 却因 checker 拒绝恢复；
    // - features.resumeRewardActivities() 不执行，红包/积分倒计时不恢复。
    // 页面隐藏、音频打断、网络断开仍会计入阻断，不影响 m3u8 的外部中断保护。
    getActiveInterruptionCount: () =>
      Array.from(activeInterruptionSources).filter((source) => source !== InterruptionSource.PlayerError).length,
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
    isCourseEnded: () => isCourseEnded.value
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
      enterRetrying('health-monitor-show-recovery', {
        runtimeEvent: 'recovering'
      });
    },
    onHideRecovery: () => {},
    // ✅ v2.1.0 修复：STREAM_PENDING 状态需要显示"等待推流"弹窗，而不是一直 loading
    onShowStreamPending: () => {
      playerStore.transitionTo(PlayerStatus.LOADING, 'health-monitor-show-stream-pending');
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
    // probe 成功后的轻量恢复：源可达说明流正常，waiting 只是缓冲，play() 即可，无需重建组件
    onSoftRecover: async () => { await playerBridge.play(); },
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
      enterRetrying(`silent-retry-attempt:${snapshot.phase}:${snapshot.attempt}`, {
        runtimeEvent: 'retry-start'
      });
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
      // ✅ 重置全部重试/错误辅助状态，避免残留状态影响下次错误处理
      // 包含：errorDebouncer、fatalErrorTracker、retryHandler、isPlayerStopped
      playerRetry.resetAll();
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_SUCCESS, snapshot);
      resumePlaybackActivitiesAfterHealthy('silent-retry-success');
    },
    onSilentRetryExhausted: (snapshot) => {
      playerStore.transitionTo(PlayerStatus.ERROR, `silent-retry-exhausted:${snapshot.phase}`);
      updateM3u8LiveRuntimeState('fatal', `silent-retry-exhausted:${snapshot.phase}`);
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_EXHAUSTED, snapshot);
    },
    onFatalOverlayVisible: (snapshot) => {
      playerStore.transitionTo(PlayerStatus.ERROR, `fatal-overlay:${snapshot?.phase || 'unknown'}`);
      updateM3u8LiveRuntimeState('fatal', `fatal-overlay:${snapshot?.phase || 'unknown'}`);
      emitUserVisibleFatalEvent(playerErrorMessage.value || pendingPlayerErrorMessage.value, snapshot);
      // 自动重试耗尽，显示手动恢复按钮时，强制上报当前观看进度保障直播分数据
      flushWatchSession();
    },
    onRecoveredToHealthy: (fromState) => {
      lastHealthyRecoveryAt = Date.now();
      updateM3u8LiveRuntimeState('play', `healthy-from-${fromState}`);
      console.log('[useLiveRoomPage] HealthMonitor 恢复为 HEALTHY，尝试恢复业务计时', {
        fromState
      });
      // ✅ v2.1.8 修复：恢复时重置全部重试/错误辅助状态
      // 包含：errorDebouncer（去抖器）、fatalErrorTracker（致命错误追踪）、retryHandler
      // 解决：恢复后 errorDebouncer 残留导致后续相同错误被误过滤、
      //       fatalErrorTracker 残留计数导致误判达到最大致命错误次数
      playerRetry.resetAll();
      // ✅ 首播确认改为延迟确认：不再直接调 markPlaybackConfirmed，
      // 而是启动 3s 确认定时器，PLAYING 持续稳定后才确认。
      // 解决：Android m3u8 短暂 PLAYING 导致过早确认 → 倒计时提前启动。
      if (!hasConfirmedPlaybackOnce.value && isPlaybackStateConfirmed(playerStore.playState)) {
        startPlaybackConfirmation(`healthy-from-${fromState}`);
      }
      resumePlaybackActivitiesAfterHealthy(`healthy-from-${fromState}`);
    },
    onRecoveredFromStreamPending: () => {
      lastHealthyRecoveryAt = Date.now();
      if (isPlaybackStateConfirmed(playerStore.playState)) {
        // 同样改为延迟确认，避免 STREAM_PENDING 恢复时的短暂 PLAYING 导致过早确认
        if (!hasConfirmedPlaybackOnce.value) {
          startPlaybackConfirmation('stream-pending-recovered');
        } else {
          console.log('[useLiveRoomPage] 从 STREAM_PENDING 恢复成功，已确认过首播', {
            playState: playerStore.playState
          });
        }
      }
      // ✅ v2.1.8 修复：与 onRecoveredToHealthy 保持一致，重置全部重试/错误状态
      playerRetry.resetAll();
      // STREAM_PENDING 回到可播放态后复用 HEALTHY 恢复管线，
      // 保证 PlayerError 残留、稳定窗口、watch session 与奖励倒计时恢复口径一致。
      resumePlaybackActivitiesAfterHealthy(ResumeScene.StreamPendingRecovered);
    }
  });

  const m3u8RuntimeOverlayMode = computed<PlayerOverlayMode>(() => {
    if (!shouldUseActiveSourceProbe()) {
      return 'none';
    }

    if (healthMonitor.state.value === HealthState.STREAM_PENDING) {
      return 'stream_pending';
    }

    switch (playerStore.playState) {
      case PlayerStatus.RETRYING:
        return 'recovering';
      case PlayerStatus.ERROR:
        return 'fatal';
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
        // ✅ v2.2.0 改进：STREAM_PENDING 已取消，统一用初始化提示
        return '直播连接中，请稍候';
      case 'recovering':
        return '直播连接中，请稍候';
      case 'fatal':
        return '直播连接失败，请点击重试';
      default:
        return '直播连接中，请稍候';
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
    // 确保 healthMonitor.state 变化时触发 computed 重新求值
    // （fatalOverlayVisible 是非响应式私有字段，仅通过 state 间接追踪）
    void healthMonitor.state.value;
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
  function clearLegacyPlayerOverlay(options?: { skipPlayStateReset?: boolean }): void {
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
    return (
      activeInterruptionSources.has(InterruptionSource.PageHide) ||
      activeInterruptionSources.has(InterruptionSource.AudioInterruption)
    );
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
  const isRecovering = computed(() => playerStore.playState === PlayerStatus.RETRYING);

  // ✅ 统一以 playState.RETRYING 作为自动重试中的唯一权威判定
  const isAutoRetrying = computed(() => playerStore.playState === PlayerStatus.RETRYING);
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
      return playerOverlayMode.value === 'fatal' && !isAutoRetrying.value;
    }

    return playerOverlayMode.value === 'fatal' && !isAutoRetrying.value;
  });
  const isActuallyPlaying = computed(() => {
    // 错误/恢复覆盖层可见时，即使底层因残留事件把 playState 回写成 PLAYING，
    // 也不能把当前态视为“实际正常播放”，否则会把 fatal overlay 连同重试按钮一起隐藏。
    if (showPlayerErrorOverlay.value) {
      return false;
    }

    return playerStore.playState === PlayerStatus.PLAYING;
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
  const effectivePlaybackUrl = computed(() => {
    const rawUrl = normalizePlaybackSrc(rawSourceUrl.value); // ← 使用干净源URL
    if (!rawUrl) return '';

    // 仅在重试时（retryKey > 0）追加缓存清除参数
    if (retryKey.value > 0) {
      const separator = rawUrl.includes('?') ? '&' : '?';
      // 使用时间戳确保每次重试都是唯一 URL，强制清除播放器缓存
      return `${rawUrl}${separator}_t=${Date.now()}&_retry=${retryKey.value}`;
    }

    return rawUrl;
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
  // HealthMonitor 从 RECOVERING/FATAL 恢复到 HEALTHY 的时间戳，
  // 用于 handleWaiting 冷却：恢复后短时间内跳过 stallCheck，避免瞬态 waiting 触发不必要的重载。
  let lastHealthyRecoveryAt = 0;
  let playerStallReportCount = 0;

  // ✅ 播放器刷新状态（防止重复点击）
  const isRefreshingPlayer = ref(false);
  // ✅ 作用域销毁标志（用于中断 handleRefreshPlayer 中的异步轮询）
  let scopeDisposed = false;
  // ✅ 手动刷新触发自动重试时跳过 probe 前置检查
  // 用户主动操作表明尝试意愿，不应被 probe 拦截
  let skipNextAutoRetryProbe = false;
  // ✅ 播放会话管理（避免旧会话回调污染新会话）
  let activePlaybackSessionId = 0;
  let playbackSessionTimeout: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let playbackSessionPoller: ReturnType<typeof globalTimerRegistry.setInterval> | null = null;
  let delayedHealthyResumeTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let deferredResumePoller: ReturnType<typeof globalTimerRegistry.setInterval> | null = null;
  let trackingConsistencyRepairTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let m3u8PlaybackConfirmedFallbackTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  // 当前已入队的一致性自愈原因。
  // 作用：
  // 1. 对高频 timeupdate/progress 触发做幂等保护；
  // 2. 排查时可明确“当前挂起的是哪一轮自愈任务”。
  let trackingConsistencyRepairPendingReason = '';
  let deferredResumePollerDeadline = 0;
  let activePlaybackSessionScene: 'init' | 'retry' | null = null;
  let activePlaybackSessionSawGoldPlay = false;
  let activePlaybackSessionResolve: (() => void) | null = null;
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
  let lastRecoverTrackingFailureAt = 0;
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
      isPlaybackStateConfirmed(playerStore.playState as PlayerStatus) ||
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

  function enterRetrying(
    reason: string,
    options?: {
      runtimeEvent?: M3u8LiveRuntimeEvent;
      message?: string;
      showOverlay?: boolean;
    }
  ): void {
    const message = String(options?.message || pendingPlayerErrorMessage.value || '').trim();
    if (message) {
      pendingPlayerErrorMessage.value = message;
    }

    playerStore.transitionTo(PlayerStatus.RETRYING, reason);
    updateM3u8LiveRuntimeState(options?.runtimeEvent ?? 'retry-start', reason);
    void pausePlaybackBusinessActivities({
      watchSessionPause: WatchSessionPauseSemantic.PlaybackInterruption
    });

    if (options?.showOverlay) {
      presentPlayerOverlay('recovering', message || pendingPlayerErrorMessage.value);
    }
  }

  function getActiveSourceProbeUrl(): string {
    return effectivePlaybackUrl.value || normalizePlaybackSrc(rawSourceUrl.value) || '';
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
      // 直播分包已弃用 STREAM_PENDING 轮询，主动探测失败统一进入 RECOVERING 自动重试。
      healthMonitor.onError('retry', false);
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

  function shouldResolveRetrySessionByWeakEvidence(): boolean {
    if (playbackStrategy.value.kind !== 'mp-live-m3u8') {
      return false;
    }

    if (hasErrorOverlayShown.value || activeInterruptionSources.size > 0 || !playerStore.initialized) {
      return false;
    }

    const isLoadingOrPlaying =
      playerStore.playState === PlayerStatus.LOADING || playerStore.playState === PlayerStatus.PLAYING;

    if (!isLoadingOrPlaying) {
      return false;
    }

    // m3u8 真机链路下 progress / timeupdate 不可靠，很多情况下根本不会触发；
    // 这里不能再把模拟器里才容易出现的 progress / timeupdate 当成 retry-session 成功证据。
    // 直播分包统一只认 play 派生出的 playableSignal，保证与真机行为一致。
    return hasRecentPlayableSignal(getRelaxedPlayableSignalWindow());
  }

  function shouldResolveMp4InitSessionByWeakEvidence(windowMs: number): boolean {
    if (playbackStrategy.value.kind !== 'mp-live-replay-mp4') {
      return false;
    }

    if (hasConfirmedPlaybackOnce.value || hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
      return false;
    }

    if (!playerStore.initialized) {
      return false;
    }

    // v2.1.10 修复：回放首播 BUFFERING 态直接接受弱证据 resolve
    // 场景：回放初始化 seek 到恢复位置时，播放器进入 BUFFERING 等待数据，
    //       loadedmetadata 已触发（initialized=true）但 timeupdate 尚未到来，
    //       8s init session 会超时并触发 RECOVERING。
    //
    // BUFFERING + initialized=true 已是充分证据：
    //   - initialized=true 保证 loadedmetadata 已触发（源有效、元数据已解析）
    //   - playState=BUFFERING 说明播放器正在尝试播放但等待数据
    //   - 无需额外检查 hasRecentPlayableSignal：
    //     loadedmetadata 可能在 init 早期就触发（设置 playableSignal），
    //     但 session 要等到 initStatus='success'（IM连接、数据加载完成）才启动，
    //     此时信号可能已远超 windowMs。这属于正常的 init 流程延迟，不应视为异常。
    //
    // 安全性：
    //   - active-fallback 不设置 hasConfirmedPlaybackOnce，watchdog BUFFERING 保护继续生效
    //   - 业务计时（红包/积分倒计时）仍需等待真实 timeupdate 才恢复
    //   - 真正的播放失败（无 loadedmetadata → initialized=false、error 事件）不会命中此路径
    //   - PLAYING 态仍保留 hasRecentPlayableSignal 检查，避免短暂假 PLAYING 误判
    if (playerStore.playState === PlayerStatus.BUFFERING) {
      return true;
    }

    if (playerStore.playState === PlayerStatus.PLAYING) {
      return hasRecentPlayableSignal(windowMs);
    }

    return false;
  }

  function markActiveSourceProbeRecovered(trigger: string): void {
    m3u8ActiveProbeRecovery.markRecovered(trigger);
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
    // 仅在异常状态下输出诊断日志，正常播放由唯一权威状态机 playState 判定
    const isNormalPlayback = isPlaybackStateConfirmed(playerStore.playState) && !hasErrorOverlayShown.value;
    if (isNormalPlayback) return;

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

  /**
   * 清理一致性自愈延迟任务。
   *
   * @description
   * timer 与 pending reason 必须同步清理，
   * 否则后续调度会误以为仍有旧任务在排队。
   */
  function clearTrackingConsistencyRepairTimer(): void {
    if (!trackingConsistencyRepairTimer) {
      trackingConsistencyRepairPendingReason = '';
      return;
    }

    globalTimerRegistry.clearTimeout(trackingConsistencyRepairTimer);
    trackingConsistencyRepairTimer = null;
    trackingConsistencyRepairPendingReason = '';
  }

  /**
   * 统一判定当前是否仍处于“业务计时不可恢复”的阻塞态。
   *
   * @description
   * 这里显式把播放器 retry/error 与 HealthMonitor recovering/fatal/stream_pending
   * 收敛为同一套事实来源，避免 pause 链路、resume 链路、自愈链路各自判断，
   * 导致“恢复中已误恢复倒计时”的状态分裂。
   */
  function isPlaybackBusinessResumeBlocked(
    playState: PlayerStatus = playerStore.playState as PlayerStatus,
    healthState: HealthState = healthMonitor.state.value
  ): boolean {
    // mp4 回放的连续 currentTime 推进是业务恢复的强证据。
    // Android 小程序在网络抖动后可能画面已恢复，但 HealthMonitor 仍滞留在 recovering/fatal。
    // 此时继续把 healthState 当作一票否决，会导致观看计时和红包倒计时长期暂停。
    if (hasStableMp4ProgressForBusinessRecovery(playState)) {
      return false;
    }

    return (
      playState === PlayerStatus.RETRYING ||
      playState === PlayerStatus.ERROR ||
      healthState === HealthState.RECOVERING ||
      healthState === HealthState.FATAL ||
      healthState === HealthState.STREAM_PENDING
    );
  }

  function hasBlockingBusinessInterruptionSource(): boolean {
    return Array.from(activeInterruptionSources).some((source) => source !== InterruptionSource.PlayerError);
  }

  /**
   * mp4 回放业务恢复强证据。
   *
   * 只服务 `mp-live-replay-mp4`：
   * - m3u8 真直播继续走 play GOLD / HealthMonitor / active source probe 链路；
   * - 这里不读取 m3u8 的 timeupdate 作为恢复依据，避免影响直播恢复策略。
   */
  function hasStableMp4ProgressForBusinessRecovery(
    playState: PlayerStatus = playerStore.playState as PlayerStatus,
    windowMs = 5000
  ): boolean {
    if (playbackStrategy.value.kind !== 'mp-live-replay-mp4') return false;
    if (playState !== PlayerStatus.PLAYING) return false;
    if (videoProgressStreak.value < 2) return false;
    if (!hasRecentVideoProgress(windowMs)) return false;
    if (hasErrorOverlayShown.value || showPlayerErrorOverlay.value) return false;
    if (!isNetworkAvailable.value || isRefreshingPlayer.value) return false;

    return !hasBlockingBusinessInterruptionSource();
  }

  /**
   * 判定是否允许清理“最近一次播放中断”观察窗口。
   *
   * @description
   * 只有真正退出恢复阻塞态后，才允许清理 lastPlaybackInterruptionAt；
   * 避免在 recovering / retrying 过程中，因为 playState 短暂回到可播放态而过早清零，
   * 进而让后续稳定播放判定提前放行。
   */
  function canClearPlaybackInterruptionWindow(
    playState: PlayerStatus = playerStore.playState as PlayerStatus,
    healthState: HealthState = healthMonitor.state.value
  ): boolean {
    if (isPlaybackBusinessResumeBlocked(playState, healthState)) {
      return false;
    }

    return isPlaybackStateConfirmed(playState) || playState === PlayerStatus.IDLE;
  }

  function shouldScheduleTrackingConsistencyRepair(): boolean {
    if (scopeDisposed) return false;
    if (isTracking.value) return false;
    if (isRefreshingPlayer.value) return false;
    if (hasErrorOverlayShown.value) return false;
    if (
      activeInterruptionSources.size > 0 &&
      !hasStableMp4ProgressForBusinessRecovery()
    ) {
      return false;
    }
    if (!isNetworkAvailable.value) return false;

    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 5000);
    // 恢复中/重试中不允许触发一致性自愈，否则会把“本应继续暂停”的 tracking 提前拉起。
    if (isPlaybackBusinessResumeBlocked(playbackGuard.playState)) {
      return false;
    }

    return isStableNormalPlayback(playbackGuard.windowMs, playbackGuard);
  }

  function scheduleTrackingConsistencyRepair(reason: string): void {
    if (!shouldScheduleTrackingConsistencyRepair()) {
      return;
    }

    // 幂等保护：
    // timeupdate / progress 是高频事件，若每次都 clear + reschedule，
    // 会导致 2.5s 的自愈任务永远无法真正执行，只剩下控制台刷屏。
    // 已存在待执行任务时，直接复用当前调度，等待其落地执行即可。
    // 同一原因已经在队列中：直接复用当前任务。
    if (trackingConsistencyRepairTimer && trackingConsistencyRepairPendingReason === reason) {
      return;
    }

    // 不同原因也不抢占当前任务：
    // 先让首个已调度任务真正执行完，再由失败分支决定是否补排下一轮。
    // 这样可以避免高频事件持续重置 timer，导致任务永远无法落地。
    if (trackingConsistencyRepairTimer) {
      return;
    }

    trackingConsistencyRepairPendingReason = reason;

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
        trackingConsistencyRepairPendingReason = '';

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
      return isTracking.value;
    }

    if (result?.resumed === true && isTracking.value) {
      return true;
    }

    return false;
  }

  function hasBackgroundInterruptedRecoveryEvidence(windowMs = 3000): boolean {
    const evidenceWindowMs = Math.max(windowMs, LIVE_STABLE_RECOVERY_MS, 3000);
    if (isM3u8LiveStream()) {
      return hasRecentPlayableSignal(getRelaxedPlayableSignalWindow());
    }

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

    if (isPlaybackBusinessResumeBlocked()) {
      return false;
    }

    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
    if (!guard.shouldHideOverlay) {
      return false;
    }

    const hasRecoveryEvidence = isM3u8LiveStream()
      ? hasRecentPlayableSignal(getRelaxedPlayableSignalWindow())
      : guard.playState === PlayerStatus.PLAYING ||
        hasRecentStrongPlaybackSignal(5000) ||
        hasRecentProgressSignal(3000) ||
        hasRecentVideoProgress(3000);

    if (!hasRecoveryEvidence) {
      return false;
    }

    console.log('[useLiveRoomPage] 播放已恢复，关闭遗留错误弹窗', {
      trigger,
      playState: guard.playState,
      healthState: healthMonitor.state.value,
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
      console.log('[useLiveRoomPage] HealthMonitor 恢复跳过：页面恢复正在执行', { reason });
      // 等待页面恢复完成，由页面恢复统一触发奖励恢复
      return;
    }

    clearDelayedHealthyResumeTimer();
    clearDeferredResumePoller();
    clearTrackingConsistencyRepairTimer();
    tryReleaseRecoveredPlayerErrorInterruption(
      `health:${reason}`,
      getPlaybackDecision(PlaybackGuardScene.Session, 5000)
    );

    // HealthMonitor 已恢复 HEALTHY 时，PlayerError 中断源可能还在等待稳定窗口后释放。
    // 这里不能因为仅剩 PlayerError 就直接 return，否则会出现 watch tick 已恢复，
    // 但红包/积分倒计时没有机会进入延迟恢复或最终恢复。
    if (hasErrorOverlayShown.value || hasBlockingHealthMonitorRecoveryInterruption()) {
      logHealthMonitorDecisionDebug(
        'health-recovered-resume-skipped',
        '恢复为 HEALTHY，但当前仍不满足恢复业务计时条件',
        {
          reason,
          activeInterruptionSources: [...activeInterruptionSources]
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

          if (!isPlaybackStateConfirmed(playerStore.playState)) {
            logHealthMonitorDecisionDebug(
              'health-recovered-resume-cancelled',
              '延后恢复业务计时已取消：playState 尚未回到已确认播放态',
              {
                reason,
                playState: playerStore.playState,
                healthState: healthMonitor.state.value
              },
              { throttleMs: 0 }
            );
            return;
          }

          if (hasErrorOverlayShown.value || hasBlockingHealthMonitorRecoveryInterruption()) {
            logHealthMonitorDecisionDebug(
              'health-recovered-resume-recheck-skipped',
              '延后恢复业务计时时仍存在弹层或中断源，跳过恢复',
              {
                reason,
                activeInterruptionSources: [...activeInterruptionSources]
              },
              { throttleMs: 0 }
            );
            return;
          }

          void resumePlaybackRelatedActivities(
            ResumeScene.HealthRecoveredDelayed,
            getPlaybackDecision(PlaybackGuardScene.Session, 5000)
          );
        },
        remainingStableWindowMs,
        'UseLiveRoomPage-DelayedHealthyResume'
      );
      return;
    }

    void resumePlaybackRelatedActivities(
      ResumeScene.HealthRecovered,
      getPlaybackDecision(PlaybackGuardScene.Session, 5000)
    );
  }

  function scheduleDelayedPlaybackRelatedActivitiesResume(
    reason: string,
    playbackGuard: PlaybackGuardResult
  ): void {
    // 共用 delayedHealthyResumeTimer 做单飞保护：同一段稳定观察期内只需要一个延迟复检。
    // HealthMonitor 真正发生新的状态迁移时会先 clear，不会阻塞新一轮恢复。
    if (delayedHealthyResumeTimer) {
      return;
    }

    // 该兜底只解决直播链路已恢复但缺少后续事件驱动的情况。
    // mp4/点播依赖 timeupdate 连续进度信号，由 recoverTrackingFromVideoProgress/armDeferredResumePoller 接管，
    // 避免无进度信号时被这里周期性重试影响回放业务。
    if (!playbackStrategy.value.isLiveLike) {
      return;
    }

    // 还处于 loading/retrying/error 时不挂起兜底复检，等 HealthMonitor / retry 链路继续收敛。
    if (!isPlaybackStateConfirmed(playbackGuard.playState)) {
      return;
    }

    if (
      hasErrorOverlayShown.value ||
      hasBlockingHealthMonitorRecoveryInterruption() ||
      !isNetworkAvailable.value ||
      isRefreshingPlayer.value
    ) {
      return;
    }

    const elapsedSinceInterruption =
      lastPlaybackInterruptionAt > 0 ? Date.now() - lastPlaybackInterruptionAt : Infinity;
    const remainingStableWindowMs =
      playbackStrategy.value.isLiveLike && lastPlaybackInterruptionAt > 0
        ? Math.max(LIVE_STABLE_RECOVERY_MS - elapsedSinceInterruption, 0)
        : 0;
    const confirmationWaitMs =
      isPlaybackStateConfirmed(playbackGuard.playState) && !hasConfirmedPlaybackOnce.value ? 3200 : 0;
    const retryDelayMs = Math.max(remainingStableWindowMs, confirmationWaitMs, 800);

    // 延迟到稳定窗口或首播确认窗口之后再复检。
    // 这里不直接恢复业务，仍回到 resumePlaybackRelatedActivities 统一门禁。
    delayedHealthyResumeTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        delayedHealthyResumeTimer = null;

        if (
          hasErrorOverlayShown.value ||
          hasBlockingHealthMonitorRecoveryInterruption() ||
          !isNetworkAvailable.value ||
          isRefreshingPlayer.value
        ) {
          return;
        }

        const nextGuard = getPlaybackDecision(PlaybackGuardScene.Session, 5000);
        void resumePlaybackRelatedActivities(`${reason}:delayed-recheck`, nextGuard);
      },
      retryDelayMs,
      'UseLiveRoomPage-DelayedBusinessResume'
    );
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
    if (isM3u8LiveStream()) {
      return hasRecentPlayableSignal(getRelaxedPlayableSignalWindow({ baseWindowMs: windowMs }));
    }

    if (hasRecentStrongPlaybackSignal(windowMs) || hasRecentProgressSignal(windowMs)) {
      return true;
    }

    return false;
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
    const isBuffering = playerStore.playState === PlayerStatus.BUFFERING;
    const isError = playerStore.playState === PlayerStatus.ERROR;
    const isM3u8LiveStrategy = playbackStrategy.value.kind === 'mp-live-m3u8';

    if (isM3u8LiveStrategy) {
      // m3u8 真直播在 Android 小程序上，恢复成功后可能短暂落在 BUFFERING。
      // BUFFERING 在播放器状态定义中属于“正常播放后的短暂波动”，
      // 不能在这里排除，否则 HealthMonitor 已判定 healthy 后，
      // 业务恢复链路仍会因 session-not-ready 拒绝恢复观看统计和红包/积分倒计时。
      if (isError || !playerStore.initialized || (!isPlaying && !isLoading && !isBuffering)) {
        return false;
      }

      return hasRecentPlayableSignal(getRelaxedPlayableSignalWindow({ baseWindowMs: windowMs }));
    }

    // v2.1.8 修复：mp4 首播 paused 态（loadedmetadata 后 autoplay 未立即生效）
    // 此时有 loadedmetadata 信号但无 timeupdate，playState=PAUSED。
    // loadedmetadata 是 STANDARD_SIGNAL_DECISION（markPlayable=true），
    // 所以 lastPlayableSignalAt 已更新，但 hasRecentVideoProgress 依赖
    // lastVideoProgressAt（需 timeupdate），首播暂停态无 timeupdate 会返回 false。
    // 修复：首播暂停态用 hasRecentPlayableSignal 检查 loadedmetadata 是否在窗口内。
    //
    // 注意：首播 BUFFERING 态不在本层处理。
    // 原因：isPlaybackActuallyActive 被 PlaybackSession 轮询消费，
    //       若 BUFFERING 返回 true 会导致 session 过早确认（playState 仍为 buffering），
    //       使 hasConfirmedPlaybackOnce 过早置 true，反而使上层 BUFFERING 保护失效。
    //       HealthMonitor watchdog 的 BUFFERING 保护由上层 isPlaybackActiveByDecision 负责。
    const isPausedButInitialized =
      !isPlaying && !isLoading && !isError &&
      playerStore.playState === PlayerStatus.PAUSED &&
      playerStore.initialized &&
      !hasConfirmedPlaybackOnce.value;

    if (isPausedButInitialized && hasRecentPlayableSignal(windowMs)) {
      return true;
    }

    // mp4 / 点播链路下，timeupdate / progress 是可信强信号。
    // 这里只要最近存在真实进度推进，且播放器仍处于“有效播放链路”中，
    // 就应视为 active，避免 buffering / retrying 被误判为异常。
    return hasRecentVideoProgress(windowMs) && isPlaybackStateActive(playerStore.playState);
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
    const isError = playerStore.playState === PlayerStatus.ERROR;
    const isM3u8LiveStrategy = playbackStrategy.value.kind === 'mp-live-m3u8';

    if (isM3u8LiveStrategy) {
      const isLoading = playerStore.playState === PlayerStatus.LOADING;
      const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
      const isBuffering = playerStore.playState === PlayerStatus.BUFFERING;
      // 与 isPlaybackActuallyActive 保持一致：
      // m3u8 真直播恢复确认后，BUFFERING 可视为已进入有效播放链路。
      // 实际是否可信仍由最近 playable/play 信号窗口约束，避免空源误恢复。
      if (isError || !playerStore.initialized || (!isLoading && !isPlaying && !isBuffering)) {
        return false;
      }

      return hasRecentPlayableSignal(getRelaxedPlayableSignalWindow({ baseWindowMs: windowMs }));
    }

    // v2.1.8 修复：mp4 首播 paused 态（loadedmetadata 后 autoplay 未立即生效）
    // isPlaybackActuallyActive 会视为 active（用于 session resolve），
    // 但 isConfirmed 需要更严格：必须有 play/timeupdate 等强播放信号，
    // playState=PAUSED 不满足"已确认"条件，应走 active-fallback 路径。
    if (
      playerStore.playState === PlayerStatus.PAUSED &&
      !hasConfirmedPlaybackOnce.value
    ) {
      return false;
    }

    return isPlaybackActuallyActive(windowMs);
  }

  // PlaybackGuardScene 已从 types/resume.ts 导入，无需本地定义

  interface PlaybackEvidence {
    windowMs: number;
    isActive: boolean;
    isConfirmed: boolean;
    timeSinceLastActivity: number;
    playState: PlayerStatus;
    isLiveM3u8RelaxedStrategy: boolean;
    isRealDeviceRelaxedActive: boolean;
  }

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

  function createPlaybackEvidence(windowMs = 3000): PlaybackEvidence {
    const isActive = isPlaybackActuallyActive(windowMs);
    const isConfirmed = isPlaybackSessionConfirmed(windowMs);
    const timeSinceLastActivity = getTimeSinceLatestPlaybackActivity();
    const playState = playerStore.playState as PlayerStatus;
    const platform = PlatformAdapter.getPlatform();
    const isRealDevice = platform.isIOS || platform.isAndroid;
    const isLiveM3u8RelaxedStrategy = playbackStrategy.value.kind === 'mp-live-m3u8';
    const isRealDeviceRelaxedActive = isRealDevice && isLiveM3u8RelaxedStrategy && isActive && playerStore.initialized;

    return {
      windowMs,
      isActive,
      isConfirmed,
      timeSinceLastActivity,
      playState,
      isLiveM3u8RelaxedStrategy,
      isRealDeviceRelaxedActive
    };
  }

  function createPlaybackGuardBase(scene: PlaybackGuardScene, evidence: PlaybackEvidence): PlaybackGuardResult {
    return {
      scene,
      windowMs: evidence.windowMs,
      isActive: evidence.isActive,
      isConfirmed: evidence.isConfirmed,
      shouldResolveSession: false,
      shouldSkipRetry: false,
      shouldSuppressError: false,
      shouldBlockOverlayShow: false,
      shouldHideOverlay: false,
      timeSinceLastActivity: evidence.timeSinceLastActivity,
      playState: evidence.playState,
      reason: 'inactive'
    };
  }

  function applyPlaybackGuardScenePolicy(result: PlaybackGuardResult, evidence: PlaybackEvidence): PlaybackGuardResult {
    switch (result.scene) {
      case PlaybackGuardScene.Session:
        result.shouldResolveSession = evidence.isConfirmed || evidence.isActive;
        result.reason = result.shouldResolveSession
          ? evidence.isConfirmed
            ? 'session-confirmed'
            : 'active-fallback'
          : 'session-not-ready';
        return result;

      case PlaybackGuardScene.Retry:
      case PlaybackGuardScene.Refresh:
        result.shouldSkipRetry = evidence.isActive;
        result.reason = evidence.isActive ? 'playback-still-active' : 'retry-required';
        return result;

      case PlaybackGuardScene.OverlayShow:
        result.shouldBlockOverlayShow = evidence.isLiveM3u8RelaxedStrategy
          ? evidence.isConfirmed ||
            (evidence.isActive && evidence.playState === PlayerStatus.PLAYING) ||
            evidence.isRealDeviceRelaxedActive
          : evidence.isConfirmed || evidence.isActive;

        result.reason = result.shouldBlockOverlayShow
          ? evidence.isConfirmed
            ? 'session-confirmed'
            : evidence.isRealDeviceRelaxedActive
              ? 'real-device-relaxed-active'
              : 'playback-still-active'
          : evidence.isActive
            ? evidence.isLiveM3u8RelaxedStrategy
              ? 'loading-not-confirmed'
              : 'overlay-blocked-by-active-playback'
            : 'overlay-allowed';
        return result;

      case PlaybackGuardScene.OverlayHide:
        result.shouldHideOverlay = evidence.isConfirmed || evidence.isActive || evidence.isRealDeviceRelaxedActive;
        result.reason = result.shouldHideOverlay
          ? evidence.isConfirmed
            ? 'session-confirmed'
            : evidence.isRealDeviceRelaxedActive
              ? 'real-device-relaxed-active'
              : 'playback-still-active'
          : 'overlay-keep';
        return result;

      case PlaybackGuardScene.Waiting:
        if (!playbackStrategy.value.usesWaitingAsCoreRiskSignal) {
          result.shouldSuppressError = true;
          result.reason = 'waiting-non-core-signal';
          return result;
        }

        result.shouldSuppressError = evidence.isActive;
        result.reason = evidence.isActive ? 'transient-waiting-during-active-playback' : 'waiting-needs-observe';
        return result;

      case PlaybackGuardScene.Error:
        result.shouldSuppressError = evidence.isActive;
        result.shouldSkipRetry = evidence.isActive;
        result.reason = evidence.isActive ? 'transient-error-during-active-playback' : 'error-needs-handle';
        return result;
    }

    return result;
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
    const evidence = createPlaybackEvidence(windowMs);
    const result = createPlaybackGuardBase(scene, evidence);
    return applyPlaybackGuardScenePolicy(result, evidence);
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
   * v3.0.0 重构：统一依赖状态流转，不依赖信号时间窗口。
   *
   * m3u8 直播策略：直接依赖 playState + healthState
   * - 策略设计明确 progress/timeupdate 不可靠
   * - 仅依赖 play/pause/waiting/error 可靠事件驱动的状态流转
   *
   * mp4 回放策略：保持原有逻辑（依赖 timeupdate 信号）
   * - mp4 场景 timeupdate 是可靠信号
   */
  function isPlaybackActiveByDecision(windowMs = 3000, options?: { forHealthMonitor?: boolean }): boolean {
    const strategy = playbackStrategy.value.kind;
    const playState = playerStore.playState;
    const healthState = healthMonitor.state.value;

    // ✅ m3u8 直播策略：直接依赖状态流转，不依赖信号时间窗口
    if (strategy === 'mp-live-m3u8') {
      const signalActive = isPlaybackActuallyActive(windowMs);
      const stateActive = isPlaybackStateActive(playState);

      // ✅ v3.0.0 修复循环依赖：HealthMonitor 回调时使用宽松判定
      // 原因：onPlaybackSignal 对于 RECOVERING/DEGRADED/FATAL 状态需要判定活跃才能触发恢复，
      // 但原逻辑要求 healthState === HEALTHY 才返回 true，形成死锁。
      // 解决方案：forHealthMonitor 时使用宽松判定，允许 RECOVERING/DEGRADED 状态也被认为是"活跃"。
      if (options?.forHealthMonitor) {
        const elapsedSinceInterruption =
          lastPlaybackInterruptionAt > 0 ? Math.max(Date.now() - lastPlaybackInterruptionAt, 0) : Infinity;
        const isRecoveryWindow = lastPlaybackInterruptionAt > 0;
        const hasStableRecoveredPlayingState =
          isPlaybackStateConfirmed(playState) && elapsedSinceInterruption >= LIVE_STABLE_RECOVERY_MS;
        const hmActiveBase =
          stateActive && signalActive && !hasErrorOverlayShown.value && !hasBlockingHealthMonitorRecoveryInterruption();
        const hmActive = isRecoveryWindow ? hmActiveBase && hasStableRecoveredPlayingState : hmActiveBase;

        // ✅ v3.0.1 添加日志用于诊断（已整合到 logHealthMonitorDecisionDebug，移除独立 console.log 避免洪泛）

        return hmActive;
      }

      // 活跃判定：playableSignal 生效 + healthState=HEALTHY + 无错误弹层/中断
      const isActive =
        stateActive && signalActive && !hasErrorOverlayShown.value && activeInterruptionSources.size === 0;

      // ✅ 仅在非稳定播放状态输出诊断日志，避免 HEALTHY 状态下每 3 秒重复输出
      const isStablePlayback2 = hasConfirmedPlaybackOnce.value && isPlaybackStateConfirmed(playState) && isActive;
      if (!isStablePlayback2) {
        logHealthMonitorDecisionDebug('hm-active-state-based', 'm3u8策略：直接依赖状态判定', {
          windowMs,
          playState,
          healthState,
          signalActive,
          stateActive,
          hasErrorOverlay: hasErrorOverlayShown.value,
          interruptionCount: activeInterruptionSources.size,
          strategy: 'mp-live-m3u8',
          decision: isActive ? 'state-based-active' : 'state-based-inactive'
        });
      }

      return isActive;
    }

    // ✅ mp4 回放策略
    // mp4 场景 timeupdate 是可靠信号，可以依赖信号时间窗口
    //
    // v2.1.7 修复：mp4 首播阶段 paused 不应触发 DEGRADED
    // 场景：loadedmetadata 后 autoplay 未立即生效，playState 停在 paused，
    //       但播放器已建立有效会话，不应被 HealthMonitor 视为不活跃。
    // 判定：playState=PAUSED + initialized + hasConfirmedPlaybackOnce=false + 无错误/中断
    //       → 视为活跃，阻止 DEGRADED 级联。
    //
    // v2.1.10 修复：mp4 首播阶段 buffering 也不应触发 DEGRADED
    // 场景：回放初始化时播放器进入 buffering 等待首帧数据（尤其 seek 到恢复位置时），
    //       此时无 timeupdate 进度信号，watchdog 会误判为不活跃并触发 DEGRADED→RECOVERING。
    // 判定：playState=BUFFERING + initialized + hasConfirmedPlaybackOnce=false + 无错误/中断
    //       → 视为活跃，与 PAUSED 首播保护逻辑对称。
    if (strategy === 'mp-live-replay-mp4') {
      const isFirstPlayNotYetConfirmed =
        playerStore.initialized &&
        !hasConfirmedPlaybackOnce.value &&
        !hasErrorOverlayShown.value &&
        activeInterruptionSources.size === 0;

      const isPausedButInitialized =
        playState === PlayerStatus.PAUSED && isFirstPlayNotYetConfirmed;

      const isBufferingButInitialized =
        playState === PlayerStatus.BUFFERING && isFirstPlayNotYetConfirmed;

      if (isPausedButInitialized || isBufferingButInitialized) {
        const label = isPausedButInitialized ? '首播暂停态' : '首播缓冲态';
        if (options?.forHealthMonitor) {
          logHealthMonitorDecisionDebug(
            'hm-active-mp4-first-play-init',
            `mp4策略：${label}视为活跃（避免DEGRADED级联）`,
            {
              windowMs,
              playState,
              healthState: healthMonitor.state.value,
              initialized: playerStore.initialized,
              hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce.value,
              strategy
            }
          );
        }
        return true;
      }
    }

    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Error, windowMs);

    if (options?.forHealthMonitor && !playbackGuard.isActive) {
      logHealthMonitorDecisionDebug('hm-active-false', 'HealthMonitor mp4策略：活跃判定失败', {
        windowMs,
        decision: 'inactive',
        decisionReason: playbackGuard.reason,
        strategy: strategy
      });
    }

    return playbackGuard.isActive;
  }

  /**
   * 语义化包装：用于依赖”严格会话确认”概念的模块（如 HealthMonitor / 首播确认）。
   *
   * @description
   * v3.0.0 重构：统一依赖状态流转，不依赖信号时间窗口。
   *
   * m3u8 直播策略：直接依赖 playState + healthState + hasConfirmedPlaybackOnce
   * - 已完成首播确认 + playState=PLAYING + healthState=HEALTHY = 已确认
   *
   * mp4 回放策略：保持原有逻辑（依赖 playbackGuard.isConfirmed）
   */
  function isPlaybackConfirmedByDecision(windowMs = 3000, options?: { forHealthMonitor?: boolean }): boolean {
    const strategy = playbackStrategy.value.kind;
    const playState = playerStore.playState;
    const healthState = healthMonitor.state.value;

    // ✅ m3u8 直播策略：直接依赖状态流转，不依赖信号时间窗口
    if (strategy === 'mp-live-m3u8') {
      const signalConfirmed = isPlaybackSessionConfirmed(windowMs);
      const stateConfirmed = isPlaybackStateConfirmed(playState);

      // ✅ v2.2.0 修复循环依赖：HealthMonitor 回调时不检查 healthState
      // 原因：onSessionConfirmed 需要 isPlaybackConfirmed 返回 true 才能进入 HEALTHY，
      // 但原逻辑要求 healthState === HEALTHY 才返回 true，形成死锁。
      // 解决方案：forHealthMonitor 时使用宽松判定，只检查 playState 和中断状态。
      if (options?.forHealthMonitor) {
        const elapsedSinceInterruption =
          lastPlaybackInterruptionAt > 0 ? Math.max(Date.now() - lastPlaybackInterruptionAt, 0) : Infinity;
        const isRecoveryWindow = lastPlaybackInterruptionAt > 0;
        const hasStableRecoveredPlayingState = stateConfirmed && elapsedSinceInterruption >= LIVE_STABLE_RECOVERY_MS;
        const hmActiveBase =
          stateConfirmed &&
          signalConfirmed &&
          !hasErrorOverlayShown.value &&
          !hasBlockingHealthMonitorRecoveryInterruption();
        const hmActive = isRecoveryWindow ? hmActiveBase && hasStableRecoveredPlayingState : hmActiveBase;

        // ✅ 仅在非稳定播放状态输出诊断日志，避免 HEALTHY 状态下每 3 秒重复输出
        const isStablePlayback = hasConfirmedPlaybackOnce.value && stateConfirmed && !hasErrorOverlayShown.value;
        if (!isStablePlayback) {
          logHealthMonitorDecisionDebug(
            'hm-confirmed-state-based',
            'HealthMonitor m3u8策略：宽松判定（避免循环依赖）',
            {
              windowMs,
              playState,
              healthState,
              signalConfirmed,
              stateConfirmed,
              isRecoveryWindow,
              elapsedSinceInterruption,
              hasStableRecoveredPlayingState,
              hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce.value,
              hasErrorOverlay: hasErrorOverlayShown.value,
              interruptionCount: activeInterruptionSources.size,
              strategy: 'mp-live-m3u8',
              decision: hmActive ? 'hm-active-allowed' : 'hm-inactive-blocked'
            }
          );
        }

        return hmActive;
      }

      // 已确认判定：会话确认信号成立 + healthState=HEALTHY
      const isConfirmed =
        stateConfirmed && signalConfirmed && !hasErrorOverlayShown.value && activeInterruptionSources.size === 0;

      return isConfirmed;
    }

    // ✅ mp4 回放策略：保持原有逻辑（依赖 playbackGuard）
    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, windowMs);

    if (options?.forHealthMonitor && !playbackGuard.isConfirmed) {
      logHealthMonitorDecisionDebug('hm-confirmed-false', 'HealthMonitor mp4策略：确认判定失败', {
        windowMs,
        decision: 'unconfirmed',
        decisionReason: playbackGuard.reason,
        strategy: strategy
      });
    }

    return playbackGuard.isConfirmed;
  }

  /**
   * 统一输出播放状态诊断日志。
   *
   * @description
   * - 正常播放：
   *   - m3u8 真直播：playState=PLAYING + healthState=HEALTHY（不依赖信号窗口）
   *   - 其他策略：存在真实播放信号 + 未进入 fatal / 覆盖层错误态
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
    // m3u8 真直播策略下由唯一权威状态机 playState 判定是否已进入确认播放态
    const isM3u8Live = playbackStrategy.value.kind === 'mp-live-m3u8';
    const isM3u8LivePlaying = isM3u8Live && isPlaybackStateConfirmed(playbackGuard.playState);

    // mp4 回放诊断补偿：只在 hasStableMp4ProgressForBusinessRecovery 内部的
    // `kind === mp-live-replay-mp4` 分支生效，不改变 m3u8 的诊断口径。
    const isStableMp4Playback = hasStableMp4ProgressForBusinessRecovery(playbackGuard.playState);
    const isNormalPlaying =
      isStableMp4Playback ||
      isM3u8LivePlaying ||
      ((playbackGuard.isConfirmed || playbackGuard.isActive) &&
        !hasErrorOverlayShown.value &&
        healthState !== HealthState.FATAL);
    // 正常播放时完全静默，不输出诊断日志
    if (isNormalPlaying && !options?.force) return;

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
      isStableMp4Playback,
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

    const healthState = healthMonitor.state.value;

    // ✅ m3u8 策略：play 信号始终传递给 HealthMonitor（GOLD 信号）
    // 对齐 Demo：play 信号无条件恢复，不需要 syncHealthMonitor 策略判定
    if (isM3u8LiveStream() && signal === 'play') {
      lastActiveTime.value = Date.now();
      logPlaybackEventDebug(`signal-${signal}-gold`, undefined, { throttleMs: 0 });
      healthMonitor.onPlaybackSignal(signal);
      return;
    }

    // 非 play 信号 + syncHealthMonitor=false：跳过 HealthMonitor 同步
    if (!signalDecision.syncHealthMonitor) {
      const isStablePlayback =
        hasConfirmedPlaybackOnce.value &&
        isPlaybackStateConfirmed(playerStore.playState) &&
        !hasErrorOverlayShown.value;
      if (!isStablePlayback) {
        logPlaybackEventDebug(`signal-${signal}-weak-only`, {
          skippedHealthMonitorSync: true,
          reason: playbackStrategy.value.kind,
          healthState
        });
      }
      return;
    }

    // playState = ERROR 时的残留信号处理
    const playState = playerStore.playState;
    const isResidualSignalDuringError = playState === PlayerStatus.ERROR;

    if (isResidualSignalDuringError) {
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
    healthMonitor.onPlaybackSignal(signal);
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
      playerErrorMessage.value ||
        pendingPlayerErrorMessage.value ||
        playerStore.error?.message ||
        playerStore.error?.errMsg ||
        ''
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
    const playState = playerStore.playState;

    let mode = resolveBackgroundInterruptedRetryModeFromOverlay(overlayMode, hasVisibleOverlay);
    if (!mode && (playState === PlayerStatus.BUFFERING || playState === PlayerStatus.RETRYING)) {
      mode = 'recovering';
    } else if (!mode && healthState === HealthState.STREAM_PENDING) {
      mode = 'stream_pending';
    } else if (!mode && playState === PlayerStatus.ERROR) {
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
  async function pausePlaybackBusinessActivities(options: { watchSessionPause: WatchSessionPauseSemantic }): Promise<void> {
    // PlayerError 分支：仅暂停奖励活动，watch session 由播放异常链路独立管理
    if (options.watchSessionPause === 'none') {
      features.pauseRewardActivities();
      // ✅ 记录中断时刻，即使不暂停 watch session 也要留下“痕迹”，
      // 确保后续 resumePlaybackRelatedActivities 的去重门禁能正确通过。
      lastPlaybackInterruptionAt = Date.now();
      return;
    }

    if (options.watchSessionPause === WatchSessionPauseSemantic.PageHide) {
      // 页面暂停时统一清理所有恢复/重试状态，避免后台阶段仍继续尝试自动恢复。
      resetAllRecoveryState();
      // ✅ 先停观看 tick（await 确保 engine 进入 PAUSED → isTracking=false），
      // 再停奖励定时器，消除 tick 仍在运行期间 watcher 重启倒计时的竞态窗口。
      try {
        await pauseForPageHide();
      } finally {
        features.pauseRewardActivities();
      }
      return;
    }

    // PlaybackInterruption 分支：无 await，同步执行
    features.pauseRewardActivities();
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
  async function pausePageActivities(source: InterruptionSource): Promise<void> {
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
        playerBridge.pause().catch((e) => {
          console.warn('[useLiveRoomPage] mp4暂停播放器失败:', e);
        });
      } else {
        console.log('[useLiveRoomPage] m3u8策略：保持推流，不暂停播放器，中断源:', source);
      }
    }

    // player-error 只需要暂停奖励活动；
    // watch session 的暂停/恢复由播放异常链路统一管理，避免和页面 hide 语义重复叠加。
    await pausePlaybackBusinessActivities({
      watchSessionPause:
        source === InterruptionSource.PlayerError ? WatchSessionPauseSemantic.None : WatchSessionPauseSemantic.PageHide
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
    // 立即解冻奖励倒计时显示，不等待播放器确认（Issues 3,6）
    features.unfreezeCountdownDisplay();

    // 仍有活跃中断源 → 不恢复播放相关活动（观看计时、奖励倒计时）
    // PlayerError 不阻塞 page-show 恢复管线，后续由 resumePlaybackRelatedActivities 成功后清理
    const hasBlockingExternalSource = Array.from(activeInterruptionSources)
      .some(s => s !== InterruptionSource.PlayerError);
    if (hasBlockingExternalSource) {
      console.log('[useLiveRoomPage] 恢复请求被挂起，仍有活跃外部中断源:', [...activeInterruptionSources]);
      return;
    }

    // Promise 锁防重入（onShow、audioEnd、networkUp 可能同时触发）
    if (resumePageFlowPromise) {
      return resumePageFlowPromise;
    }

    // ✅ 初始化守卫：播放器未初始化时跳过恢复（首次 page-show 在 init 前）
    // 原因：init 前策略未确定，会错误走 m3u8 分支且创建无效的 deferred poller
    if (!playerStore.initialized) {
      console.log('[useLiveRoomPage] 跳过恢复：播放器尚未初始化');
      return;
    }

    console.log('[useLiveRoomPage] 执行恢复，恢复原因:', reason);
    resumePageFlowPromise = (async () => {
      try {
        let pageResumeStatus: CourseStatusEnum | undefined;

        // ✅ v2.1.6 策略感知：mp4 回放策略主动恢复播放器
        // 原因：暂停后恢复时从暂停位置继续，无需等待信号自恢复
        // m3u8 直播策略保持依赖 HealthMonitor / M3u8ActiveProbeRecovery 自动恢复
        const strategy = playbackStrategy.value.kind;
        const shouldResumePlayer = reason !== ResumeReason.ErrorCleared && strategy === 'mp-live-replay-mp4';

        if (shouldResumePlayer) {
          console.log('[useLiveRoomPage] mp4策略：主动恢复播放器，恢复原因:', reason);
          try {
            await playerBridge.play();
            // 主动恢复成功，更新播放活跃信号
            const now = Date.now();
            lastActiveTime.value = now;
            lastPlayableSignalAt.value = now;
            // 同步更新 strongSignal，使 resumeChecker.checkMp4Stable 在
            // PageShow 恢复时不会因 signal-expired 拒绝观看统计/奖励倒计时恢复。
            // mp4 play() 主动恢复等同于"已确认播放"，应视为强信号。
            lastStrongPlaybackSignalAt.value = now;
          } catch (e) {
            console.warn('[useLiveRoomPage] mp4恢复播放器失败:', e);
          }
        } else if (reason !== ResumeReason.ErrorCleared) {
          // ✅ v2.2.3 修复：m3u8 策略页面恢复统一先探测流源再决定恢复路径
          // 覆盖三种场景：
          // A. 自动重试中隐藏 → 探测成功则重试，失败则弹窗
          // B. 手动重试弹窗中隐藏 → 探测成功则重试，失败则恢复弹窗
          // C. 正常播放隐藏期间流断 → 探测验证后再同步 HealthMonitor，避免盲信残留 playState
          // 根因：原 isM3u8Playing 盲信残留 playState=PLAYING，不验证实际流源可达性，
          // 导致恢复后漏检（场景 C）或无恢复动作（场景 A/B）
          if (shouldUseActiveSourceProbe()) {
            const resumeSnapshot = backgroundInterruptedRetrySnapshot.value;
            console.log('[useLiveRoomPage] m3u8策略：恢复前探测流源', {
              reason,
              playState: playerStore.playState,
              healthState: healthMonitor.state.value,
              hasSnapshot: !!resumeSnapshot,
              snapshotMode: resumeSnapshot?.mode ?? null
            });

            const probeOk = await m3u8ActiveProbeRecovery.preflight('page-resume-recovery');

            if (probeOk) {
              // 探测成功：流源可达，尝试恢复播放
              try {
                await playerBridge.play();
              } catch (e) {
                console.warn('[useLiveRoomPage] m3u8策略：探测成功但 play() 失败:', e);
              }
              const now = Date.now();
              lastActiveTime.value = now;
              lastPlayableSignalAt.value = now;
              // 同步 HealthMonitor 到 HEALTHY，确保后续 stallCheck 能检测卡顿（场景 C 兜底）
              if (healthMonitor.state.value !== HealthState.HEALTHY) {
                healthMonitor.onSessionConfirmed();
              }
              // 清理快照（探测成功说明流源已恢复）
              if (resumeSnapshot) {
                clearBackgroundInterruptedRetrySnapshot('page-resume-probe-success');
              }
            } else {
              // 探测失败：流源不可达，统一降级到手动重试弹窗
              const snapshotMessage = resumeSnapshot?.message || '当前播放异常，请点击重试';
              console.log('[useLiveRoomPage] m3u8策略：探测失败，降级到手动重试弹窗', {
                snapshotMode: resumeSnapshot?.mode ?? null,
                playState: playerStore.playState
              });
              downgradeToManualRetryAfterResume(snapshotMessage);
              if (resumeSnapshot) {
                clearBackgroundInterruptedRetrySnapshot('page-resume-probe-fail');
              }
              return;
            }
          } else {
            // 非 mp-weixin 平台回退：保留原有盲信逻辑
            const isM3u8Playing =
              playbackStrategy.value.kind === 'mp-live-m3u8' &&
              playerStore.playState === PlayerStatus.PLAYING &&
              playerStore.initialized;
            if (isM3u8Playing) {
              const now = Date.now();
              lastActiveTime.value = now;
              lastPlayableSignalAt.value = now;
              if (healthMonitor.state.value !== HealthState.HEALTHY) {
                healthMonitor.onSessionConfirmed();
              }
            }
          }
        }

        if (reason !== ResumeReason.ErrorCleared) {
          const pageResult = await resumeForPageShow();
          pageResumeStatus = pageResult?.prefetchedStatus;
          // refreshCourseStatus 可能用原始详情地址覆盖 mediaSrc，
          // 线路已初始化时需回写为当前线路地址，确保后续重试/恢复使用正确线路
          streamLineSwitch.restoreCurrentLineUrl();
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

        // ✅ v2.2.2 修复：HealthMonitor 已恢复为 HEALTHY 时，不要求额外的后台恢复证据
        // 原因：isStablePlaybackAfterBackgroundInterruption() 额外要求 hasBackgroundInterruptedRecoveryEvidence()，
        // 但页面刚从后台恢复时 m3u8 直播流可能还在重连中，没有近期新的播放信号，导致该函数返回 false。
        // 而上游已对 m3u8 playing 状态主动同步了播放信号和 HealthMonitor（HEALTHY），
        // 此时说明播放链路确实已恢复正常，应信任该判定直接恢复倒计时。
        // 修复场景：隐藏页面/接听电话/网络异常恢复后，观看倒计时和红包/完播奖励倒计时不启动
        const shouldTrustHealthMonitorRecovery = healthMonitor.state.value === HealthState.HEALTHY;
        if (interruptedRetrySnapshot && !canResumeAfterInterruptedRetry && !shouldTrustHealthMonitorRecovery) {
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
          pageResumeStatus,
          skipStableCheck: reason === ResumeReason.PageShow,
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

    // 失败冷却期：3 秒内不重试，避免缓冲期间高频触发恢复检查与 warn 日志
    const now = Date.now();
    if (lastRecoverTrackingFailureAt > 0 && now - lastRecoverTrackingFailureAt < 3000) {
      return;
    }

    // 仅 mp4 稳定进度允许穿透遗留 PlayerError 中断源；
    // m3u8 真直播不会进入 hasStableMp4ProgressForBusinessRecovery，仍按原中断源门禁返回。
    if (
      !isNetworkAvailable.value ||
      hasErrorOverlayShown.value ||
      (activeInterruptionSources.size > 0 && !hasStableMp4ProgressForBusinessRecovery())
    ) {
      return;
    }

    isRecoveringTrackingFromVideoProgress = true;
    try {
      const result = await resumePlaybackRelatedActivities(
        ResumeScene.VideoProgress,
        getPlaybackDecision(PlaybackGuardScene.Session, 3000)
      );
      if (!result) {
        lastRecoverTrackingFailureAt = Date.now();
      }
    } catch (error) {
      lastRecoverTrackingFailureAt = Date.now();
      console.warn('[useLiveRoomPage] 基于 video 进度恢复观看计时失败:', error);
    } finally {
      isRecoveringTrackingFromVideoProgress = false;
    }
  }

  /**
   * mp4 回放弱恢复辅助器。
   *
   * @description
   * Android 小程序 `<video>` 在回放切换或异常恢复后，`play/canplay/progress`
   * 往往会早于稳定 `timeupdate` 到来。这里不直接放宽“业务已恢复”的判定，
   * 只负责更早挂起恢复检查或 deferred poller，等稳定信号出现后由统一门禁接管。
   */
  function assistMp4TrackingRecovery(trigger: 'play' | 'canplay' | 'progress'): void {
    if (playbackStrategy.value.kind !== 'mp-live-replay-mp4') {
      return;
    }

    if (isTracking.value || isTrueLivePlaybackFlow.value) {
      return;
    }

    if (hasErrorOverlayShown.value || hasBlockingBusinessInterruptionSource() || !isNetworkAvailable.value) {
      return;
    }

    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);
    if (isStableNormalPlayback(playbackGuard.windowMs, playbackGuard)) {
      console.log('[useLiveRoomPage] mp4 回放恢复辅助：命中稳定播放，尝试恢复业务计时', {
        trigger,
        playState: playbackGuard.playState,
        decisionReason: playbackGuard.reason,
        isConfirmed: playbackGuard.isConfirmed,
        isActive: playbackGuard.isActive
      });
      void resumePlaybackRelatedActivities(`mp4-${trigger}-assist`, playbackGuard);
      return;
    }

    console.log('[useLiveRoomPage] mp4 回放恢复辅助：尚未稳定，挂起延迟恢复轮询', {
      trigger,
      playState: playbackGuard.playState,
      decisionReason: playbackGuard.reason,
      isConfirmed: playbackGuard.isConfirmed,
      isActive: playbackGuard.isActive,
      videoProgressStreak: videoProgressStreak.value
    });
    armDeferredResumePoller(ResumeReason.NetworkUp);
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
    activePlaybackSessionScene = null;
    activePlaybackSessionSawGoldPlay = false;
    activePlaybackSessionResolve = null;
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
    clearPlaybackConfirmTimer();
    clearM3u8PlaybackConfirmedFallbackTimer();
  }

  function markPlaybackConfirmed(): void {
    initialPendingPollingGraceUntil.value = 0;
    pendingRecoveryAction.value = null;
    hasConfirmedPlaybackOnce.value = true;
    if (
      courseStatus.value === CourseStatusEnum.FECountDown ||
      courseStatus.value === CourseStatusEnum.courseNotStreaming
    ) {
      // 未开播倒计时结束后，任一首播确认入口都可能先于课程详情刷新到达。
      // 奖励/观看业务数据只允许 success 状态请求；这里仅收敛未开播态，不影响无权限、过期等异常状态。
      courseStatus.value = CourseStatusEnum.success;
    }
    clearBackgroundInterruptedRetrySnapshot('playback-confirmed');
    // ✅ v2.1.7：首播确认时清除残留的 deferred poller（init 前 page-show 创建的无效轮询）
    clearDeferredResumePoller();
    healthMonitor.onSessionConfirmed();
  }

  /**
   * 延迟首播确认：PLAYING 持续 ≥3s 后才调 markPlaybackConfirmed
   *
   * 防止 Android m3u8 初始化时播放器短暂进入 PLAYING 后立即报错，
   * HealthMonitor play GOLD 信号过早触发 onRecoveredToHealthy → hasConfirmedPlaybackOnce = true，
   * 导致观看计时和奖励倒计时在未真正播放时启动。
   */
  function startPlaybackConfirmation(source: string): void {
    if (hasConfirmedPlaybackOnce.value) return;
    if (playbackConfirmTimer) return; // 已在确认中

    console.log('[useLiveRoomPage] 启动首播确认延迟（3s），等待 PLAYING 稳定', { source });

    playbackConfirmTimer = setTimeout(() => {
      playbackConfirmTimer = null;
      if (hasConfirmedPlaybackOnce.value) return;

      // 确认时仍需满足：PLAYING 状态 + 无错误弹窗
      if (!isPlaybackStateConfirmed(playerStore.playState)) {
        console.warn('[useLiveRoomPage] 首播确认到期但 playState 不稳定，放弃确认', {
          playState: playerStore.playState
        });
        return;
      }

      if (hasErrorOverlayShown.value) {
        console.warn('[useLiveRoomPage] 首播确认到期但有错误弹窗，放弃确认');
        return;
      }

      console.log('[useLiveRoomPage] 首播确认延迟到期，PLAYING 持续稳定，标记确认', { source });
      markPlaybackConfirmed();
      // m3u8 重试恢复链路中，HealthMonitor 会先进入 healthy，再等待本延迟确认窗口。
      // 如果只标记 confirmed，不继续走统一恢复入口，观看统计和红包/积分倒计时仍可能停留在暂停态。
      // 因此确认成功后立即尝试恢复业务活动；若此时仍不满足门禁，内部会安排一致性修复兜底。
      void resumePlaybackRelatedActivities(
        `playback-confirmed-${source}`,
        getPlaybackDecision(PlaybackGuardScene.Session, 3000)
      );
    }, 3000);
  }

  function clearPlaybackConfirmTimer(): void {
    if (playbackConfirmTimer) {
      clearTimeout(playbackConfirmTimer);
      playbackConfirmTimer = null;
    }
  }

  function clearM3u8PlaybackConfirmedFallbackTimer(): void {
    if (m3u8PlaybackConfirmedFallbackTimer) {
      globalTimerRegistry.clearTimeout(m3u8PlaybackConfirmedFallbackTimer);
      m3u8PlaybackConfirmedFallbackTimer = null;
    }
  }

  function canArmM3u8PlaybackConfirmedFallback(): boolean {
    if (hasConfirmedPlaybackOnce.value) return false;
    if (!isRealDeviceMiniProgramM3u8Live()) return false;
    if (initStatus.value !== 'success') return false;
    if (courseStatus.value !== CourseStatusEnum.success) return false;
    if (isCourseEnded.value) return false;
    if (!effectivePlaybackUrl.value || !playerStore.initialized) return false;
    if (hasErrorOverlayShown.value || isRefreshingPlayer.value) return false;
    if (playerStore.playState !== PlayerStatus.PLAYING) return false;
    if (healthMonitor.state.value !== HealthState.IDLE && healthMonitor.state.value !== HealthState.HEALTHY) return false;

    return Array.from(activeInterruptionSources)
      .every((source) => source === InterruptionSource.PlayerError);
  }

  function armM3u8PlaybackConfirmedFallback(): void {
    if (m3u8PlaybackConfirmedFallbackTimer || !canArmM3u8PlaybackConfirmedFallback()) {
      return;
    }

    m3u8PlaybackConfirmedFallbackTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        m3u8PlaybackConfirmedFallbackTimer = null;
        if (!canArmM3u8PlaybackConfirmedFallback()) {
          return;
        }

        console.warn('[useLiveRoomPage] m3u8 PLAYING 稳定但首播未确认，执行观看统计兜底恢复', {
          playState: playerStore.playState,
          healthState: healthMonitor.state.value,
          initialized: playerStore.initialized,
          courseStatus: courseStatus.value,
        });

        markPlaybackConfirmed();
        void resumePlaybackRelatedActivities(
          'm3u8-playing-confirmed-fallback',
          getPlaybackDecision(PlaybackGuardScene.Session, 3000)
        );
      },
      3000,
      'm3u8-playback-confirmed-fallback'
    );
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

    // 恢复阻塞态下一票否决：此时即使存在弱播放信号，也不能视为“业务可恢复”。
    // mp4 回放例外由 isPlaybackBusinessResumeBlocked 内部处理：
    // 连续真实进度推进时，优先信任 video timeupdate，避免 health 状态残留卡住红包倒计时。
    // m3u8 不进入该例外，仍要求原有 HealthMonitor / play GOLD 恢复链路收敛。
    if (isPlaybackBusinessResumeBlocked(guard.playState)) {
      return false;
    }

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
    options?: { restoreWatchSession?: boolean; pageResumeStatus?: CourseStatusEnum; skipStableCheck?: boolean }
  ): Promise<boolean> {
    const guard = playbackGuard ?? getPlaybackDecision(PlaybackGuardScene.Session, 3000);
    const canSkipStableCheck =
      options?.skipStableCheck === true &&
      options.pageResumeStatus !== undefined &&
      reason.startsWith('page-');
    const isStable = canSkipStableCheck
      ? true
      : isStableNormalPlayback(guard.windowMs, guard);
    // 记录本次恢复判断快照，避免同一份稳定播放事实在短时间内重复触发恢复。
    const signature = `${reason}|${guard.playState}|${guard.reason}|${String(guard.isConfirmed)}|${String(guard.isActive)}`;

    if (!isStable) {
      // 降级为 debug：缓冲期间此分支为正常高频路径，warn 级别会导致日志刷屏
      console.debug('[useLiveRoomPage] 跳过恢复观看计时: 播放尚未达到稳定正常播放', {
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
      // 小程序直播恢复可能只补一次 HEALTHY/PLAYING 信号，
      // 若此时被稳定窗口拦下，后续没有新事件时红包/观看计时会一直暂停。
      // 这里仅挂起直播链路的一次延迟复检，复检时仍走同一稳定门禁。
      scheduleDelayedPlaybackRelatedActivitiesResume(reason, guard);
      return false;
    }

    // ✅ 去重：签名匹配时直接跳过
    if (signature === lastPlaybackInterruptionResumeReason && isTracking.value) {
      return true;
    }

    // ✅ 去重：isTracking 已为 true 时，说明观看计时和奖励活动已在运行，
    // 不同 reason 的重复恢复没有实际意义（如 init-confirmed 后又来 timeupdate-stable）
    if (isTracking.value && lastPlaybackInterruptionAt <= 0 && !features.isRewardPaused.value) {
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
    const healthState = healthMonitor.state.value;
    // ✅ 关键修复：HealthMonitor 已进入 recovering/fatal 等阻塞态时，
    // 即使播放器短暂回到 PLAYING/active，也必须继续保持业务计时暂停。
    const shouldForcePause = isPlaybackBusinessResumeBlocked(guard.playState, healthState);

    // mp4 回放连续进度推进时，不允许 health 残留状态继续暂停业务计时。
    // 该分支由 hasStableMp4ProgressForBusinessRecovery 限定策略类型；
    // m3u8 仍按 shouldForcePause 与 HealthMonitor 状态处理。
    if (hasStableMp4ProgressForBusinessRecovery(guard.playState)) {
      tryReleaseRecoveredPlayerErrorInterruption(`stable-mp4-progress:${reason}`, guard);
      scheduleTrackingConsistencyRepair(`stable-mp4-progress:${reason}`);
      return;
    }

    // playState=PLAYING 且未命中强制暂停时，不暂停业务计时。
    // healthState 可能短暂处于 DEGRADED，但播放实际正常。
    if (playerStore.playState === PlayerStatus.PLAYING && !shouldForcePause) {
      return;
    }

    if ((guard.isConfirmed || guard.isActive) && !shouldForcePause) {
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
      healthState,
      isConfirmed: guard.isConfirmed,
      isActive: guard.isActive,
      timeSinceLastActivity: guard.timeSinceLastActivity,
      decisionReason: guard.reason
    });
  }

  function hasBlockingHealthMonitorRecoveryInterruption(): boolean {
    return Array.from(activeInterruptionSources).some((source) => source !== InterruptionSource.PlayerError);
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
    // 但 FATAL 状态（重试耗尽）必须展示错误弹层，跳过 playbackGuard 保护。
    // 参考 Demo 设计：状态机扭转是唯一判据，FATAL 即代表必须展示，不需要额外活跃判断。
    const isHealthFatal = healthMonitor.state.value === HealthState.FATAL;
    if (!isHealthFatal) {
      const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayShow, 5000);
      if (playbackGuard.shouldBlockOverlayShow) {
        console.warn('[useLiveRoomPage] showErrorOverlay 跳过: 播放器仍处于活跃状态', {
          playState: playbackGuard.playState,
          lastActiveAge: playbackGuard.timeSinceLastActivity,
          reason: playbackGuard.reason
        });
        return;
      }
    } else {
      console.log('[useLiveRoomPage] FATAL 状态，绕过 playbackGuard 直接展示错误弹层');
    }

    const hadOverlayShown = hasErrorOverlayShown.value;
    const finalMessage = syncPlayerOverlayMessage('fatal', message);

    cancelActiveSourceProbeRecovery('show-error-overlay');
    playerStore.transitionTo(PlayerStatus.ERROR, 'show-error-overlay');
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
    enterRetrying('show-recovering-overlay', {
      runtimeEvent: 'retry-start',
      message: message || pendingPlayerErrorMessage.value,
      showOverlay: true
    });
  }

  // ✅ 会话级播放验证器（初始化/重试共用）
  // 成功条件：PLAYING 且存在近期播放活跃信号（避免 play() 伪成功）
  function startPlaybackSession(
    scene: 'init' | 'retry',
    options?: {
      skipExplicitPlay?: boolean;
      skipSourceProbe?: boolean;
      forceExplicitPlayAfterProbe?: boolean;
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
          throw new Error(
            `Source probe failed before ${scene} session: ${m3u8ActiveProbeRecovery.getLastFailureMessage() || 'probe-failed'}`
          );
        }
      }

      return new Promise<void>((resolve, reject) => {
        supersedeActivePlaybackSession('Playback session superseded by newer session');
        const sessionId = ++activePlaybackSessionId;
        const startCheckTime = Date.now();
        const sessionTimeout = scene === 'init' ? SESSION_TIMEOUT_MS : SESSION_TIMEOUT_RETRY_MS;
        const runtimeProfile = getPlaybackRuntimeProfile();
        const shouldRequireStrictConfirmationForInit =
          scene === 'init' && shouldRequireStrictInitPlaybackConfirmation(runtimeProfile);
        activePlaybackSessionScene = scene;
        activePlaybackSessionSawGoldPlay = false;
        activePlaybackSessionResolve = () => {
          if (sessionId !== activePlaybackSessionId) return;
          clearPlaybackSessionTimers();
          activePlaybackSessionScene = null;
          activePlaybackSessionSawGoldPlay = false;
          activePlaybackSessionResolve = null;
          activePlaybackSessionReject = null;
          resolve();
        };
        activePlaybackSessionReject = (reason: Error) => {
          if (sessionId !== activePlaybackSessionId) return;
          clearPlaybackSessionTimers();
          activePlaybackSessionScene = null;
          activePlaybackSessionSawGoldPlay = false;
          activePlaybackSessionResolve = null;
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
              activePlaybackSessionScene = null;
              activePlaybackSessionSawGoldPlay = false;
              activePlaybackSessionResolve = null;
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
            const goldPlayResolved =
              shouldUseActiveSourceProbe() && activePlaybackSessionScene === scene && activePlaybackSessionSawGoldPlay;
            const weakRetrySessionResolved = scene === 'retry' && shouldResolveRetrySessionByWeakEvidence();
            // mp4 回放 init 额外弱证据：
            // 仅用于“避免把已播起来的 Android 真机误打成 init timeout”，
            // 不代表已经拿到了后续观看时长所需的真实进度证据。
            const weakMp4InitSessionResolved =
              scene === 'init' && shouldResolveMp4InitSessionByWeakEvidence(sessionTimeout);
            const shouldResolveSession = shouldRequireStrictConfirmationForInit
              ? playbackGuard.isConfirmed
              : playbackGuard.shouldResolveSession || weakRetrySessionResolved || weakMp4InitSessionResolved;
            if (shouldResolveSession) {
              console.warn('[PlaybackSession] session_timeout_but_active', {
                sessionId,
                scene,
                playState: playbackGuard.playState,
                confirmed: playbackGuard.isConfirmed,
                goldPlayResolved,
                active: playbackGuard.isActive,
                weakRetrySessionResolved,
                weakMp4InitSessionResolved,
                reason: goldPlayResolved
                  ? 'm3u8-gold-play'
                  : weakMp4InitSessionResolved
                    ? 'mp4-playable-signal'
                  : shouldRequireStrictConfirmationForInit && !playbackGuard.isConfirmed
                    ? 'strict-confirmation-required'
                    : weakRetrySessionResolved
                      ? 'retry-weak-evidence'
                      : playbackGuard.reason,
                elapsedMs: Date.now() - startCheckTime
              });
              activePlaybackSessionScene = null;
              activePlaybackSessionSawGoldPlay = false;
              activePlaybackSessionResolve = null;
              resolve();
              return;
            }

            console.warn('[PlaybackSession] session_timeout', {
              sessionId,
              scene,
              elapsedMs: Date.now() - startCheckTime
            });
            activePlaybackSessionScene = null;
            activePlaybackSessionSawGoldPlay = false;
            activePlaybackSessionResolve = null;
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
              activePlaybackSessionScene = null;
              activePlaybackSessionSawGoldPlay = false;
              activePlaybackSessionResolve = null;
              reject(new Error('Playback session aborted: fatal overlay shown'));
              return;
            }

            const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 2000);
            const goldPlayResolved =
              shouldUseActiveSourceProbe() && activePlaybackSessionScene === scene && activePlaybackSessionSawGoldPlay;
            const weakRetrySessionResolved = scene === 'retry' && shouldResolveRetrySessionByWeakEvidence();
            // 与 timeout 分支保持一致：poller 也允许 mp4 init 以弱证据提前结束会话，
            // 但业务恢复仍交给后续 timeupdate-progress 分支。
            const weakMp4InitSessionResolved =
              scene === 'init' && shouldResolveMp4InitSessionByWeakEvidence(sessionTimeout);
            const shouldResolveSession = shouldRequireStrictConfirmationForInit
              ? playbackGuard.isConfirmed
              : playbackGuard.shouldResolveSession || weakRetrySessionResolved || weakMp4InitSessionResolved;
            if (shouldResolveSession) {
              clearPlaybackSessionTimers();
              activePlaybackSessionReject = null;
              activePlaybackSessionScene = null;
              activePlaybackSessionSawGoldPlay = false;
              activePlaybackSessionResolve = null;
              console.warn('[PlaybackSession] session_success', {
                sessionId,
                scene,
                confirmed: playbackGuard.isConfirmed,
                goldPlayResolved,
                active: playbackGuard.isActive,
                weakRetrySessionResolved,
                weakMp4InitSessionResolved,
                reason: goldPlayResolved
                  ? 'm3u8-gold-play'
                  : weakMp4InitSessionResolved
                    ? 'mp4-playable-signal'
                  : shouldRequireStrictConfirmationForInit && !playbackGuard.isConfirmed
                    ? 'strict-confirmation-required'
                    : weakRetrySessionResolved
                      ? 'retry-weak-evidence'
                      : playbackGuard.reason,
                elapsedMs: Date.now() - startCheckTime
              });
              resolve();
            }
          },
          200,
          'playback-session-poller'
        );

        if (scene === 'init' && options?.forceExplicitPlayAfterProbe) {
          void (async () => {
            const initialized = await waitForPlayerInitialized(10, 200);
            if (
              !initialized ||
              sessionId !== activePlaybackSessionId ||
              activePlaybackSessionScene !== scene ||
              scopeDisposed
            ) {
              return;
            }
            await new Promise((resolve) => setTimeout(resolve, 200));
            if (
              sessionId !== activePlaybackSessionId ||
              activePlaybackSessionScene !== scene ||
              scopeDisposed
            ) {
              return;
            }
            await triggerExplicitPlayForUnconfirmedM3u8('init-session');
          })();
        }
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
    // Bug 3 修复：策略切换去抖窗口内跳过初始化，防止 Android 上多次重复初始化
    if (Date.now() < strategySwitchDebounceUntil) return;
    // 首播 8 秒超时应从“初始化成功且播放地址就绪”开始算，
    // 不应再被底层播放器 initialized 门禁延后，否则会出现体感上远超 8 秒才进入轮询。
    if (!effectivePlaybackUrl.value) return;

    initSessionRunning.value = true;
    startPlaybackSession('init', {
      forceExplicitPlayAfterProbe: shouldForceExplicitPlayForUnconfirmedM3u8(),
    })
      .then(async () => {
        initSessionArmed.value = false;
        const playbackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);
        const shouldTreatInitAsConfirmed = shouldRequireStrictInitPlaybackConfirmation()
          ? playbackGuard.isConfirmed
          : playbackGuard.isConfirmed ||
            (shouldUseActiveSourceProbe() &&
              isPlaybackStateConfirmed(playerStore.playState) &&
              !hasErrorOverlayShown.value);

        // 只有严格确认成功，才认为”首播已真正建立”。
        // active-fallback 仅说明当前存在弱活跃迹象，不能剥夺后续首播失败进入 STREAM_PENDING 的资格。
        if (shouldTreatInitAsConfirmed) {
          console.warn('[useLiveRoomPage] init 首播确认成功：进入已确认播放态', {
            reason: playbackGuard.isConfirmed ? playbackGuard.reason : 'm3u8-gold-play-direct',
            playState: playbackGuard.playState,
            timeSinceLastActivity: playbackGuard.timeSinceLastActivity
          });
          markPlaybackConfirmed();
          const confirmedPlaybackGuard = getPlaybackDecision(PlaybackGuardScene.Session, 3000);

          // // ✅ 首播确认成功后，恢复观看计时与奖励倒计时
          // // 真机 m3u8 直播场景 timeupdate 可能不稳定，需在初始化成功后主动恢复
          await resumePlaybackRelatedActivities('init-confirmed', confirmedPlaybackGuard);
          return;
        }

        // v2.1.8 修复：mp4 首播 paused 态（autoplay 未生效）
        // loadedmetadata 已到达但 playState 仍为 PAUSED，说明 autoplay 未触发。
        // 显式调用 play() 启动播放。
        // iOS 不允许非静音 autoplay，需要先静音再 play，
        // 播放成功后 IOSMutedRecoveryManager 会自动取消静音。
        if (
          playbackStrategy.value.kind === 'mp-live-replay-mp4' &&
          playerStore.playState === PlayerStatus.PAUSED &&
          playerStore.initialized
        ) {
          console.warn('[useLiveRoomPage] mp4 首播 paused 态，显式触发 play()', {
            playState: playerStore.playState,
            initialized: playerStore.initialized
          });
          iosMutedRecovery.markTempMuted();
          playerBridge.setMute(true).then(() => {
            return playerBridge.play();
          }).catch((playErr) => {
            console.warn('[useLiveRoomPage] mp4 显式 play 失败:', playErr);
          });
        }

        // v2.1.10 修复：mp4 首播 buffering 态（回放 seek 后卡住不播放）
        // 场景：loadedmetadata 已触发（initialized=true），播放器有画面但停在 buffering，
        //       autoplay 未能让播放器真正进入 PLAYING 状态。
        // 原因：回放恢复位置 seek 后，播放器进入 BUFFERING 等待数据；
        //       某些情况下 autoplay 未实际触发 play()，导致一直停在 buffering。
        // 修复：与 PAUSED 态对称，显式调用 play() 启动播放。
        if (
          playbackStrategy.value.kind === 'mp-live-replay-mp4' &&
          playerStore.playState === PlayerStatus.BUFFERING &&
          playerStore.initialized
        ) {
          console.warn('[useLiveRoomPage] mp4 首播 buffering 态，显式触发 play()', {
            playState: playerStore.playState,
            initialized: playerStore.initialized
          });
          playerBridge.play().catch((playErr) => {
            console.warn('[useLiveRoomPage] mp4 buffering 态显式 play 失败:', playErr);
          });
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
        // 回放 active-fallback 只说明播放器存在弱活跃迹象，不能直接恢复观看统计/奖励倒计时。
        // MP4 回放业务恢复继续交给 timeupdate -> recoverTrackingFromVideoProgress()，
        // 确保拿到真实进度推进后再恢复。
      })
      .catch((err) => {
        initSessionArmed.value = false;
        if (hasErrorOverlayShown.value) return;
        console.warn('[useLiveRoomPage] init 播放会话失败:', err);
        const errorMessage = String(err instanceof Error ? err.message : err || '').toLowerCase();
        const isProbeFailure = errorMessage.includes('source probe failed');
        const isSessionTimeout = errorMessage.includes('playback session timeout');
        const strategyKind = playbackStrategy.value.kind;

        // m3u8: probe 失败或推流未开始 → 自动重试
        // mp4: session timeout（瞬态网络问题，重试通常能成功）→ 自动重试
        const shouldAutoRetryInitFailure =
          (strategyKind === 'mp-live-m3u8' &&
            (isProbeFailure ||
              playbackStrategy.value.shouldEnterPendingPollingOnInitFailure({
                errorMessage,
                isStreamStartPhase: isStreamStartPhase()
              }))) ||
          (strategyKind === 'mp-live-replay-mp4' && isSessionTimeout);

        if (shouldAutoRetryInitFailure) {
          console.warn(`[useLiveRoomPage] init 会话失败(${strategyKind})进入 RECOVERING 自动重试`);
          pendingPlayerErrorMessage.value = strategyKind === 'mp-live-replay-mp4'
            ? '加载中，请稍候'
            : '直播连接中，请稍候';
          // init 失败说明流不可达，清理残留信号防止后续 playbackGuard 误判
          resetPlaybackTracking();
          healthMonitor.onError('retry', false);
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

    // ✅ 后续段或非循环模式：本地缓存位置优先，其次从服务端进度恢复
    const playbackPositionStorage = createCacheStorage(CacheConfig.PlaybackPosition);
    const localEntry = playbackPositionStorage.get(String(liveCourseDetailReactive.id));
    const POSITION_EXPIRE_MS = 30 * 24 * 60 * 60 * 1000;
    const localPosition = (
      localEntry && typeof localEntry === 'object' && typeof localEntry.position === 'number' && localEntry.position > 0
      && (Date.now() - localEntry.savedAt <= POSITION_EXPIRE_MS)
    ) ? localEntry.position : 0;
    if (localPosition > 0) {
      if (duration > 0) {
        if (duration - localPosition <= 1) {
          return Math.max(duration - 1, 0);
        }
        return Math.min(localPosition, duration - 1);
      }
      return localPosition;
    }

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
      // Bug 3 修复：策略切换时设置去抖窗口，防止旧策略残留信号触发重复初始化
      if (newKind !== oldKind && oldKind !== undefined) {
        strategySwitchDebounceUntil = Date.now() + 1500
        armStrategySwitchRetry()
      }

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
        // ✅ 重置 HealthMonitor：m3u8 阶段 HealthMonitor 可能仍处于 FATAL/RECOVERING，
        // 切换策略后必须重置，否则 fatalOverlayVisible 残留导致 hasErrorOverlayShown 持续为 true，
        // 后续所有"正常播放"判定都会因 hasErrorOverlayShown=true 而失败。
        healthMonitor.onUrlChange();
        // ✅ 清理错误弹层状态：m3u8 阶段的 overlay 由 m3u8RuntimeOverlayVisible 驱动，
        // 策略切换后该 computed 自动归 false，但 legacy 路径的 healthMonitor.isErrorOverlayVisible
        // 依赖上述 onUrlChange 清理 fatalOverlayVisible；这里联动清理 overlay 消息和重试状态。
        hideErrorOverlay({ skipHealthReset: true, releaseInterruption: false });
        // ✅ 重置播放器重试/错误辅助状态
        playerRetry.resetAll();
        // ✅ 重置 playerStore 错误状态：m3u8 阶段的 playState 可能仍为 ERROR/RETRYING，
        // hideErrorOverlay → clearLegacyPlayerOverlay 因 ui.showPlayerErrorOverlay=false（m3u8 不走 legacy）
        // 而提前返回，不会重置 playState。必须手动清理，否则后续恢复链路判定异常。
        if (
          playerStore.playState === PlayerStatus.ERROR ||
          playerStore.playState === PlayerStatus.RETRYING
        ) {
          playerStore.setError(null);
          playerStore.updatePlayState(PlayerStatus.IDLE);
        }
        // ✅ 清理 overlay 文案缓存，避免旧错误文案污染新策略的 overlay
        clearOverlayMessageState();
        // ✅ 重置首播确认状态：旧策略的确认不应沿用到新策略，新播放器需重新走确认流程
        hasConfirmedPlaybackOnce.value = false;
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
    const sourceUrl = effectivePlaybackUrl.value || normalizePlaybackSrc(rawSourceUrl.value) || '';
    let streamFormat: PlaybackRuntimeProfile['streamFormat'] =
      playbackStrategy.value.streamFormat === 'unknown' ? 'unknown' : playbackStrategy.value.streamFormat;

    if (streamFormat === 'unknown' && /\.m3u8(?=([?#]|$))/i.test(sourceUrl)) {
      streamFormat = 'm3u8';
    } else if (/\.flv(?=([?#]|$))/i.test(sourceUrl)) {
      streamFormat = 'flv';
    } else if (streamFormat === 'unknown' && /\.mp4(?=([?#]|$))/i.test(sourceUrl)) {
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

  function shouldForceExplicitPlayForUnconfirmedM3u8(
    runtimeProfile: PlaybackRuntimeProfile = getPlaybackRuntimeProfile()
  ): boolean {
    return (
      runtimeProfile.platform === 'mp-weixin' &&
      runtimeProfile.playerKind === 'video' &&
      runtimeProfile.streamFormat === 'm3u8' &&
      runtimeProfile.isLive &&
      !hasConfirmedPlaybackOnce.value
    );
  }

  async function triggerExplicitPlayForUnconfirmedM3u8(reason: string): Promise<void> {
    if (!shouldForceExplicitPlayForUnconfirmedM3u8()) return;
    if (scopeDisposed || hasErrorOverlayShown.value) return;

    try {
      console.warn('[useLiveRoomPage] m3u8 首播未确认，显式触发 play()', {
        reason,
        playState: playerStore.playState,
        initialized: playerStore.initialized,
        hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce.value
      });
      await playerBridge.play();
    } catch (error) {
      const errMsg = String(error);
      if (!errMsg.includes('AbortError') && !errMsg.includes('interrupted')) {
        console.warn('[useLiveRoomPage] m3u8 首播显式 play 失败:', error);
      }
    }
  }

  function shouldRequireStrictInitPlaybackConfirmation(
    runtimeProfile: PlaybackRuntimeProfile = getPlaybackRuntimeProfile()
  ): boolean {
    return (
      runtimeProfile.platform === 'mp-weixin' &&
      runtimeProfile.playerKind === 'video' &&
      runtimeProfile.streamFormat === 'm3u8' &&
      runtimeProfile.isLive
    );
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
    // ✅ 移除 Retry 场景的 playbackGuard 检查
    // 参考 Demo 设计：状态机（HealthMonitor RECOVERING）是重试的唯一决策源，
    // playbackGuard 无权否决状态机已决策的重试动作。
    // playState="loading" + 残留信号 → playbackGuard 认为活跃 → 阻止重试，
    // 但实际流已经不可达，重试应该继续执行。
    updateM3u8LiveRuntimeState('retry-start', 'execute-auto-retry');

    cancelActiveSourceProbeRecovery('auto-retry-start');
    // ✅ 手动刷新触发的自动重试跳过 probe，避免弱网用户被 probe 拦截无法恢复
    const shouldSkipProbe = skipNextAutoRetryProbe;
    skipNextAutoRetryProbe = false;
    if (shouldUseActiveSourceProbe() && !shouldSkipProbe) {
      const probeOk = await runActiveSourceProbe('auto-retry');
      if (!probeOk) {
        // probe 失败说明流不可达，不再"降级放行"继续 reload 浪费重试次数。
        // 参考 Demo 设计：probe 失败 → 直接判定失败，由状态机统一处理。
        const probeFailureMessage = m3u8ActiveProbeRecovery.getLastFailureMessage() || 'probe-failed';
        throw new Error(`Source probe failed before auto retry: ${probeFailureMessage}`);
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
    // 因此自动重试链路优先依赖 autoplay；但首播从未确认的 m3u8 需要显式 play
    // 打破“autoplay 未生效 -> 重建后继续依赖 autoplay”的失败循环。
    const shouldForceExplicitPlay = shouldForceExplicitPlayForUnconfirmedM3u8(runtimeProfile);
    if (relyOnAutoplayAfterReload && initialized && !shouldForceExplicitPlay) {
      console.log('[useLiveRoomPage] 自动重建后依赖 autoplay 恢复播放，跳过显式 play()', {
        playerKind: runtimeProfile.playerKind,
        streamFormat: runtimeProfile.streamFormat
      });
      return;
    }

    if (shouldForceExplicitPlay) {
      await triggerExplicitPlayForUnconfirmedM3u8('auto-reload-retry');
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

  watch(
    [
      () => playerStore.playState,
      () => playerStore.initialized,
      () => initStatus.value,
      () => courseStatus.value,
      () => effectivePlaybackUrl.value,
      () => hasErrorOverlayShown.value,
      () => isRefreshingPlayer.value,
      () => healthMonitor.state.value,
      () => hasConfirmedPlaybackOnce.value,
    ],
    () => {
      if (canArmM3u8PlaybackConfirmedFallback()) {
        armM3u8PlaybackConfirmedFallback();
      } else {
        clearM3u8PlaybackConfirmedFallbackTimer();
      }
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

    // HealthMonitor 重试期间忽略 ended 事件。
    // 重试期间播放器会经历 stop → reload → play，期间可能触发 ended，
    // 且 hasErrorOverlayShown 可能为 true（重试过程中 FATAL 弹层残留标志），
    // 会导致下方 isM3u8LiveStream() && !hasErrorOverlayShown 守卫失效，
    // 直接走到 ui.handleEnded() 写入 ENDED 终态，打断重试链路。
    if (playerStore.playState === PlayerStatus.RETRYING) {
      logPlaybackEventDebug('ended-ignore-retrying', {
        healthState: healthMonitor.state.value,
        hasErrorOverlayShown: hasErrorOverlayShown.value
      });
      return;
    }

    // 回放模式下忽略 ended 事件。
    // iOS 上 IM 回放切换后旧播放器组件销毁时会持续触发 "ended" 事件，
    // 而回放模式下视频本身支持循环播放，不应将 playState 设为 ENDED 终态。
    // isStreamCycleMode = true 表示已切换到回放（applyPlaybackState 设置），
    // 此时 ended 来自旧播放器或新回放视频的自然结束（应由轮播机制处理）。
    if (!isM3u8LiveStream() && liveRoomConfigReactive.isStreamCycleMode) {
      logPlaybackEventDebug('ended-ignore-playback-mode', {
        healthState: healthMonitor.state.value,
        isStreamCycleMode: liveRoomConfigReactive.isStreamCycleMode,
        playState: playerStore.playState,
      });
      return;
    }

    // 直播流自然结束时，优先尝试无感切到回放，其次才进入页面结束态。
    if (switchToLivePlayback()) {
      return;
    }

    if (isPlaybackSwitchingToLivePlayback()) {
      logPlaybackEventDebug('ended-ignore-playback-switching', {
        healthState: healthMonitor.state.value,
        hasErrorOverlayShown: hasErrorOverlayShown.value
      });
      return;
    }

    // m3u8 直播流断开：走 HealthMonitor 自动重试，而非直接进入 ENDED 终态。
    // 断流 ended 与课程真正结束（有回放 URL 可切换）不同，
    // 此处 switchToLivePlayback() 已失败，说明是异常断流，应尝试重连。
    if (isM3u8LiveStream() && !hasErrorOverlayShown.value) {
      updateM3u8LiveRuntimeState('retry-start', 'live-stream-ended-retry');
      healthMonitor.onError('retry', false);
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

    if ((code === 2004 || code === 2006) && isPlaybackSwitchingToLivePlayback()) {
      logPlaybackEventDebug('statechange-ignore-playback-switching', {
        code,
        healthState: healthMonitor.state.value,
        hasErrorOverlayShown: hasErrorOverlayShown.value
      });
      return;
    }

    // 回放模式下忽略 2004（直播结束）状态码。
    // 与 handleEnded 同理：iOS 上旧播放器组件销毁时会触发 2004，
    // 回放模式下不应将 playState 设为 ENDED。
    if (code === 2004 && !isM3u8LiveStream() && liveRoomConfigReactive.isStreamCycleMode) {
      logPlaybackEventDebug('statechange:2004-ignore-playback-mode', {
        healthState: healthMonitor.state.value,
        isStreamCycleMode: liveRoomConfigReactive.isStreamCycleMode,
        playState: playerStore.playState,
      });
      return;
    }

    // 对齐 Demo：m3u8 直播里的 2006 更接近”短暂中断/等待恢复”，
    // 不应直接把唯一权威状态机写成 PAUSED。
    if (code === 2006 && isM3u8LiveStream() && !hasErrorOverlayShown.value) {
      if (hasManagedPlaybackPauseInterruption()) {
        logPlaybackEventDebug('statechange:2006-skip-managed-interruption', {
          activeInterruptionSources: [...activeInterruptionSources]
        });
        return;
      }

      if (playerStore.playState === PlayerStatus.PLAYING || playerStore.playState === PlayerStatus.BUFFERING) {
        ui.handleWaiting();
        scheduleUnexpectedPauseRecoveryProbe();
      }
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
    const isM3u8Live = isM3u8LiveStream();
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

    if (!isM3u8Live) {
      onPlaybackSignal('timeupdate');
    }
    healthMonitor.onTimeUpdateWithCurrentTime(currentTime);
    ui.handleTimeUpdate(event);

    if (hasVideoProgress) {
      // 真实进度已经出现，优先尝试关闭“自动重试期间遗留”的错误弹层。
      // 否则后续首播确认 / watch 恢复会被 hasErrorOverlayShown 门禁继续拦住，
      // 形成“明明已经播了，但观看时长起不来”的假阻塞。
      if (!isM3u8Live && hasErrorOverlayShown.value) {
        const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
        tryHideRecoveredErrorOverlay('timeupdate-progress', playbackGuard);
      }

      // mp4 回放补确认：
      // 当 init 会话已通过“弱证据”结束，但首个/前几个 timeupdate 来得较晚时，
      // hasConfirmedPlaybackOnce 仍可能是 false。
      // 这里要求出现连续真实进度（streak>=2）后再补做 confirmed，
      // 让 watch gate、观看时长与奖励恢复都能重新通过统一门禁。
      if (
        !isM3u8Live &&
        !hasConfirmedPlaybackOnce.value &&
        !hasErrorOverlayShown.value &&
        playerStore.playState === PlayerStatus.PLAYING &&
        videoProgressStreak.value >= 2
      ) {
        console.warn('[useLiveRoomPage] mp4 回放已出现连续真实进度，补做首播确认', {
          currentTime,
          videoProgressStreak: videoProgressStreak.value
        });
        markPlaybackConfirmed();
        // ✅ 补做首播确认后，显式触发一次奖励恢复。
        // 场景：首播异常期间奖励被暂停，此时 isTracking 虽已为 true，但奖励仍处于暂停态。
        void features.resumeRewardActivities({ reason: 'playback-confirmed' });
      }

      void recoverTrackingFromVideoProgress();
    }

    if (!isM3u8Live) {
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
    features.handlePlaybackWarmup();
  }

  function handlePlay() {
    clearUnexpectedPauseRecoveryProbe('play');
    markActiveSourceProbeRecovered('play');
    updateM3u8LiveRuntimeState('play', 'video-play-event');

    // m3u8 RECOVERING 期间 play 事件来自重试 video.play()，非真实恢复。
    // HealthMonitor 已延迟 HEALTHY 转换（设 receivedPlaySignalInRecovery=true），
    // playState 也应保持 retrying，避免短暂 “playing” 导致业务逻辑误触发
    // 以及 “live-stream-ended-retry” 无意义回退。
    const currentHealthState = healthMonitor.state.value;
    if (isM3u8LiveStream() && currentHealthState === HealthState.RECOVERING) {
      onPlaybackSignal('play');
      return;
    }

    // 先同步页面层 playState，再通知 HealthMonitor / 会话成功链路。
    // 原因：
    // - HealthMonitor.onPlaybackSignal('play') 可能同步触发 recovering -> healthy；
    // - 其回调里会立即尝试恢复观看计时、积分、红包倒计时；
    // - 若此时 playerStore 仍停留在 buffering，恢复门禁会被误拦截，
    //   只能落到后续 consistency repair，体感上表现为”播放正常后奖励/观看计时没启动”。
    ui.handlePlay();

    if (shouldUseActiveSourceProbe() && activePlaybackSessionScene) {
      activePlaybackSessionSawGoldPlay = true;
      const shouldResolveSessionOnGoldPlay =
        activePlaybackSessionScene !== 'init' || !shouldRequireStrictInitPlaybackConfirmation();
      if (activePlaybackSessionResolve && shouldResolveSessionOnGoldPlay) {
        console.warn('[PlaybackSession] session_success', {
          sessionId: activePlaybackSessionId,
          scene: activePlaybackSessionScene,
          confirmed: false,
          goldPlayResolved: true,
          active: true,
          weakRetrySessionResolved: false,
          reason: 'm3u8-gold-play-direct'
        });
        const resolveSession = activePlaybackSessionResolve;
        resolveSession();
      }
    }

    onPlaybackSignal('play');

    // m3u8 play GOLD 信号关闭错误弹窗，但仅在 HealthMonitor 非 RECOVERING/FATAL 时生效。
    // 重试期间的 play 事件已被 HealthMonitor defer，此时关闭弹窗会导致闪烁。
    const healthState = healthMonitor.state.value;
    if (isM3u8LiveStream() && hasErrorOverlayShown.value
      && healthState !== HealthState.RECOVERING && healthState !== HealthState.FATAL) {
      console.log('[useLiveRoomPage] m3u8 play GOLD 信号，直接关闭错误弹窗');
      hideErrorOverlay({ skipHealthReset: true, skipPlayStateReset: true });
      return;
    }

    const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
    tryHideRecoveredErrorOverlay('play', playbackGuard);
    assistMp4TrackingRecovery('play');
  }

  function handlePause() {
    const previousPlayState = playerStore.playState;
    // 先记录 runtime state，再判断是否跳过恢复编排。
    // 这样即使事件最终被页面级中断门禁拦下，也能保留真实的播放器事件轨迹，方便排查时序问题。
    updateM3u8LiveRuntimeState('pause', 'video-pause-event');

    // HealthMonitor 重试期间忽略 pause 事件，避免干扰重试链路的状态一致性。
    // 重试期间播放器会经历 stop → reload → play，期间可能触发 pause，
    // 若写入 PAUSED 会打断 RECOVERING 的恢复确认流程。
    if (previousPlayState === PlayerStatus.RETRYING) {
      logPlaybackEventDebug('pause-ignore-retrying', {
        healthState: healthMonitor.state.value
      });
      return;
    }

    if (hasManagedPlaybackPauseInterruption()) {
      logPlaybackEventDebug('pause-skip-managed-interruption', {
        activeInterruptionSources: [...activeInterruptionSources]
      });
      return;
    }

    // 对齐 Demo：m3u8 直播里的 pause 视为“等待恢复”信号，
    // 仅当当前确实处于播放链路中时才降为 BUFFERING，避免旧实例补发 pause 导致闪屏。
    if (isM3u8LiveStream() && !hasErrorOverlayShown.value) {
      if (previousPlayState !== PlayerStatus.PLAYING && previousPlayState !== PlayerStatus.BUFFERING) {
        logPlaybackEventDebug('pause-ignore-nonplaying-m3u8', {
          previousPlayState,
          healthState: healthMonitor.state.value
        });
        return;
      }

      ui.handleWaiting();
      scheduleUnexpectedPauseRecoveryProbe();
      return;
    }

    ui.handlePause();
    // ✅ v3.0.0 取消主动探测升级到 polling_retry，统一用原有的恢复机制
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
    assistMp4TrackingRecovery('canplay');
    // ✅ 进度恢复逻辑已在 resolvePlayerResumeSeconds 中统一处理
  }

  function handleProgress(event?: any) {
    clearUnexpectedPauseRecoveryProbe('progress');

    // ✅ v3.0.0 重构：m3u8 策略完全简化为仅日志
    // 策略设计明确 progress 不可靠，不应参与状态判断
    // 不更新 playableSignal、lastActiveTime，不传递给 HealthMonitor
    // if (playbackStrategy.value.kind === 'mp-live-m3u8') {
    //   logPlaybackEventDebug('progress', {
    //     strategy: 'mp-live-m3u8',
    //     note: 'ignored - unreliable signal'
    //   }, { throttleMs: 5000 });
    //   return;
    // }

    // ✅ mp4 回放策略：保持原有逻辑
    // mp4 场景 progress 可以作为活跃信号的补充
    const now = Date.now();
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
    // ✅ m3u8 稳定播放时跳过 progress 日志（策略已明确 progress 不可靠，稳定后无诊断价值）
    const isProgressStablePlayback =
      hasConfirmedPlaybackOnce.value && isPlaybackStateConfirmed(playerStore.playState) && !hasErrorOverlayShown.value;
    if (!isProgressStablePlayback) {
      logPlaybackEventDebug(
        'progress',
        {
          timeSinceStrongSignal: getSignalAge(lastStrongPlaybackSignalAt.value),
          hasBufferedData,
          strategy: playbackStrategy.value.kind
        },
        { throttleMs: 5000 }
      );
    }

    if (playbackStrategy.value.shouldTreatProgressAsActiveSignal(progressContext)) {
      if (hasBufferedData) {
        markActiveSourceProbeRecovered('progress-buffered');
        lastActiveTime.value = now;

        if (hasErrorOverlayShown.value) {
          const playbackGuard = getPlaybackDecision(PlaybackGuardScene.OverlayHide, 3000);
          tryHideRecoveredErrorOverlay('progress', playbackGuard);
        }

        const hmState = healthMonitor.state.value;
        if (
          playbackStrategy.value.shouldSyncHealthMonitorFromProgress(progressContext) &&
          (hmState === HealthState.HEALTHY || hmState === HealthState.STREAM_PENDING)
        ) {
          const lastStrongTime = lastStrongPlaybackSignalAt.value || 0;
          const timeSinceStrongSignal = now - lastStrongTime;
          const shouldPass =
            hmState === HealthState.STREAM_PENDING || lastStrongTime === 0 || timeSinceStrongSignal >= 2000;

          if (shouldPass) {
            healthMonitor.onPlaybackSignal('timeupdate');
          }
        }

        assistMp4TrackingRecovery('progress');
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
    // 快照迁移前状态，避免 ui.handleWaiting() 将状态改为 BUFFERING 后，
    // 后续 playState !== PLAYING 判断恒为 true，导致 healthMonitor.onWaiting() 永远不执行。
    const previousPlayState = playerStore.playState;
    ui.handleWaiting();
    // 与 pause 保持一致：先写 runtime state / debug，再决定是否跳过恢复编排。
    // waiting 在后台切换、断网恢复等阶段常常是”补发事件”，保留轨迹比直接 return 更利于定位问题。
    updateM3u8LiveRuntimeState('waiting', 'video-waiting-event');
    logPlaybackEventDebug('waiting', undefined, { throttleMs: 0 });
    try {
      playerStallReportCount += 1;
      const runtimeProfile = getPlaybackRuntimeProfile();
      reportPlayerStall({
        stallCount: playerStallReportCount,
        courseTplId: String(liveCourseDetailReactive.courseTplId || liveInfo.value?.courseTplId || ''),
        playerKind: runtimeProfile.playerKind,
        streamFormat: runtimeProfile.streamFormat,
        playState: previousPlayState,
        healthState: String(healthMonitor.state.value),
        strategy: playbackStrategy.value.kind,
        confirmed: hasConfirmedPlaybackOnce.value,
        interruptionSources: [...activeInterruptionSources],
        timestamp: new Date().toISOString(),
      });
    }
    catch (_e) {
      // 上报失败不影响播放恢复流程
    }

    // 页面隐藏/音频中断期间的 waiting 不处理
    if (hasManagedPlaybackPauseInterruption()) {
      logPlaybackEventDebug('waiting-skip-managed-interruption', {
        activeInterruptionSources: [...activeInterruptionSources]
      });
      return;
    }

    // 已进入致命错误态时不处理
    if (hasErrorOverlayShown.value) return;

    // 对齐 Demo：仅 playState=PLAYING && healthState=HEALTHY 时响应 waiting
    // Demo 的 enterBuffering 只在 playStatus==='playing' 时触发
    if (previousPlayState !== PlayerStatus.PLAYING) {
      return;
    }

    // 冷却期：刚从 RECOVERING 恢复到 HEALTHY 后 5s 内跳过 stallCheck。
    // 恢复后播放器短暂缓冲是正常现象，不应触发重载。
    if (lastHealthyRecoveryAt > 0 && Date.now() - lastHealthyRecoveryAt < 5000) {
      logPlaybackEventDebug('waiting-skip-recent-recovery', {
        elapsedSinceRecoveryMs: Date.now() - lastHealthyRecoveryAt
      });
      return;
    }

    // 首播尚未确认时，瞬时 waiting 仍属于初始化判定窗口。
    // 此阶段应由 init playback session 统一决定“确认成功 / pending / 初始化失败”，
    // 避免 HealthMonitor 过早触发自动重试，导致先播放一下再闪烁重建。
    if (shouldUseActiveSourceProbe() && !hasConfirmedPlaybackOnce.value) {
      logPlaybackEventDebug('waiting-skip-unconfirmed-init', {
        initSessionRunning: initSessionRunning.value,
        initSessionArmed: initSessionArmed.value,
        isStreamStartPhase: isStreamStartPhase()
      });
      return;
    }

    // waiting 委托 HealthMonitor（m3u8: HEALTHY → RECOVERING；mp4: HEALTHY → DEGRADED）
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
    const recoverablePlayState =
      options?.preErrorPlayState && options.preErrorPlayState !== PlayerStatus.ERROR
        ? options.preErrorPlayState
        : options?.preErrorIsActive
          ? PlayerStatus.PLAYING
          : null;

    syncPendingRecoveryAction(result.retryMode as PlaybackRetryMode);

    switch (result.strategy) {
      case 'ignore':
        // IGNORE 错误：直接清理，不触发任何状态转换（对齐 Demo）
        clearRecoverablePlayerError('ignore', {
          restorePlayState: recoverablePlayState
        });
        return;

      case 'retry':
        clearRecoverablePlayerError('retry-enter-recovering');
        healthMonitor.onError('retry', false);
        return;

      case 'fatal':
        console.warn('[useLiveRoomPage] 致命错误（FATAL），显示错误弹层:', result.userMessage);
        pendingPlayerErrorMessage.value = '直播连接失败，请点击重试';
        healthMonitor.onError('fatal', false);
        return;

      default:
        clearRecoverablePlayerError('unknown-strategy', {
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

    const runtimeProfile = getPlaybackRuntimeProfile();

    // 5. 先分类，再决定是否需要把错误写入播放器状态机。
    // Demo 风格里 IGNORE 错误不会污染主状态机；这里对齐该语义：
    // - IGNORE：不写 playState=error，避免瞬态 HLS 波动把业务链路误判为异常
    // - RETRY/FATAL：仍写入错误对象，供后续恢复/弹层链路消费
    const result = errorHandler.handleError(error);
    const shouldPersistPlayerError = result.strategy !== errorHandler.ErrorHandlingStrategy.IGNORE;

    if (shouldPersistPlayerError) {
      ui.handleError(error);
    }

    const playbackGuard = shouldPersistPlayerError
      ? getPlaybackDecision(PlaybackGuardScene.Error, 5000)
      : playbackGuardBeforeStoreError;

    // 6. 构建错误上下文
    const errorContext: ErrorContext = {
      isPlaybackActive: playbackGuardBeforeStoreError.isActive,
      timeSinceLastSignal: playbackGuardBeforeStoreError.timeSinceLastActivity,
      isStreamStartPhase: isStreamStartPhase(),
      runtimeProfile
    };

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

    // 9. 业务计时/奖励暂停：IGNORE 不暂停，RETRY/FATAL 暂停
    if (result.strategy !== errorHandler.ErrorHandlingStrategy.IGNORE) {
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

    // m3u8 真直播在“自动静默重试已耗尽 -> 用户点击手动重试”场景下，
    // 用户期望的是“重新开始一轮 3 次自动重试”，而不是：
    // 1. 先执行一次独立的手动 retry-session preflight
    // 2. 失败后再切回 HealthMonitor 的自动重试
    //
    // 旧行为会导致：
    // - UI 先关闭 fatal 弹层/显示 loading
    // - retry-session-preflight 失败后再重新进入 recovering
    // - 视觉上像是“手动重试报错一次后才开始自动重试”，造成弹窗闪烁
    //
    // 这里直接把手动操作解释为“重启一整轮静默重试”，对齐用户体感与 Demo 思路。
    if (shouldUseActiveSourceProbe() && m3u8RuntimeOverlayMode.value === 'fatal') {
      pendingPlayerErrorMessage.value = '直播连接中，请稍候';
      playerRetry.resetAll();
      resetPlaybackTracking();
      healthMonitor.reset();
      // ✅ 手动刷新触发自动重试时跳过 probe 前置检查
      skipNextAutoRetryProbe = true;
      enterRetrying('manual-refresh-restart-silent-retry', {
        runtimeEvent: 'recovering',
        message: pendingPlayerErrorMessage.value,
        showOverlay: true
      });
      healthMonitor.onError('retry', false);
      return;
    }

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
      await resumePlaybackRelatedActivities(
        ResumeScene.RetrySoftSuccess,
        getPlaybackDecision(PlaybackGuardScene.Session, 3000)
      );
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
        await resumePlaybackRelatedActivities(
          ResumeScene.RetryFastPath,
          getPlaybackDecision(PlaybackGuardScene.Session, 3000)
        );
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
      // ✅ 手动重试跳过 probe preflight：用户主动操作表明尝试意愿，
      // 不应被 3~5 秒 probe 拦截，直接交给会话超时判断结果
      const shouldForceExplicitPlay = shouldForceExplicitPlayForUnconfirmedM3u8(runtimeProfile);
      await startPlaybackSession('retry', {
        skipExplicitPlay: relyOnAutoplayAfterReload && initialized && !shouldForceExplicitPlay,
        skipSourceProbe: true,
      });

      // ⭐ 验证成功：重置 retryKey（下次重试重新计数）
      retryKey.value = 0;

      // 会话成功后委托 HealthMonitor 监测后续卡顿/断流
      markPlaybackConfirmed();
      await resumePlaybackRelatedActivities(
        ResumeScene.RetryReloadSuccess,
        getPlaybackDecision(PlaybackGuardScene.Session, 3000)
      );

      hideLoading();
    } catch (err) {
      hideLoading();
      console.error('[useLiveRoomPage] 刷新播放失败:', err);
      isRefreshingPlayer.value = false;

      const errorMessage = String(err instanceof Error ? err.message : err || '').toLowerCase();
      const shouldReenterRecovering =
        playbackStrategy.value.kind === 'mp-live-m3u8' &&
        (errorMessage.includes('source probe failed') ||
          errorMessage.includes('playback session timeout') ||
          errorMessage.includes('play invoke failed'));

      if (shouldReenterRecovering) {
        console.warn('[useLiveRoomPage] 手动重试会话失败，重新进入 RECOVERING 自动重试链路', {
          errorMessage
        });
        pendingPlayerErrorMessage.value = '直播连接中，请稍候';
        resetPlaybackTracking();
        healthMonitor.onError('retry', false);
        return;
      }

      // ✅ 统一入口：使用 showErrorOverlayAndPausePlayer 而非直接 ui.showPlayerError
      // 确保 hasErrorOverlayShown 标志位正确同步，后续错误被正确拦截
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
      reportRoomEvent({
        eventType: 'hide',
        courseTplId: String(liveInfo.value?.courseTplId || ''),
        timestamp: new Date().toISOString(),
      });
      pausePageActivities(InterruptionSource.PageHide);
    },
    onPageShow: async () => {
      // 页面恢复统一走恢复管线，确保课程状态、观看计时、活动倒计时按顺序拉起。
      await resumePageActivities(ResumeReason.PageShow);
    },
    onMiniProgramHide: async () => {
      // Aegis 上报必须在 flushWatchSession 之前，避免异步等待导致上报延迟
      reportRoomEvent({
        eventType: 'mp_background',
        courseTplId: String(liveInfo.value?.courseTplId || ''),
        timestamp: new Date().toISOString(),
      });
      // 小程序直接进入后台/被系统回收前的兜底上报。
      // 注意：
      // 1. 这里补的是”当前尚未落库的一段增量”；
      // 2. 若后续 onUnload/cleanup 还能继续执行，cleanup 内的 forceReportProgress
      //    会因为基线已推进而跳过重复增量，只保留最终态 finalReport。
      await flushWatchSession();
    },
    // 音频中断回调（仅在 MP-WEIXIN 下由 useLiveRoomPageSession 内部调用）
    onAudioInterruptionBegin: () => {
      reportRoomEvent({
        eventType: 'screen_off',
        courseTplId: String(liveInfo.value?.courseTplId || ''),
        timestamp: new Date().toISOString(),
      });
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
    drainWatchReportQueue('network-up');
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
      const playState = playerStore.playState;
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
      if (
        isPlaybackBusinessResumeBlocked(playState, state)
      ) {
        const scene = state === HealthState.STREAM_PENDING ? PlaybackGuardScene.Waiting : PlaybackGuardScene.Error;
        pausePlaybackRelatedActivities(`health-${state}`, getPlaybackDecision(scene, 5000));
        return;
      }

      // 只有真正退出恢复阻塞态后，才允许清理中断观察窗口；
      // 否则 retrying/recovering 中的瞬态 PLAYING 会导致稳定窗口被提前跳过。
      if (canClearPlaybackInterruptionWindow(playState, state)) {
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

  // ✅ 回放就绪时清理错误弹窗状态并重置播放会话，确保倒计时恢复
  // 问题：applyPlaybackState() 重建播放器后，initSessionArmed 仍为 false（已被首轮 init 消费），
  // hasConfirmedPlaybackOnce 仍为 true（来自直播阶段），导致新回放播放器不会走首播确认流程，
  // isTracking 不恢复，红包/完播/积分倒计时不重启。
  // 修复：重置播放会话和恢复状态，让新回放走完整的确认→恢复链路。
  const onPlaybackRefreshed = (): void => {
    clearBackgroundInterruptedRetrySnapshot('playback-refreshed');
    hideErrorOverlay();
    // Bug 3 修复：设置去抖窗口，防止回放切换时旧播放器残留信号触发重复初始化
    strategySwitchDebounceUntil = Date.now() + 1500;
    armStrategySwitchRetry();

    // 重置所有恢复/重试/观察状态（含 HealthMonitor）
    resetAllRecoveryState();
    // 重置中断恢复去重状态
    resetOverlayRecoveryState();
    // 清除所有中断源（直播结束可能残留 PlayerError 等中断标记）
    activeInterruptionSources.clear();
    // 重置播放活跃信号追踪，避免旧信号干扰新回放的恢复判定
    resetPlaybackTracking();
    // 重置首播确认标记，让新回放走完整的确认流程
    hasConfirmedPlaybackOnce.value = false;
    // 重新武装首播会话，确保 startInitPlaybackSessionIfNeeded 能为回放执行
    initSessionArmed.value = true;
    initSessionRunning.value = false;
    // 重置 playState：防止旧播放器的 "ended" 事件导致 playState 卡死在 ENDED。
    // 新播放器加载后会通过 play/statechange 事件设置正确的状态。
    if (playerStore.playState === PlayerStatus.ENDED) {
      playerStore.transitionTo(PlayerStatus.LOADING, 'playback-refreshed');
    }
  };
  globalBus.on(LiveEvents.PLAYBACK_REFRESHED, onPlaybackRefreshed);

  // ✅ 初始化完成后加载线路数据（仅真直播模式，回放模式不触发，courseTplId 为空则跳过）
  const stopStreamLineWatch = watch(initStatus, (status) => {
    if (status !== 'success') return
    stopStreamLineWatch()
    // 真直播：playType=1 且非回放（hasLivePlayback !== 1）
    const isLive = Number(liveCourseDetailReactive.playType || 0) === 1
      && liveCourseDetailReactive.hasLivePlayback !== 1
    const courseTplId = liveCourseDetailReactive.courseTplId
    console.log('[useLiveRoomPage] streamLine init check:', { isLive, courseTplId, playType: liveCourseDetailReactive.playType, hasLivePlayback: liveCourseDetailReactive.hasLivePlayback })
    if (isLive && courseTplId) {
      streamLineSwitch.init(courseTplId)
    }
  })

  // ✅ 组件卸载时清理所有自身定时器（避免内存泄漏）
  onScopeDispose(() => {
    m3u8ActiveProbeRecovery.destroy();
    clearDelayedHealthyResumeTimer();
    clearDeferredResumePoller();
    clearTrackingConsistencyRepairTimer();
    clearStrategySwitchRetryTimer();
    clearPlaybackConfirmTimer();
    clearM3u8PlaybackConfirmedFallbackTimer();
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
    // 清理线路切换状态
    streamLineSwitch.reset();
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
    m3u8LiveRuntimeState: computed(() => m3u8LiveRuntimeState.value), // 兼容/调试字段，不参与主状态判定
    m3u8LiveRuntimeReason: computed(() => m3u8LiveRuntimeReason.value), // 兼容/调试字段，不参与主状态判定
    isRecovering, // ✅ 播放器恢复中状态（computed 派生自 playState）
    isAutoRetrying, // ✅ 自动静默重试中（computed 派生自 playState）
    showPlayerRefreshButton, // ✅ 仅在自动重试彻底耗尽且错误弹层真正可见时显示手动刷新按钮
    isStreamPending: computed(() => healthMonitor.isStreamPending), // ✅ 推流未就绪轮询中
    // ✅ v2.0.0 新增：播放状态感知（用于弹层显示条件）
    isActuallyPlaying,
    hasVideoFrame, // ✅ v2.0.0 新增：画面显示状态
    hasConfirmedPlaybackOnce, // ✅ 是否曾经成功播放过（区分初始化失败和播放中断的文案）
    handleRefreshPlayer, // ✅ 刷新播放器（由 useLiveRoomPage 处理）
    // ✅ Phase 3 新增：统一恢复检查器
    resumeChecker,
    // ✅ 直播线路切换
    streamLines: streamLineSwitch.streamLines,
    streamLineCurrentIndex: streamLineSwitch.currentLineIndex,
    hasMultipleLines: streamLineSwitch.hasMultipleLines,
    streamLineSwitchTo: streamLineSwitch.switchLine,
  };
}
