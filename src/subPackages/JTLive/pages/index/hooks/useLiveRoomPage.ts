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
 * - 播放器恢复依赖 BasePlayer 的 HLS/FLV 原生机制
 *
 * @example
 * ```typescript
 * const page = useLiveRoomPage()
 * provideLiveRoomPageContext(page)
 * ```
 */

import { computed, nextTick, onScopeDispose, ref, watch } from 'vue';
import { PlayerType } from '@/subPackages/JTLive/modules/player/types';
import { resolvePlayerType, isPlaybackLikeMode, isTrueLiveMode } from '@/subPackages/JTLive/modules/player/utils/resolvePlayerType';
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry';
import {
  usePlayerErrorHandler,
  type ErrorContext,
  type ErrorHandlingResult,
  type PlaybackRuntimeProfile,
  type PlayerOverlayMode,
} from '@/subPackages/JTLive/modules/player/usePlayerErrorHandler';
import { PlayerHealthMonitor, HealthState, type SilentRetrySnapshot } from '@/subPackages/JTLive/modules/player/PlayerHealthMonitor';
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration';
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course';
import { useLiveInit } from './useLiveInit';
import { useLiveRoomFeatures } from './useLiveRoomFeatures';
import { useLiveRoomPageSession } from './useLiveRoomPageSession';
import { useLiveRoomUI } from './useLiveRoomUI';
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store';
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types';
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
    handleCountdownFinished
  } = useLiveInit();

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
    onCountdownFinished: handleCountdownFinished
  });

  // ============================================
  // ✅ 播放器错误辅助（手动重试改进）
  // ============================================

  // ✅ 播放器 Store（用于刷新时更新播放地址）
  const playerStore = usePlayerStore();

  // ✅ 播放器错误辅助 Hook
  // - ErrorDebouncer：错误去抖（3秒内相同错误不重复显示）
  // - FatalErrorTracker：连续致命错误追踪
  const playerRetry = usePlayerRetry();

  // ✅ 错误处理器（上下文感知版）
  const errorHandler = usePlayerErrorHandler({
    isInConfirmPeriod: computed(() => false)
  });

  // ✅ 播放器组件重建 key（刷新按钮点击时更新，触发 BasePlayer 组件重新挂载）
  const playerKey = ref(0);
  const pendingPlayerErrorMessage = ref('');
  const hasConfirmedPlaybackOnce = ref(false);
  const initialPendingPollingGraceUntil = ref(0);

  type PlayerTelemetryBase = Pick<PlayerSilentRetryEventPayload, 'platform' | 'playerKind' | 'streamFormat'>;

  // ✅ 重试计数器（用于 URL 缓存清除，借鉴 RoomPlayer）
  // 每次手动刷新时增加，生成带唯一时间戳的 URL 强制清除播放器缓存
  const retryKey = ref(0);

  // ==================== 播放器会话验证（保留） ====================
  const SESSION_TIMEOUT_MS = 8000;          // init 会话超时（播放器首次加载）
  const SESSION_TIMEOUT_RETRY_MS = 5000;    // retry 会话超时（播放器已重建）

  // ==================== 播放器健康状态机（替代 5 套分散机制） ====================
  // ✅ HealthMonitor 统一管理：DEGRADED观察、RECOVERING重试、STREAM_PENDING轮询、FATAL兜底、HEALTHY哨兵
  // 自动恢复阶段保持静默，仅在自动重试彻底耗尽后才展示弹层
  const healthMonitor = new PlayerHealthMonitor({
    onShowErrorOverlay: () => {
      showErrorOverlayAndPausePlayer(pendingPlayerErrorMessage.value, {
        skipWatchSessionPause: true,
        reportUserVisibleFatal: false,
      });
    },
    onHideErrorOverlay: () => { hideErrorOverlay({ skipHealthReset: true }) },
    onShowRecovery: () => {},
    onHideRecovery: () => {},
    onShowStreamPending: () => {},
    onHideStreamPending: () => {},
    onRetryPlay: () => executeAutoRetryAction(),
    onFatalStop: () => playerRetry.fatalErrorTracker.forceStop(),
    // 统一从播放判定入口取值，避免 HealthMonitor 再单独拼接底层活跃/确认条件。
    isPlaybackActive: (ms: number) => isPlaybackActiveByDecision(ms),
    isPlaybackConfirmed: (ms: number) => isPlaybackConfirmedByDecision(ms),
    onSilentRetryStart: (snapshot) => {
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_START, snapshot);
    },
    onSilentRetrySuccess: (snapshot) => {
      playerRetry.fatalErrorTracker.reset();
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_SUCCESS, snapshot);
    },
    onSilentRetryExhausted: (snapshot) => {
      emitSilentRetryEvent(LiveEvents.PLAYER_SILENT_RETRY_EXHAUSTED, snapshot);
    },
    onFatalOverlayVisible: (snapshot) => {
      emitUserVisibleFatalEvent(pendingPlayerErrorMessage.value, snapshot);
    },
  });

  // ✅ 旧 ref → computed 派生（保持 20+ 消费点兼容）
  const hasErrorOverlayShown = computed(() =>
    healthMonitor.isErrorOverlayVisible || ui.showPlayerErrorOverlay.value
  );
  const isRecovering = computed(() => healthMonitor.isRecovering);
  const isAutoRetrying = computed(() =>
    healthMonitor.state.value === HealthState.RECOVERING
    || (healthMonitor.state.value === HealthState.FATAL && !healthMonitor.isErrorOverlayVisible)
  );
  const playerOverlayMode = computed<PlayerOverlayMode>(() => {
    if (hasErrorOverlayShown.value) return 'fatal';
    const hs = healthMonitor.state.value;
    if (hs === HealthState.STREAM_PENDING) return 'stream_pending';
    if (hs === HealthState.RECOVERING) return 'recovering';
    if (hs === HealthState.FATAL && !healthMonitor.isErrorOverlayVisible) return 'recovering';
    return 'none';
  });
  const showPlayerRefreshButton = computed(() =>
    playerOverlayMode.value === 'fatal' && !isAutoRetrying.value
  );

  // ✅ 统一重置入口（签名不变，8 个调用点无需改动）
  function resetAllRecoveryState(): void {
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
    const isNotStarted = status === CourseStatusEnum.courseNotStreaming
      || status === CourseStatusEnum.FECountDown;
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
  // 1. init 阶段避免“实际已拉起但尚未拿到 timeupdate”被误判超时
  // 2. 播放中弱网抖动时识别“播放器仍在持续活跃”，避免误进入错误弹层
  const lastPlayableSignalAt = ref(0);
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
  let activePlaybackSessionReject: ((reason: Error) => void) | null = null;
  const PLAYBACK_STATUS_NORMAL_LOG_THROTTLE_MS = 10000;
  const PLAYBACK_STATUS_ABNORMAL_LOG_THROTTLE_MS = 3000;
  let lastPlaybackStatusDebugAt = 0;
  let lastPlaybackStatusDebugSignature = '';
  const initSessionArmed = ref(false);
  const initSessionRunning = ref(false);
  const isNetworkAvailable = ref(true);
  let resumePageFlowPromise: Promise<void> | null = null;
  let isRecoveringTrackingFromVideoProgress = false;
  let lastPlaybackInterruptionPauseReason = '';

  // ==================== 中断源追踪 ====================
  // 追踪所有活跃的中断源，确保：
  // - 暂停操作仅在首个源触发时执行一次（幂等）
  // - 恢复操作仅在所有源清除后执行（避免部分恢复）
  type InterruptionSource = 'page-hide' | 'audio-interruption' | 'network-down' | 'player-error';
  const activeInterruptionSources = new Set<InterruptionSource>();

  /** 恢复原因 → 对应的暂停源映射 */
  type ResumeReason = 'page-show' | 'audio-end' | 'network-up' | 'error-cleared';
  const resumeToPauseMap: Record<ResumeReason, InterruptionSource> = {
    'page-show': 'page-hide',
    'audio-end': 'audio-interruption',
    'network-up': 'network-down',
    'error-cleared': 'player-error',
  };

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
      lastVideoProgressAt.value || 0,
    );

    if (latestAt <= 0) {
      return Number.POSITIVE_INFINITY;
    }

    return Math.max(Date.now() - latestAt, 0);
  }

  function hasMeaningfulPlaybackSince(sinceAt: number, windowMs = 5000): boolean {
    if (isLiveMode.value) {
      return lastActiveTime.value > sinceAt || hasRecentPlaybackSignal(windowMs);
    }

    return lastVideoProgressAt.value > sinceAt || hasRecentVideoProgress(windowMs);
  }

  /**
   * 判断播放器是否仍处于”真实活跃”状态
   *
   * @description
   * live-player / video 均要求：状态为 PLAYING 或 LOADING，且近期有播放信号。
   * 不允许仅凭 PLAYING 状态判定活跃——播放器可能 report PLAYING 但无实际流数据
   * （如直播未开始、空源播放），导致恢复/重试误判。
   *
   * ✅ v2.0.0 修复：m3u8 直播使用 video 组件时，currentTime 可能长时间为 0，
   * 因此 m3u8 直播场景优先使用 hasRecentPlaybackSignal 而非 hasRecentVideoProgress。
   */
  function isPlaybackActuallyActive(windowMs = 3000): boolean {
    const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
    const isLoading = playerStore.playState === PlayerStatus.LOADING;
    const hasSignal = hasRecentPlaybackSignal(windowMs);

    // ✅ 修复：m3u8 直播（video 组件）也使用信号判定，而非依赖 currentTime 推进
    // 因为 HLS live 模式下 currentTime 可能长时间为 0
    if (isLiveMode.value || isM3u8LiveStream()) {
      const weakSignalWindow = Math.max(Math.min(windowMs, 4000), 1500);
      const hasWeakSignal = hasRecentPlayableSignal(weakSignalWindow);
      return (isPlaying || isLoading) && (hasSignal || hasWeakSignal);
    }

    return hasRecentVideoProgress(windowMs) && (isPlaying || isLoading);
  }

  /**
   * 播放会话是否已真正建立
   *
   * @description
   * 比 isPlaybackActuallyActive 更严格：
   * - 小程序 video + m3u8 直播场景下，loadedmetadata/canplay + loading 只能说明“开始拉流”，
   *   不能说明“已经真正播起来”
   * - 因此 init/retry 会话成功判定必须至少看到 play/timeupdate 这类强播放信号
   */
  function isPlaybackSessionConfirmed(windowMs = 3000): boolean {
    if (isLiveMode.value || isM3u8LiveStream()) {
      const canUseWeakInitConfirmation = (() => {
        const runtimeProfile = getPlaybackRuntimeProfile();
        return initSessionRunning.value
          && runtimeProfile.platform === 'mp-weixin'
          && runtimeProfile.playerKind === 'video'
          && runtimeProfile.streamFormat === 'm3u8'
          && runtimeProfile.isLive
          && playerStore.initialized
          && playerStore.playState === PlayerStatus.PLAYING
          && hasRecentPlayableSignal(Math.min(windowMs, 1500));
      })();

      return playerStore.playState === PlayerStatus.PLAYING
        && (
          hasRecentStrongPlaybackSignal(windowMs)
          || canUseWeakInitConfirmation
        );
    }

    return isPlaybackActuallyActive(windowMs);
  }

  type PlaybackGuardScene =
    | 'session'
    | 'retry'
    | 'error'
    | 'overlay-show'
    | 'overlay-hide'
    | 'waiting'
    | 'refresh';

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
  function getPlaybackGuardResult(
    scene: PlaybackGuardScene,
    windowMs = 3000,
  ): PlaybackGuardResult {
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
      reason: 'inactive',
    };

    switch (scene) {
      case 'session':
        result.shouldResolveSession = isConfirmed || isActive;
        result.reason = result.shouldResolveSession
          ? (isConfirmed ? 'session-confirmed' : 'active-fallback')
          : 'session-not-ready';
        break;

      case 'retry':
      case 'refresh':
        result.shouldSkipRetry = isActive;
        result.reason = isActive ? 'playback-still-active' : 'retry-required';
        break;

      case 'overlay-show':
        // 错误弹层展示要比普通“活跃”判定更严格：
        // - 仅凭 LOADING + 最近弱信号（如 canplay/play 残留）不能说明真正恢复成功；
        // - 否则会出现“实际没播起来，但 fatal 弹层被误拦截并消失”的问题。
        //
        // 因此这里要求：
        // 1. 已达到严格会话确认；或
        // 2. 至少处于 PLAYING 且仍有活跃信号
        // 才允许拦截错误弹层。
        result.shouldBlockOverlayShow = isConfirmed
          || (isActive && result.playState === PlayerStatus.PLAYING);
        result.reason = result.shouldBlockOverlayShow
          ? (isConfirmed ? 'session-confirmed' : 'playback-still-active')
          : (isActive ? 'loading-not-confirmed' : 'overlay-allowed');
        break;

      case 'overlay-hide':
        result.shouldHideOverlay = isConfirmed || isActive;
        result.reason = result.shouldHideOverlay
          ? (isConfirmed ? 'session-confirmed' : 'playback-still-active')
          : 'overlay-keep';
        break;

      case 'waiting':
        result.shouldSuppressError = isActive;
        result.reason = isActive
          ? 'transient-waiting-during-active-playback'
          : 'waiting-needs-observe';
        break;

      case 'error':
        result.shouldSuppressError = isActive;
        result.shouldSkipRetry = isActive;
        result.reason = isActive
          ? 'transient-error-during-active-playback'
          : 'error-needs-handle';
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
  function getPlaybackDecision(
    scene: PlaybackGuardScene,
    windowMs = 3000,
  ): PlaybackGuardResult {
    return getPlaybackGuardResult(scene, windowMs);
  }

  /**
   * 语义化包装：用于依赖“活跃播放”概念的模块（如 HealthMonitor / 错误处理）。
   */
  function isPlaybackActiveByDecision(windowMs = 3000): boolean {
    return getPlaybackDecision('error', windowMs).isActive;
  }

  /**
   * 语义化包装：用于依赖“严格会话确认”概念的模块（如 HealthMonitor / 首播确认）。
   */
  function isPlaybackConfirmedByDecision(windowMs = 3000): boolean {
    return getPlaybackDecision('session', windowMs).isConfirmed;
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
    options?: { force?: boolean },
  ): void {
    const now = Date.now();
    const healthState = healthMonitor.state.value;
    const isNormalPlaying = (playbackGuard.isConfirmed || playbackGuard.isActive)
      && !hasErrorOverlayShown.value
      && healthState !== HealthState.FATAL;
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
      String(healthMonitor.isErrorOverlayVisible),
    ].join('|');

    if (
      !options?.force
      && signature === lastPlaybackStatusDebugSignature
      && now - lastPlaybackStatusDebugAt < throttleMs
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
      overlayVisible: healthMonitor.isErrorOverlayVisible,
      timeSinceLastActivity: playbackGuard.timeSinceLastActivity,
      reason: playbackGuard.reason,
      ...extra,
    });
  }

  /**
   * 判断是否为 m3u8 直播流（使用 video 组件播放）
   */
  function isM3u8LiveStream(): boolean {
    return isTrueLiveMode(liveCourseDetailReactive.playType, liveRoomConfigReactive.isStreamCycleMode)
      && /\.m3u8/i.test(effectivePlaybackUrl.value || '');
  }

  /**
   * 统一处理播放活跃信号（play/timeupdate/canplay）
   *
   * @description
   * - 更新最近活跃时间，用于会话成功判定与恢复超时兜底
   * - 委托 HealthMonitor 处理状态转换
   */
  function onPlaybackSignal(signal: 'play' | 'timeupdate' | 'canplay' | 'loadedmetadata'): void {
    if (signal === 'play' || signal === 'canplay') {
      lastPlayableSignalAt.value = Date.now();
    }

    // 小程序 video + m3u8 直播场景下，play/canplay/loadedmetadata 都可能早于真实出流，
    // 甚至在后续被 pause()/AbortError 立即打断。
    // 首播 STREAM_PENDING 轮询阶段必须继续只认 timeupdate，
    // 否则轮询重建后抛出的 play/canplay 会把状态误抬到 HEALTHY，
    // 随后又因没有持续播放信号被 watchdog 打回 DEGRADED/RECOVERING。
    if (isM3u8LiveStream() && signal !== 'timeupdate') {
      return;
    }

    lastActiveTime.value = Date.now();
    if (signal === 'timeupdate') {
      lastStrongPlaybackSignalAt.value = lastActiveTime.value;
    }
    // 委托 HealthMonitor 处理（替代原来的 clearIgnoreObserveTimer 等）
    healthMonitor.onPlaybackSignal(signal);
  }

  function hideLoading(): void {
    PlatformAdapter.hideLoading();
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
  function pausePageActivities(source: InterruptionSource): void {
    const wasEmpty = activeInterruptionSources.size === 0;
    activeInterruptionSources.add(source);

    if (source === 'network-down') {
      isNetworkAvailable.value = false;
    }

    // 仅首个中断源触发时执行暂停（幂等保护）
    if (!wasEmpty) return;

    console.log('[useLiveRoomPage] 暂停页面活动，中断源:', source, '当前活跃源:', [...activeInterruptionSources]);
    features.pauseAllCountdowns();
    // 页面暂停时统一清理所有恢复/重试状态（避免后台无效重试）
    resetAllRecoveryState();
    pauseForPageHide();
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

    if (reason === 'network-up') {
      isNetworkAvailable.value = true;
    }

    // 仍有活跃中断源 → 不恢复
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
        await resumeForPageShow();
        if (isTracking.value) {
          await features.restoreAllActivities();
        }
        // 重启倒计时等 UI 定时器（OS 挂起/电话中断期间 setInterval 可能已失效）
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
   */
  async function recoverTrackingFromVideoProgress(): Promise<void> {
    if (isLiveMode.value || isTracking.value || isRecoveringTrackingFromVideoProgress) {
      return;
    }

    if (!isNetworkAvailable.value || hasErrorOverlayShown.value || activeInterruptionSources.size > 0) {
      return;
    }

    isRecoveringTrackingFromVideoProgress = true;
    try {
      await handlePlayerPlay();
      if (isTracking.value) {
        await features.restoreAllActivities();
      }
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
    videoProgressStreak.value = 0;
    lastVideoProgressAt.value = 0;
  }

  function markPlaybackConfirmed(): void {
    initialPendingPollingGraceUntil.value = 0;
    hasConfirmedPlaybackOnce.value = true;
    healthMonitor.onSessionConfirmed();
  }

  function markPlaybackActiveWithoutConfirmation(): void {
    healthMonitor.onSessionConfirmed();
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
    const guard = playbackGuard ?? getPlaybackDecision('error', 3000);

    if (guard.isConfirmed || guard.isActive) {
      return;
    }

    pauseWatchSessionForPlaybackInterruption();
    features.pauseAllCountdowns();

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
      decisionReason: guard.reason,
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
  }): void {
    const hasUiOverlay = ui.showPlayerErrorOverlay.value;
    const hasHealthOverlay = healthMonitor.isErrorOverlayVisible;
    if (!hasUiOverlay && !hasHealthOverlay) return;
    videoProgressStreak.value = 0;
    lastVideoProgressAt.value = 0;
    pendingPlayerErrorMessage.value = '';
    if (hasUiOverlay) {
      ui.hidePlayerError();
    }
    if (!options?.skipHealthReset) {
      healthMonitor.reset();
    }
    lastPlaybackInterruptionPauseReason = '';
    playerRetry.fatalErrorTracker.reset();
    // ✅ 预确认观看状态，让后续 play 事件不被编排器静默丢弃
    // 场景：播放器自恢复（2007/2008/timeupdate/handlePlay）关闭错误弹窗时，
    // 若不 confirmStatus，后续 onPlayerPlay 因 statusConfirmed=false 被忽略
    prepareRetryForWatchSession();

    if (options?.releaseInterruption !== false) {
      void resumePageActivities('error-cleared');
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
    options?: { skipWatchSessionPause?: boolean; reportUserVisibleFatal?: boolean },
  ): Promise<void> {
    // 安全检查：若播放器仍处于持续活跃状态，则不展示用户可见错误弹层。
    // 这里使用比“会话确认”更宽松的活跃判定，避免直播持续有画面/声音时被瞬态错误误伤。
    const playbackGuard = getPlaybackDecision('overlay-show', 5000);
    if (playbackGuard.shouldBlockOverlayShow) {
      console.warn('[useLiveRoomPage] showErrorOverlay 跳过: 播放器仍处于活跃状态', {
        playState: playbackGuard.playState,
        lastActiveAge: playbackGuard.timeSinceLastActivity,
        reason: playbackGuard.reason,
      });
      return;
    }

    resetPlaybackTracking();

    const shouldReportUserVisibleFatal = options?.reportUserVisibleFatal !== false && !hasErrorOverlayShown.value;

    // 将播放器致命错误纳入统一中断源管理
    pausePageActivities('player-error');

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

    // 显示错误弹层
    pendingPlayerErrorMessage.value = message || '';
    if (shouldReportUserVisibleFatal) {
      emitUserVisibleFatalEvent(message);
    }
    ui.showPlayerError(message);
  }

  // ✅ 会话级播放验证器（初始化/重试共用）
  // 成功条件：PLAYING 且存在近期播放活跃信号（避免 play() 伪成功）
  function startPlaybackSession(
    scene: 'init' | 'retry',
    options?: {
      skipExplicitPlay?: boolean;
    },
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      supersedeActivePlaybackSession('Playback session superseded by newer session');
      const sessionId = ++activePlaybackSessionId;
      const startCheckTime = Date.now();
      const sessionTimeout = scene === 'init' ? SESSION_TIMEOUT_MS : SESSION_TIMEOUT_RETRY_MS;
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
          const playbackGuard = getPlaybackDecision('session', 3000);
          if (playbackGuard.shouldResolveSession) {
            console.warn('[PlaybackSession] session_timeout_but_active', {
              sessionId,
              scene,
              playState: playbackGuard.playState,
              confirmed: playbackGuard.isConfirmed,
              active: playbackGuard.isActive,
              reason: playbackGuard.reason,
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

          const playbackGuard = getPlaybackDecision('session', 2000);
          if (playbackGuard.shouldResolveSession) {
            clearPlaybackSessionTimers();
            activePlaybackSessionReject = null;
            console.warn('[PlaybackSession] session_success', {
              sessionId,
              scene,
              confirmed: playbackGuard.isConfirmed,
              active: playbackGuard.isActive,
              reason: playbackGuard.reason,
              elapsedMs: Date.now() - startCheckTime
            });
            resolve();
          }
        },
        200,
        'playback-session-poller'
      );
    });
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
    if (!effectivePlaybackUrl.value || !playerStore.initialized) return;

    initSessionRunning.value = true;
    startPlaybackSession('init')
      .then(() => {
        initSessionArmed.value = false;
        const playbackGuard = getPlaybackDecision('session', 3000);

        // 只有严格确认成功，才认为“首播已真正建立”。
        // active-fallback 仅说明当前存在弱活跃迹象，不能剥夺后续首播失败进入 STREAM_PENDING 的资格。
        if (playbackGuard.isConfirmed) {
          console.warn('[useLiveRoomPage] init 首播确认成功：进入已确认播放态', {
            reason: playbackGuard.reason,
            playState: playbackGuard.playState,
            timeSinceLastActivity: playbackGuard.timeSinceLastActivity,
          });
          markPlaybackConfirmed();
          return;
        }

        console.warn('[useLiveRoomPage] init 会话仅命中活跃兜底，保留首播轮询资格', {
          reason: playbackGuard.reason,
          playState: playbackGuard.playState,
          timeSinceLastActivity: playbackGuard.timeSinceLastActivity,
        });
        armInitialPendingPollingGrace();
        console.warn('[useLiveRoomPage] init active-fallback 已开启 STREAM_PENDING 兜底窗口', {
          graceUntil: initialPendingPollingGraceUntil.value,
          graceWindowMs: Math.max(initialPendingPollingGraceUntil.value - getDateAfterCalibration().getTime(), 0),
        });
        markPlaybackActiveWithoutConfirmation();
      })
      .catch((err) => {
        initSessionArmed.value = false;
        if (hasErrorOverlayShown.value) return;
        console.warn('[useLiveRoomPage] init 播放会话失败:', err);
        const runtimeProfile = getPlaybackRuntimeProfile();
        const errorMessage = String(err instanceof Error ? err.message : err || '').toLowerCase();
        const shouldEnterStreamPending
          = runtimeProfile.supportsPendingPolling
            && runtimeProfile.playerKind === 'video'
            && runtimeProfile.streamFormat === 'm3u8'
            && runtimeProfile.isLive
            && (
              isStreamStartPhase()
              || errorMessage.includes('timeout')
              || errorMessage.includes('network')
              || errorMessage.includes('request')
            );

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
      liveCourseDetailReactive.playType === 0
      && liveRoomConfigReactive.isStreamCycleMode
      && isInFirstChunk()
      && playStartTime
      && duration > 0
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
   * 统一使用 resolvePlayerType 共享函数判断播放器类型。
   * 所有场景都使用 VIDEO 组件，因为 BasePlayer 会将 FLV 转换为 M3U8。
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

  const enableProgressGesture = computed(() => {
    return liveCourseDetailReactive.hasLivePlayback !== 1 && !liveRoomConfigReactive.isStreamCycleMode;
  });

  const playerInitialTime = computed(() => pendingResumeSeekSeconds.value);

  // ✅ 循环播放配置（录播/伪直播、直播回放均使用 isStreamCycleMode）
  const playerLoop = computed(() => liveRoomConfigReactive.isStreamCycleMode);

  function getPlaybackRuntimeProfile(): PlaybackRuntimeProfile {
    const normalizedUrl = normalizePlaybackSrc(rawSourceUrl.value || '');
    let streamFormat: PlaybackRuntimeProfile['streamFormat'] = 'unknown';

    if (/\.m3u8(?=([?#]|$))/i.test(normalizedUrl)) {
      streamFormat = 'm3u8';
    } else if (/\.flv(?=([?#]|$))/i.test(rawSourceUrl.value || '')) {
      streamFormat = 'flv';
    } else if (/\.mp4(?=([?#]|$))/i.test(normalizedUrl)) {
      streamFormat = 'mp4';
    }

    const platform = getPlatform();
    const playerKind = resolvedPlayerType.value === PlayerType.LIVE_PLAYER ? 'live-player' : 'video';
    const isLive = isLiveMode.value || isM3u8LiveStream();

    return {
      platform,
      playerKind,
      streamFormat,
      isLive,
      preferReloadRetry: platform === 'mp-weixin' && playerKind === 'video' && streamFormat === 'm3u8',
      supportsPendingPolling: streamFormat === 'm3u8' && isLive,
      hasInnerNativeRecovery: platform === 'app',
      falseErrorWhilePlayingLikely:
        (platform === 'mp-weixin' && playerKind === 'video' && streamFormat === 'm3u8')
        || platform === 'app',
    };
  }

  function shouldRelyOnAutoplayAfterReload(
    runtimeProfile: PlaybackRuntimeProfile = getPlaybackRuntimeProfile(),
  ): boolean {
    return runtimeProfile.preferReloadRetry;
  }


  function buildPlayerTelemetryBase(): PlayerTelemetryBase {
    const runtimeProfile = getPlaybackRuntimeProfile();

    return {
      platform: runtimeProfile.platform,
      playerKind: runtimeProfile.playerKind,
      streamFormat:
        runtimeProfile.streamFormat === 'm3u8'
        || runtimeProfile.streamFormat === 'flv'
        || runtimeProfile.streamFormat === 'unknown'
          ? runtimeProfile.streamFormat
          : 'other',
    };
  }

  function emitSilentRetryEvent(event: LiveEvents, snapshot: SilentRetrySnapshot): void {
    globalBus.emit(event, {
      ...buildPlayerTelemetryBase(),
      phase: snapshot.phase,
      attempt: snapshot.attempt,
      maxAttempts: snapshot.maxAttempts,
      elapsedMs: snapshot.elapsedMs,
    });
  }

  function emitUserVisibleFatalEvent(reason?: string, snapshot?: SilentRetrySnapshot | null): void {
    globalBus.emit(LiveEvents.PLAYER_USER_VISIBLE_FATAL, {
      ...buildPlayerTelemetryBase(),
      reason,
      phase: snapshot?.phase,
      attempt: snapshot?.attempt,
      maxAttempts: snapshot?.maxAttempts,
      elapsedMs: snapshot?.elapsedMs,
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
    const playbackGuard = getPlaybackDecision('retry', 3000);
    if (playbackGuard.shouldSkipRetry) {
      console.warn('[useLiveRoomPage] auto retry 跳过: 播放器仍处于活跃状态', {
        playState: playbackGuard.playState,
        lastActiveAge: playbackGuard.timeSinceLastActivity,
        reason: playbackGuard.reason,
      });
      return;
    }

    const runtimeProfile = getPlaybackRuntimeProfile();

    if (runtimeProfile.platform === 'app') {
      await executeAutoSoftRecoverAction();
      return;
    }

    if (runtimeProfile.preferReloadRetry) {
      await executeAutoReloadRetryAction();
      return;
    }

    await playerBridge.play();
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
      waitInitIntervalMs: 150,
    });
  }

  async function executeAutoReloadRetryAction(options?: {
    waitInitAttempts?: number;
    waitInitIntervalMs?: number;
  }): Promise<void> {
    const runtimeProfile = getPlaybackRuntimeProfile();
    const relyOnAutoplayAfterReload = shouldRelyOnAutoplayAfterReload(runtimeProfile);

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
      options?.waitInitIntervalMs ?? 200,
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
        streamFormat: runtimeProfile.streamFormat,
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
      // 没有错误弹窗或自动重试，无需处理
      if (!hasErrorOverlayShown.value && !isAutoRetrying.value) return;

      console.log('[useLiveRoomPage] 播放源变化，清理旧错误状态:', {
        oldUrl: oldUrl ? `${oldUrl.slice(0, 50)}...` : '(empty)',
        newUrl: `${newUrl.slice(0, 50)}...`,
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
    const code = event?.detail?.code;

    // 2004（直播结束）和 2006（连接断开）都是直播断流信号，优先尝试无感切到回放。
    if ((code === 2004 || code === 2006) && switchToLivePlayback()) {
      return;
    }

    ui.handleStateChange(event);

    // 2007/2008 = 播放恢复信号：若错误弹窗曾显示但播放器自行恢复，统一关闭弹层
    if ((code === 2007 || code === 2008) && hasErrorOverlayShown.value) {
      const playbackGuard = getPlaybackDecision('overlay-hide', 3000);
      if (playbackGuard.shouldHideOverlay) {
        hideErrorOverlay();
      }
    }

    if (code === 2004) {
      features.handleAnswerPlaybackEnded();
    }
  }

  function handleTimeUpdate(event: any) {
    const currentTime = Number(event?.detail?.currentTime || event?.currentTime || 0);
    const hasVideoProgress = !isLiveMode.value && currentTime > lastVideoCurrentTime.value + 0.05;

    onPlaybackSignal('timeupdate');

    if (!isLiveMode.value) {
      if (hasVideoProgress) {
        videoProgressStreak.value += 1;
        lastVideoProgressAt.value = Date.now();
      }
      lastVideoCurrentTime.value = currentTime;
    }

    if (hasVideoProgress) {
      // 真机电话返回场景下，video 可能”已续播但没发 play”，这里用进度推进做自愈恢复。
      void recoverTrackingFromVideoProgress();
    }

    // timeupdate 是“当前是否已经真实播起来”的关键事实信号。
    // 这里统一打印诊断日志，方便直接区分：
    // - 正常播放：最近拿到了真实播放信号，且未进入 fatal / 错误覆盖层。
    // - 播放异常：当前仍没有拿到真实播放信号，或者已经进入错误态。
    // 关键修正：
    // timeupdate 到达时，先同步一次 UI 层的播放状态纠偏（如 ERROR/LOADING → PLAYING），
    // 再读取统一播放判定。否则日志与错误处理读到的还是旧 playState，
    // 会出现“明明已经收到 timeupdate，仍被判成播放异常”的假阴性。
    //
    // 这里即使是真直播模式也允许执行 ui.handleTimeUpdate：
    // - 仅做轻量状态同步与 timeupdate 事实落库；
    // - 真直播仍然跳过后续 warmup 等高频业务处理，避免额外性能开销。
    ui.handleTimeUpdate(event);

    const playbackGuard = getPlaybackDecision('session', 3000);
    logPlaybackStatusDebug('timeupdate', playbackGuard, {
      currentTime,
      hasVideoProgress,
      streamType: isLiveMode.value ? 'live' : 'vod',
    });

    // ✅ 错误弹窗自恢复完全由 HealthMonitor 管理：
    // onPlaybackSignal('timeupdate') 已通知 HealthMonitor，
    // HealthMonitor 在 FATAL/RECOVERING 状态下会检查 isPlaybackConfirmed 决定是否转换到 HEALTHY，
    // 然后通过 exitState → onHideErrorOverlay → hideErrorOverlay({skipHealthReset:true}) 关闭弹窗。
    // 不再在此处独立调用 hideErrorOverlay()，避免绕过 HealthMonitor 的正常状态转换流程。

    // ✅ 真直播模式跳过后续 timeupdate 事件处理（由 tick() 主定时器驱动）
    // 避免 250ms 高频调用对性能的影响
    if (isLiveMode.value) {
      return;
    }
    features.handlePlaybackWarmup(currentTime);
  }

  function handlePlay() {
    onPlaybackSignal('play');
    ui.handlePlay();
    // ✅ 统一规则：play 事件确认活跃后由 HealthMonitor 决定是否关闭弹窗
    // 不再区分 isLiveMode，因为 m3u8 直播也使用 video 组件
    const playbackGuard = getPlaybackDecision('overlay-hide', 3000);
    if (hasErrorOverlayShown.value && playbackGuard.shouldHideOverlay) {
      hideErrorOverlay();
    }
  }

  function handleLoadedMetadata() {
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
    lastPlayableSignalAt.value = Date.now();
  }

  /**
   * 处理小程序 video waiting 事件
   *
   * @description
   * waiting 是 m3u8 卡顿最常见信号，统一接入 recovery 监督，5s 未恢复升级为致命处理。
   */
  function handleWaiting(event?: any) {
    void event;
    ui.handleWaiting();
    // 已进入致命错误态时不再进入停播观察流程
    if (hasErrorOverlayShown.value) return;
    // 直播持续有画面/声音时，video 仍可能偶发 waiting。
    // 此时不应推进到 DEGRADED/RECOVERING，更不应再走用户可见错误弹层。
    const playbackGuard = getPlaybackDecision('waiting', 4000);
    if (playbackGuard.shouldSuppressError) {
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
  function applyErrorStrategy(result: ErrorHandlingResult, error: any): void {
    const playbackGuard = getPlaybackDecision('error', 5000);

    switch (result.strategy) {
      case errorHandler.ErrorHandlingStrategy.IGNORE:
        // IGNORE：静默忽略，不影响埋点，不弹 UI
        healthMonitor.onError('ignore', false);
        return;

      case errorHandler.ErrorHandlingStrategy.SHIELD:
        // SHIELD：屏蔽期内直接忽略
        return;

      case errorHandler.ErrorHandlingStrategy.RETRY: {
        if (playbackGuard.shouldSkipRetry) {
          console.warn('[useLiveRoomPage] RETRY 跳过: 播放器仍处于活跃状态', {
            playState: playbackGuard.playState,
            lastActiveAge: playbackGuard.timeSinceLastActivity,
            reason: playbackGuard.reason,
          });
          healthMonitor.onError('ignore', false);
          return;
        }

        // RETRY：委托 HealthMonitor 进入恢复监督；小程序 video+m3u8 后续可继续细化为 reload-first
        const isStreamStart = isStreamStartPhase();
        healthMonitor.onError('retry', isStreamStart);
        return;
      }

      case errorHandler.ErrorHandlingStrategy.POLLING_RETRY:
        if (playbackGuard.shouldSkipRetry) {
          console.warn('[useLiveRoomPage] POLLING_RETRY 跳过: 播放器仍处于活跃状态', {
            playState: playbackGuard.playState,
            lastActiveAge: playbackGuard.timeSinceLastActivity,
            reason: playbackGuard.reason,
          });
          healthMonitor.onError('ignore', false);
          return;
        }

        // POLLING_RETRY：推流未就绪，委托 HealthMonitor 轮询等待
        console.warn('[useLiveRoomPage] 推流未就绪（POLLING_RETRY），进入轮询等待');
        healthMonitor.onError('polling_retry', true);
        return;

      case errorHandler.ErrorHandlingStrategy.FORCE_RELOAD:
        // FORCE_RELOAD：委托 HealthMonitor 进入致命弹层
        console.warn('[useLiveRoomPage] 强制刷新错误（FORCE_RELOAD），显示错误弹层:', error.errMsg || error.message);
        pendingPlayerErrorMessage.value = result.userMessage || '';
        healthMonitor.onError('force_reload', false);
        return;

      case errorHandler.ErrorHandlingStrategy.FATAL:
        // FATAL：委托 HealthMonitor 进入致命弹层
        console.warn('[useLiveRoomPage] 致命错误（FATAL），显示错误弹层:', result.userMessage);
        pendingPlayerErrorMessage.value = result.userMessage || '';
        healthMonitor.onError('fatal', false);
        return;

      default:
        // 未知策略保守处理为致命
        console.warn('[useLiveRoomPage] 未知错误策略，降级为致命处理:', result.strategy);
        healthMonitor.onError('fatal', false);
    }
  }

  /**
   * 判断是否处于推流刚开始阶段
   *
   * @description
   * 课程状态为 success 且距开播时间较近（< 120s）时视为推流刚开始阶段。
   * 此时 m3u8 流可能尚未就绪，错误应降级为轮询重试。
   */
  function isStreamStartPhase(): boolean {
    if (courseStatus.value !== CourseStatusEnum.success) return false;
    if (hasConfirmedPlaybackOnce.value) return false;
    // 录播/伪直播无推流概念，不应进入 STREAM_PENDING 轮询
    if (!isLiveMode.value) return false;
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

    // 4. 同步播放器错误到 store，供 UI / 调试使用
    ui.handleError(error);

    const runtimeProfile = getPlaybackRuntimeProfile();
    const playbackGuard = getPlaybackDecision('error', 5000);

    // 5. 构建错误上下文（播放中感知）
    const errorContext: ErrorContext = {
      isPlaybackActive: playbackGuard.isActive,
      timeSinceLastSignal: playbackGuard.timeSinceLastActivity,
      isStreamStartPhase: isStreamStartPhase(),
      runtimeProfile,
    };

    // 6. 使用 errorHandler 分类错误（上下文感知版）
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
        playState: playbackGuard.playState,
        healthState: healthMonitor.state.value,
        timeSinceLastActivity: playbackGuard.timeSinceLastActivity,
      });
    }

    logPlaybackStatusDebug('error', playbackGuard, {
      errorCode: error?.code || 'UNKNOWN',
      errorMessage: error?.errMsg || error?.message || '',
      streamStartPhase: errorContext.isStreamStartPhase,
      hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce.value,
      strategy: result.strategy,
      affectsWatchSession: result.affectsWatchSession,
    }, { force: true });

    // 7. 仅在确认中断时暂停观看会话，避免 warning / retry 误伤埋点
    if (result.affectsWatchSession) {
      handlePlayerErrorForWatchSession(error);
    }

    // 可恢复错误不一定会走 fatal overlay，但只要统一播放判定已经给出“当前不是正常播放”，
    // 观看计时和红包/完播倒计时也必须同步暂停，避免恢复阶段继续累计。
    pausePlaybackRelatedActivities('player-error', playbackGuard);

    // 8. 单一入口执行策略转移
    applyErrorStrategy(result, error);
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
    const runtimeProfile = getPlaybackRuntimeProfile();

    if (runtimeProfile.platform === 'app') {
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
      await handlePlayerRetrySuccessForWatchSession();
      markPlaybackConfirmed();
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
    const runtimeProfile = getPlaybackRuntimeProfile();
    const relyOnAutoplayAfterReload = shouldRelyOnAutoplayAfterReload(runtimeProfile);

    // ⭐ 快速路径：播放器实际仍在活跃播放中（自动恢复），无需重建
    // 只关闭错误弹窗 + 恢复计时，跳过昂贵的组件销毁重建流程
    const playbackGuard = getPlaybackDecision('refresh', 3000);
    if (playbackGuard.shouldSkipRetry) {
      console.warn('[useLiveRoomPage] 快速路径: 播放器活跃中，跳过重建', {
        playState: playbackGuard.playState,
        lastActiveAge: playbackGuard.timeSinceLastActivity,
        reason: playbackGuard.reason,
      });
      hideErrorOverlay();
      playerRetry.resetAll();
      prepareRetryForWatchSession();
      try {
        await handlePlayerRetrySuccessForWatchSession();
      } catch {
        /* 恢复失败不阻塞 */
      }
      isRefreshingPlayer.value = false;
      markPlaybackConfirmed();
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
        skipExplicitPlay: relyOnAutoplayAfterReload && initialized,
      });

      // ⭐ 验证成功：重置 retryKey（下次重试重新计数）
      retryKey.value = 0;

      // ⭐ 通知观看时长系统恢复计时（确认状态 + 恢复 TRACKING）
      await handlePlayerRetrySuccessForWatchSession();

      // 会话成功后委托 HealthMonitor 监测后续卡顿/断流
      markPlaybackConfirmed();

      hideLoading();
    } catch (err) {
      hideLoading();
      console.error('[useLiveRoomPage] 刷新播放失败:', err);
      // ✅ 统一入口：使用 showErrorOverlayAndPausePlayer 而非直接 ui.showPlayerError
      // 确保 hasErrorOverlayShown 标志位正确同步，后续错误被正确拦截
      showErrorOverlayAndPausePlayer();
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
      pausePageActivities('page-hide');
    },
    onPageShow: async () => {
      // 页面恢复统一走恢复管线，确保课程状态、观看计时、活动倒计时按顺序拉起。
      await resumePageActivities('page-show');
    },
    // 音频中断回调（仅在 MP-WEIXIN 下由 useLiveRoomPageSession 内部调用）
    onAudioInterruptionBegin: () => {
      pausePageActivities('audio-interruption');
    },
    onAudioInterruptionEnd: async () => {
      await resumePageActivities('audio-end');
    },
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
      pausePageActivities('network-down');
      return;
    }

    void resumePageActivities('network-up');
  };

  uni.getNetworkType({
    success: (res: any) => {
      const networkType = String(res?.networkType || '').toLowerCase();
      const isConnected = networkType !== '' && networkType !== 'none' && networkType !== 'unknown';
      isNetworkAvailable.value = isConnected;
      if (!isConnected) {
        activeInterruptionSources.add('network-down');
      }
    },
  });
  uni.onNetworkStatusChange(handleNetworkStatusChange);
  // #endif

  watch(
    () => healthMonitor.state.value,
    (state) => {
      // HealthMonitor 的恢复态转换并不一定来自 handleError；
      // 例如健康哨兵可直接把 HEALTHY -> DEGRADED -> RECOVERING。
      // 因此这里补一层状态监听，确保“播放不正常时暂停观看计时/奖励倒计时”
      // 始终复用同一套最新播放判定，而不是只覆盖播放器 error 事件链路。
      if (
        state === HealthState.RECOVERING
        || state === HealthState.STREAM_PENDING
        || state === HealthState.FATAL
      ) {
        const scene = state === HealthState.STREAM_PENDING ? 'waiting' : 'error';
        pausePlaybackRelatedActivities(`health-${state}`, getPlaybackDecision(scene, 5000));
        return;
      }

      if (state === HealthState.HEALTHY || state === HealthState.IDLE) {
        lastPlaybackInterruptionPauseReason = '';
      }
    },
  );

  // ✅ 回放就绪时清理错误弹窗状态（IM PLAYBACK_READY 事件触发 applyPlaybackState 重建播放器，
  // 但不会清理 hasErrorOverlayShown / showPlayerErrorOverlay，需要在此处联动）
  const onPlaybackRefreshed = (): void => {
    hideErrorOverlay();
  };
  globalBus.on(LiveEvents.PLAYBACK_REFRESHED, onPlaybackRefreshed);

  // ✅ 组件卸载时清理所有自身定时器（避免内存泄漏）
  onScopeDispose(() => {
    scopeDisposed = true;
    supersedeActivePlaybackSession('Scope disposed');
    // 统一清理所有恢复/重试/观察状态
    resetAllRecoveryState();
    healthMonitor.destroy();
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
    handlePause: ui.handlePause,
    handleWaiting,
    handleEnded,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleCanPlay,
    handleProgress,
    handleError,
    handleStateChange,
    // ✅ 播放器错误 UI 状态
    showPlayerErrorOverlay: computed(() => playerOverlayMode.value !== 'none'), // 仅 fatal + stream_pending 显示覆盖层，recovering 保持静默
    playerOverlayMode,
    playerErrorMessage: ui.playerErrorMessage,
    isRecovering, // ✅ 播放器恢复中状态（computed 派生自 HealthMonitor）
    isAutoRetrying, // ✅ 致命错误后自动静默重试中（computed 派生自 HealthMonitor）
    showPlayerRefreshButton, // ✅ 仅在自动重试彻底耗尽且错误弹层真正可见时显示手动刷新按钮
    isStreamPending: computed(() => healthMonitor.isStreamPending), // ✅ 推流未就绪轮询中
    handleRefreshPlayer // ✅ 刷新播放器（由 useLiveRoomPage 处理）
  };
}
