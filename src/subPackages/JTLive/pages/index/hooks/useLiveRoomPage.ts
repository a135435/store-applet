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
import { resolvePlayerType, isTrueLiveMode } from '@/subPackages/JTLive/modules/player/utils/resolvePlayerType';
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry';
import { usePlayerErrorHandler } from '@/subPackages/JTLive/modules/player/usePlayerErrorHandler';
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
import { globalBus } from '@/subPackages/JTLive/core/event/bus';
import { LiveEvents } from '@/subPackages/JTLive/core/event/types';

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
  // 注意：scheduleRetry 功能未使用，仅保留去抖和追踪功能
  const playerRetry = usePlayerRetry();

  // ✅ 错误处理器
  const errorHandler = usePlayerErrorHandler({
    isInConfirmPeriod: computed(() => false) // 当前项目未使用推流结束确认期
    // 注意：onShowError 已移除，由 handleError 根据策略自行处理 UI
  });

  // ✅ 播放器组件重建 key（刷新按钮点击时更新，触发 BasePlayer 组件重新挂载）
  const playerKey = ref(0);

  // ✅ 重试计数器（用于 URL 缓存清除，借鉴 RoomPlayer）
  // 每次手动刷新时增加，生成带唯一时间戳的 URL 强制清除播放器缓存
  const retryKey = ref(0);

  // ✅ Recovery 模式状态（播放器非致命错误恢复中）
  // 当 IGNORE/RETRY 策略的错误发生时，进入 recovery 模式：
  // - 显示 loading 等待播放器自恢复
  // - 恢复后自动隐藏 loading
  // - 超时未恢复则升级为错误弹窗
  const isRecovering = ref(false);
  let recoveryTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  const RECOVERY_TIMEOUT_MS = 5000; // recovery超时5s（允许早于session 8s超时，用于更快失败反馈）
  const SESSION_TIMEOUT_MS = 8000; // 会话级播放验证超时（初始化/重试统一）：8 秒
  const IGNORE_OBSERVE_MS = 3000; // IGNORE 静默观察窗口：3 秒无信号再进入 recovery
  const WAITING_OBSERVE_MS = 5000; // waiting 观察窗口：5 秒无恢复信号再升级致命错误
  const RECOVERY_ENTER_DEBOUNCE_MS = 1000; // 防抖：1 秒内不重复进入 recovery
  const SESSION_TIMEOUT_RETRY_MS = 5000; // retry 会话超时（播放器已重建，5s 足够）
  const POST_SESSION_STALL_MS = 5000; // 会话后健康哨兵：5s 无播放信号 = 卡顿

  let ignoreObserveTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let waitingObserveTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let lastRecoveryEnterAt = 0;
  let postSessionHealthTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;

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
  // ✅ video 播放真实推进检测：避免停流后残留 play/timeupdate 误判为已恢复
  const lastVideoCurrentTime = ref(0);
  const videoProgressStreak = ref(0);
  const lastVideoProgressAt = ref(0);

  // ✅ 播放器刷新状态（防止重复点击）
  const isRefreshingPlayer = ref(false);
  // ✅ 错误弹窗已显示标志（显示后忽略后续错误，避免级联触发）
  const hasErrorOverlayShown = ref(false);
  // ✅ 作用域销毁标志（用于中断 handleRefreshPlayer 中的异步轮询）
  let scopeDisposed = false;
  // ✅ 播放会话管理（避免旧会话回调污染新会话）
  let activePlaybackSessionId = 0;
  let playbackSessionTimeout: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  let playbackSessionPoller: ReturnType<typeof globalTimerRegistry.setInterval> | null = null;
  let activePlaybackSessionReject: ((reason: Error) => void) | null = null;
  const isPostSessionMonitoring = ref(false);
  const initSessionArmed = ref(false);
  const initSessionRunning = ref(false);
  const isNetworkAvailable = ref(true);
  let resumePageFlowPromise: Promise<void> | null = null;
  let isRecoveringTrackingFromVideoProgress = false;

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

  function hasRecentVideoProgress(windowMs = 5000): boolean {
    if (lastVideoProgressAt.value <= 0) {
      return false;
    }
    return Date.now() - lastVideoProgressAt.value <= windowMs;
  }

  function hasMeaningfulPlaybackSince(sinceAt: number, windowMs = 5000): boolean {
    if (isLiveMode.value) {
      return lastActiveTime.value > sinceAt || hasRecentPlaybackSignal(windowMs);
    }

    return lastVideoProgressAt.value > sinceAt || hasRecentVideoProgress(windowMs);
  }

  /**
   * 判断播放器是否仍处于“真实活跃”状态
   *
   * @description
   * live-player:
   * - PLAYING 可直接视为活跃
   * - LOADING + 近期信号 视为缓冲中的活跃
   *
   * video:
   * - 不能只看 PLAYING，必须要求近期仍有播放信号
   * - 否则会把停流后残留的 PLAYING 误判为仍在播放
   */
  function isPlaybackActuallyActive(windowMs = 3000): boolean {
    const isPlaying = playerStore.playState === PlayerStatus.PLAYING;
    const isLoading = playerStore.playState === PlayerStatus.LOADING;
    const hasSignal = hasRecentPlaybackSignal(windowMs);

    if (isLiveMode.value) {
      return isPlaying || (isLoading && hasSignal);
    }

    return hasRecentVideoProgress(windowMs) && (isPlaying || isLoading);
  }

  /**
   * 统一处理播放活跃信号（play/timeupdate/canplay）
   *
   * @description
   * - 更新最近活跃时间，用于会话成功判定与恢复超时兜底
   * - 收到有效信号后清理 IGNORE 静默观察计时器
   * - 若当前处于 recovery，按信号类型决定是否退出 recovery
   */
  function onPlaybackSignal(signal: 'play' | 'timeupdate' | 'canplay' | 'loadedmetadata'): void {
    lastActiveTime.value = Date.now();
    clearIgnoreObserveTimer();
    if (isLiveMode.value) {
      clearWaitingObserveTimer();
    }
    // 重置会话后健康哨兵（滑动窗口：每次信号都刷新 5s 监测窗口）
    if (isPostSessionMonitoring.value) {
      startPostSessionHealthWatch();
    }
    if (isRecovering.value) {
      // canplay 可能早于真正播放，仅在已进入 PLAYING 时用其结束恢复
      if ((signal !== 'canplay' && signal !== 'loadedmetadata') || playerStore.playState === PlayerStatus.PLAYING) {
        exitRecoveryMode();
      }
    }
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
   * 清理 IGNORE 静默观察计时器
   */
  function clearIgnoreObserveTimer(): void {
    if (!ignoreObserveTimer) return;
    globalTimerRegistry.clearTimeout(ignoreObserveTimer);
    ignoreObserveTimer = null;
  }

  /**
   * 清理 waiting 停播观察定时器
   */
  function clearWaitingObserveTimer(): void {
    if (!waitingObserveTimer) return;
    globalTimerRegistry.clearTimeout(waitingObserveTimer);
    waitingObserveTimer = null;
  }

  /**
   * 清理会话后健康哨兵定时器
   */
  function clearPostSessionHealthWatch(): void {
    if (postSessionHealthTimer) {
      globalTimerRegistry.clearTimeout(postSessionHealthTimer);
      postSessionHealthTimer = null;
    }
  }

  /**
   * 启动会话后健康哨兵
   *
   * @description
   * 播放会话成功后，持续监测播放活跃信号。若 POST_SESSION_STALL_MS 内
   * 无有效信号（timeupdate/play/canplay），判定为卡顿并进入 recovery 模式。
   * 每次收到播放信号时重置哨兵，形成滑动窗口。
   */
  function startPostSessionHealthWatch(): void {
    clearPostSessionHealthWatch();
    isPostSessionMonitoring.value = true;
    postSessionHealthTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        postSessionHealthTimer = null;
        if (isRecovering.value || hasErrorOverlayShown.value) return;
        // 有近期活跃信号且仍在 PLAYING → 重置哨兵继续监测
        if (hasRecentPlaybackSignal(POST_SESSION_STALL_MS) && playerStore.playState === PlayerStatus.PLAYING) {
          startPostSessionHealthWatch();
          return;
        }
        console.warn('[useLiveRoomPage] 会话后健康哨兵: 无播放信号，进入恢复');
        enterRecoveryMode('post_session_stall');
      },
      POST_SESSION_STALL_MS,
      'PostSessionHealth-Timeout'
    );
  }

  // IGNORE：先静默观察，3 秒无播放信号再进入 recovery（避免 loading 闪烁）
  /**
   * 启动 IGNORE 错误的静默观察窗口
   *
   * @description
   * IGNORE 不立即显示 loading，先观察 3s；若期间无播放信号，再升级进入 recovery。
   */
  function scheduleIgnoreObserve(): void {
    clearIgnoreObserveTimer();
    const observeStartAt = Date.now();
    ignoreObserveTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        if (hasErrorOverlayShown.value || isRecovering.value) return;
        // 观察窗口内有真实播放信号，直接忽略
        if (lastActiveTime.value > observeStartAt || hasRecentPlaybackSignal(2000)) {
          return;
        }
        enterRecoveryMode('error_ignore_escalated');
      },
      IGNORE_OBSERVE_MS,
      'IgnoreObserve-Timeout'
    );
  }

  /**
   * 启动 waiting 停播观察窗口
   *
   * @description
   * 小程序 video 的 waiting 只表示进入缓冲，不能直接视为错误。
   * 这里仅把它作为“可能停播/断流”的观察起点：
   * - 5 秒内如果重新收到播放活跃信号，则视为正常缓冲，直接取消观察
   * - 5 秒后仍无恢复信号，才升级为致命错误弹窗
   */
  function startWaitingObserve(): void {
    clearWaitingObserveTimer();
    const observeStartAt = Date.now();
    waitingObserveTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        waitingObserveTimer = null;
        if (hasErrorOverlayShown.value || isRecovering.value) return;
        if (hasMeaningfulPlaybackSince(observeStartAt, 2000)) {
          return;
        }
        console.warn('[useLiveRoomPage] waiting 观察超时，升级为错误弹窗');
        showErrorOverlayAndPausePlayer();
      },
      WAITING_OBSERVE_MS,
      'WaitingObserve-Timeout'
    );
  }

  /**
   * 进入恢复模式
   *
   * @description
   * 当播放器出现可恢复错误（RETRY）时，显示 loading 等待自动恢复：
   * - 显示 "正在恢复播放..." loading
   * - 启动超时定时器，超时后升级为错误弹窗
   * - 防重入：已在恢复模式时跳过
   * - 保护：若当前已在播放，则不进入恢复模式（避免误判）
   */
  function enterRecoveryMode(
    trigger: 'waiting' | 'error_retry' | 'error_ignore_escalated' | 'post_session_stall' = 'error_retry'
  ): void {
    if (isRecovering.value) return;
    if (trigger !== 'post_session_stall' && (playerStore.playState as PlayerStatus) === PlayerStatus.PLAYING) {
      return;
    }
    const now = Date.now();
    if (now - lastRecoveryEnterAt < RECOVERY_ENTER_DEBOUNCE_MS) {
      return;
    }
    lastRecoveryEnterAt = now;

    isRecovering.value = true;
    clearIgnoreObserveTimer();
    // 使用播放器级 overlay 标志，不调用 uni.showLoading（避免阻塞整个界面干扰播放器恢复）

    // 超时后升级为错误弹窗
    if (recoveryTimer) {
      globalTimerRegistry.clearTimeout(recoveryTimer);
    }
    recoveryTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        if (!isRecovering.value) return;
        // 兜底：超时触发前再次确认是否仍在活跃状态
        // PLAYING = 正在播放（一定活跃）；LOADING + 近期信号 = 短暂缓冲（活跃）
        // LOADING 无信号 / 其他状态 = 卡死或已停止，允许弹致命
        if (isPlaybackActuallyActive(3000)) {
          exitRecoveryMode();
          return;
        }
        console.warn('[useLiveRoomPage] recovery 超时，升级为错误弹窗', { trigger });
        exitRecoveryMode();
        showErrorOverlayAndPausePlayer();
      },
      RECOVERY_TIMEOUT_MS,
      'RecoveryMode-Timeout'
    );
  }

  /**
   * 退出恢复模式
   *
   * @description
   * 播放器恢复正常播放时调用：
   * - 隐藏 loading
   * - 清除超时定时器
   * - 重置恢复状态
   */
  function exitRecoveryMode(): void {
    if (!isRecovering.value) return;

    isRecovering.value = false;
    clearIgnoreObserveTimer();

    if (recoveryTimer) {
      globalTimerRegistry.clearTimeout(recoveryTimer);
      recoveryTimer = null;
    }
    // 不再调用 PlatformAdapter.hideLoading()，改由播放器级 overlay 自动响应 isRecovering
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
  function hideErrorOverlay(options?: { releaseInterruption?: boolean }): void {
    clearWaitingObserveTimer();
    if (!hasErrorOverlayShown.value) return;
    hasErrorOverlayShown.value = false;
    videoProgressStreak.value = 0;
    lastVideoProgressAt.value = 0;
    ui.hidePlayerError();
    exitRecoveryMode();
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
   * 核心修复：显示错误弹窗时，同时暂停播放器，防止播放器继续运行并触发级联错误。
   *
   * 流程：
   * 1. 设置错误弹窗已显示标志（忽略后续错误）
   * 2. 检查播放器状态（避免 play/pause 冲突）
   * 3. 仅在 PLAYING 状态下暂停播放器
   * 4. 显示错误弹层
   */
  async function showErrorOverlayAndPausePlayer(): Promise<void> {
    clearIgnoreObserveTimer();
    clearWaitingObserveTimer();
    videoProgressStreak.value = 0;
    lastVideoProgressAt.value = 0;
    // 清理会话后健康哨兵
    clearPostSessionHealthWatch();
    isPostSessionMonitoring.value = false;

    // ⭐ 安全检查：播放器实际活跃时不显示错误弹窗
    // PLAYING = 正在播放（一定活跃）；LOADING + 近期信号 = 短暂缓冲
    // LOADING 无信号 = 卡死加载中，不算活跃，允许弹致命错误
    // 注意：此检查必须在 handlePlayerErrorForWatchSession 之前，
    // 确保播放器活跃时既不停止计时也不显示弹窗，避免并发调用导致部分副作用执行。
    if (isPlaybackActuallyActive(3000)) {
      console.warn('[useLiveRoomPage] showErrorOverlay 跳过: 播放器活跃中', {
        playState: playerStore.playState,
        lastActiveAge: Date.now() - lastActiveTime.value
      });
      return;
    }

    // 将播放器致命错误纳入统一中断源管理，避免与 onHide/network/audio 的暂停逻辑分叉。
    pausePageActivities('player-error');

    // ⭐ 1. 设置错误弹窗已显示标志（后续错误将被忽略）
    hasErrorOverlayShown.value = true;

    // ⭐ 2. 检查播放器状态（避免 play/pause 冲突）
    // 仅在 PLAYING 状态下暂停，LOADING/IDLE/ERROR/PAUSED 状态无需暂停
    const currentPlayState = playerStore.playState as PlayerStatus;
    const shouldPause = currentPlayState === PlayerStatus.PLAYING;

    // ⭐ 3. 仅在 PLAYING 状态下暂停播放器（停止播放，防止级联错误）
    if (shouldPause) {
      try {
        await playerBridge.pause();
      } catch (err) {
        // 捕获 AbortError（play 被中断），这是预期行为，不需要警告
        const errMsg = String(err);
        if (errMsg.includes('AbortError') || errMsg.includes('interrupted')) {
        } else {
          console.warn('[useLiveRoomPage] 暂停播放器失败:', err);
        }
        // 即使暂停失败，也继续显示错误弹层
      }
    }

    // ✅ 5. 停止观看计时（防止错误暂停时计时继续导致观看时长偏大）
    // 【修复】添加 fatal: true 标记，确保 WatchSessionEngine 识别为致命错误并暂停计时
    handlePlayerErrorForWatchSession({ code: 'FATAL', message: '播放器致命错误，显示错误弹窗', fatal: true });

    // ⭐ 6. 显示错误弹层
    ui.showPlayerError();
  }

  // ✅ 会话级播放验证器（初始化/重试共用）
  // 成功条件：PLAYING 且存在近期播放活跃信号（避免 play() 伪成功）
  function startPlaybackSession(scene: 'init' | 'retry'): Promise<void> {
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

      if (scene === 'retry') {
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

          // 安全检查：超时时再次确认播放器是否实际活跃
          // PLAYING = 正在播放；LOADING + 近期信号 = 短暂缓冲中；其他 = 失败
          if (isPlaybackActuallyActive(3000)) {
            console.warn('[PlaybackSession] session_timeout_but_playing', {
              sessionId,
              scene,
              playState: playerStore.playState,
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

          if (isPlaybackActuallyActive(2000)) {
            clearPlaybackSessionTimers();
            activePlaybackSessionReject = null;
            console.warn('[PlaybackSession] session_success', {
              sessionId,
              scene,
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
        // 会话成功后启动健康哨兵，监测卡顿/断流
        startPostSessionHealthWatch();
      })
      .catch((err) => {
        initSessionArmed.value = false;
        if (hasErrorOverlayShown.value) return;
        console.warn('[useLiveRoomPage] init 播放会话失败:', err);
        exitRecoveryMode();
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
    if (liveCourseDetailReactive.playType !== 0) {
      return 0;
    }

    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0));
    const playStartTime = liveCourseDetailReactive.playStartTime;

    // ✅ 循环模式第一段：从课程开始时间计算进度（录播/伪直播专属，直播回放 playType=1 不走此分支）
    if (liveRoomConfigReactive.isStreamCycleMode && isInFirstChunk() && playStartTime && duration > 0) {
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

  watch(
    playerSourceKey,
    () => {
      pendingResumeSeekSeconds.value = resolvePlayerResumeSeconds();
      appliedResumeSeekKey.value = '';
    },
    { immediate: true }
  );

  watch(
    () => initStatus.value,
    (status) => {
      if (status === 'loading') {
        initSessionArmed.value = true;
        initSessionRunning.value = false;
      } else if (status === 'error') {
        initSessionArmed.value = false;
        initSessionRunning.value = false;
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
      hideErrorOverlay();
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
        clearWaitingObserveTimer();
      }
      lastVideoCurrentTime.value = currentTime;
    }

    if (hasVideoProgress) {
      // 真机电话返回场景下，video 可能“已续播但没发 play”，这里用进度推进做自愈恢复。
      void recoverTrackingFromVideoProgress();
    }

    // video 仅在 currentTime 连续推进时才视为真正恢复，避免停流后残留 timeupdate 误关错误态。
    // live-player 仍保持原有基于 timeupdate/state 的恢复判定。
    if (
      hasErrorOverlayShown.value &&
      (isLiveMode.value
        ? isRecovering.value || (playerStore.playState as PlayerStatus) === PlayerStatus.PLAYING
        : videoProgressStreak.value >= 2 &&
          (isRecovering.value || (playerStore.playState as PlayerStatus) === PlayerStatus.PLAYING))
    ) {
      hideErrorOverlay();
    }

    // ✅ 真直播模式跳过后续 timeupdate 事件处理（由 tick() 主定时器驱动）
    // 避免 250ms 高频调用对性能的影响
    if (isLiveMode.value) {
      return;
    }

    ui.handleTimeUpdate(event);
    features.handlePlaybackWarmup(currentTime);
  }

  function handlePlay() {
    onPlaybackSignal('play');
    ui.handlePlay();
    // video 的 play 不能单独视为恢复成功，避免停流后残留 play 误关错误态。
    if (isLiveMode.value) {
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
    startWaitingObserve();
  }

  /**
   * 错误策略执行入口（单一出口）
   *
   * @description
   * 将 errorHandler 的分类结果映射到具体动作，避免 handleError 中出现多处分支和重复副作用。
   */
  function applyErrorStrategy(result: { strategy: string; userMessage?: string }, error: any): void {
    switch (result.strategy) {
      case errorHandler.ErrorHandlingStrategy.IGNORE:
        // IGNORE：先静默观察，3 秒无信号再升级 recovery
        scheduleIgnoreObserve();
        return;

      case errorHandler.ErrorHandlingStrategy.SHIELD:
        // SHIELD：屏蔽期内直接忽略
        return;

      case errorHandler.ErrorHandlingStrategy.RETRY:
        // RETRY：立即进入恢复监督
        enterRecoveryMode('error_retry');
        return;

      case errorHandler.ErrorHandlingStrategy.FORCE_RELOAD:
        // FORCE_RELOAD：需要用户可见错误与手动刷新
        console.warn('[useLiveRoomPage] 强制刷新错误（FORCE_RELOAD），显示错误弹层:', error.errMsg || error.message);
        exitRecoveryMode();
        showErrorOverlayAndPausePlayer();
        return;

      case errorHandler.ErrorHandlingStrategy.FATAL:
        // FATAL：直接致命弹层
        console.warn('[useLiveRoomPage] 致命错误（FATAL），显示错误弹层:', result.userMessage);
        exitRecoveryMode();
        showErrorOverlayAndPausePlayer();
        return;

      default:
        // 未知策略保守处理为致命
        console.warn('[useLiveRoomPage] 未知错误策略，降级为致命处理:', result.strategy);
        exitRecoveryMode();
        showErrorOverlayAndPausePlayer();
    }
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

    // 4. 通知观看时长系统播放器错误
    handlePlayerErrorForWatchSession(error);

    // 5. 使用 errorHandler 分类错误
    const result = errorHandler.handleError(error);

    // 6. 单一入口执行策略转移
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
    if (isRefreshingPlayer.value) {
      console.warn('[useLiveRoomPage] 刷新播放正在进行中，忽略重复点击');
      return;
    }

    isRefreshingPlayer.value = true;

    // ⭐ 快速路径：播放器实际仍在活跃播放中（自动恢复），无需重建
    // 只关闭错误弹窗 + 恢复计时，跳过昂贵的组件销毁重建流程
    if (isPlaybackActuallyActive(3000)) {
      console.warn('[useLiveRoomPage] 快速路径: 播放器活跃中，跳过重建', {
        playState: playerStore.playState,
        lastActiveAge: Date.now() - lastActiveTime.value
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
      startPostSessionHealthWatch();
      return;
    }

    clearIgnoreObserveTimer();
    clearWaitingObserveTimer();
    // 重置 initSessionArmed，防止重试过程中旧 init 会话误触发
    initSessionArmed.value = false;
    // 清理会话后健康哨兵
    clearPostSessionHealthWatch();
    isPostSessionMonitoring.value = false;
    // 退出 recovery 模式（清除 recovery 的 loading 和定时器）
    exitRecoveryMode();
    // ✅ 显示 loading 提示（使用明确文字，让用户知道正在重试）
    PlatformAdapter.showLoading('正在重试...', true);
    // 1. 统一关闭错误弹层（联动重置 hasErrorOverlayShown + showPlayerErrorOverlay + playerStore 错误状态）
    hideErrorOverlay({ releaseInterruption: false });

    // ⭐ 重置所有状态
    playerRetry.resetAll();
    lastActiveTime.value = 0;
    lastVideoCurrentTime.value = 0;
    videoProgressStreak.value = 0;
    lastVideoProgressAt.value = 0;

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
      let attempt = 0;
      // 注意：playerBridge 可能没有 isInitialized 属性，使用 playerStore 代替
      while (!playerStore.initialized && attempt < 10 && !scopeDisposed) {
        console.warn(`[useLiveRoomPage] 播放器未初始化，等待 (${attempt + 1}/10)...`);
        await new Promise((resolve) => setTimeout(resolve, 200));
        attempt++;
      }

      // 作用域已销毁，中止后续操作
      if (scopeDisposed) {
        hideLoading();
        return;
      }

      if (!playerStore.initialized) {
        console.error('[useLiveRoomPage] 播放器初始化超时');
        // ⭐ 初始化超时，尝试直接 play
      }

      // ✅ 预确认状态：在 play() 之前调用，让后续 play 事件不会被忽略
      // 【问题修复】onPlayerError 会 unconfirmStatus，导致 play 事件被忽略
      prepareRetryForWatchSession();

      // 6. 统一播放会话验证（8秒超时，成功条件=真实播放信号）
      await startPlaybackSession('retry');

      // ⭐ 验证成功：重置 retryKey（下次重试重新计数）
      retryKey.value = 0;

      // ⭐ 通知观看时长系统恢复计时（确认状态 + 恢复 TRACKING）
      await handlePlayerRetrySuccessForWatchSession();

      // 会话成功后启动健康哨兵，监测后续卡顿/断流
      startPostSessionHealthWatch();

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
    clearIgnoreObserveTimer();
    clearWaitingObserveTimer();
    clearPostSessionHealthWatch();
    isPostSessionMonitoring.value = false;
    if (recoveryTimer) {
      globalTimerRegistry.clearTimeout(recoveryTimer);
      recoveryTimer = null;
    }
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
    handleError,
    handleStateChange,
    // ✅ 播放器错误 UI 状态
    showPlayerErrorOverlay: ui.showPlayerErrorOverlay,
    playerErrorMessage: ui.playerErrorMessage,
    isRecovering, // ✅ 播放器恢复中状态（供 UI 层显示 player-level loading overlay）
    handleRefreshPlayer // ✅ 刷新播放器（由 useLiveRoomPage 处理）
  };
}
