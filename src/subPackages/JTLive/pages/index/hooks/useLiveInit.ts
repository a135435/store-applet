/**
 * @module pages/index/hooks/useLiveInit
 * @description 直播间初始化 Hook - 统一管理直播间初始化流程
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 统一管理直播间的初始化流程，包括获取系统变量、解析参数、获取直播详情、
 * 初始化播放器和IM、进入/退出直播间。主链路顺序严格编排，确保初始化顺序正确。
 *
 * @features
 * - 主链路编排：登录校验 → 系统变量 → 参数解析 → 直播详情 → 策略分发
 * - 初始化策略：initLiveStream(真直播) / initLivePlayback(直播回放) / initRecorded(录播预留)
 * - 回放切换：applyPlaybackState 公共状态切换 / handlePlaybackReady IM 事件触发
 * - 状态管理：initStatus/errorMessage/courseStatus/businessMessage
 * - 进度恢复：setupWatchProgress 恢复观看进度
 * - 课程结束：markCourseEnded/switchToLivePlayback 回放切换
 * - 评论发送：sendComment 统一处理评论发送逻辑
 * - 页面生命周期：pauseForPageHide/resumeForPageShow 处理页面切换
 * - 定时器管理：在线人数轮询/课程结束定时器
 *
 * @returns
 * - initStatus: 初始化状态（idle/loading/success/error）
 * - errorMessage: 错误信息
 * - liveInfo: 直播信息
 * - courseStatus: 课程状态
 * - initialize: 执行初始化
 * - cleanup: 清理资源
 * - sendComment: 发送评论
 * - playerBridge: 播放器桥接
 */

import { onBeforeUnmount, ref, type Ref } from 'vue';
import { storeToRefs } from 'pinia';
import { RouteName } from '@/routes/enums/routeNameEnum';
import { redirectTo } from '@/routes/utils/navigateUtils';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { useIMConnect } from './useIMConnect';
import { usePlayerControl } from './usePlayerControl';
import { useLiveBootstrap, getJTLiveStatusMessage } from './useLiveBootstrap';
import { useLiveWatchSession } from './useLiveWatchSession';
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry';
import { useEventBus } from '@/subPackages/JTLive/core/event/bus';
import { LiveEvents, RoomEvents } from '@/subPackages/JTLive/core/event/types';
import { globalTimerRegistry, type IntervalId, type TimerId, TimerNamespace } from '@/subPackages/JTLive/core/utils';
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration';
import { usePermission } from '@/subPackages/JTLive/hooks/usePermission';
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment';
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store';
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types';
import { TimerManager } from '@/subPackages/JTLive/modules/room/timer';
import { enterOrExitLive, getOnlineMemberNum, type LiveInfo } from '@/subPackages/JTLive/services/api/live';
import { CourseStatusEnum, isPlayableCourseStatus } from '@/subPackages/JTLive/types/course';
import type { JTLiveCourseDetail } from '@/subPackages/JTLive/types/room';
import type { ExternalResumeCheckResult, ResumeCheckScene } from '@/subPackages/JTLive/modules/watch';
import { reportRoomEvent, reportInitFail } from '@/subPackages/JTLive/modules/player/liveMonitor';
import { setAegisUserId } from '@/utils/monitor';

export type InitStatus = 'idle' | 'loading' | 'success' | 'error';

export interface UseLiveInitOptions {
  /** 页面层注入的统一播放恢复判定 */
  getWatchExternalResumeCheckResult?: ((scene: ResumeCheckScene) => ExternalResumeCheckResult | null | undefined) | null;

  /**
   * ✅ v2.2.1 新增：首播确认状态（用于 playState watcher 检查）
   * @description
   * 防止播放器短暂进入 PLAYING 就触发计时，需要等待首播确认后再启动。
   */
  hasConfirmedPlaybackOnce?: Ref<boolean>;

  /**
   * ✅ 防挂机弹窗展示中阻塞观看计时拉起（透传给 useLiveWatchSession，实时读取）
   * @description
   * 防挂机弹窗展示期间，播放被外部恢复（切后台回前台拉流自恢复等）时，
   * play 事件不得把 Engine 拉回 TRACKING；确认后由页面层统一恢复。
   */
  isPlaybackBlockedByPopup?: () => boolean | null | undefined;
}

// ==================== 常量与工具函数 ====================

const MAX_TIMEOUT_DELAY = 2147483647;

/**
 * 初始化总超时（毫秒）
 *
 * @description
 * 真机弱网下 IM SDK login/joinGroup 等操作可能永久挂起，
 * 超过此时长后强制走 error 流程，确保 initStatus 不会永远卡在 loading。
 *
 * 取值 20s：IM 超时 10s + enterOrExitLive 等后续请求余量。
 */
const INIT_TOTAL_TIMEOUT_MS = 20 * 1000;

/**
 * 恢复状态确认阈值（毫秒）
 *
 * @description
 * 暂离时间超过此值时，需要刷新课程状态确认是否可播放。
 *
 * @remarks
 * **取值依据（5000ms）：**
 * 1. **用户感知阈值**：暂离 5 秒内用户通常认为是"短暂离开"（如看通知、回复消息），
 *    课程状态不太可能发生重大变化（如直播结束、切换回放等）
 * 2. **网络延迟容忍**：API 请求约 200-500ms，状态刷新不会造成明显卡顿
 * 3. **风险边界**：超过 5 秒的暂离可能涉及：
 *    - 直播结束 → 需要切换回放或显示结束态
 *    - 课程暂停/恢复 → 需要更新播放状态
 *    - 主播离线 → 需要提示用户等待
 *
 * **与 livecore-lite 对齐**：该阈值已在 livecore-lite 中验证有效，保持一致性。
 *
 * @see livecore-lite - RecoveryManager.RECOVERY_REFRESH_THRESHOLD_MS
 */
const RECOVERY_REFRESH_THRESHOLD_MS = 5 * 1000;

function toTimestamp(value: string) {
  const timestamp = new Date(value.replace(' ', 'T')).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

// redirectTo 成功后当前页面会被替换，这里用一个永不 resolve 的 Promise 中断后续初始化流程。
function waitForRedirect(): Promise<never> {
  return new Promise(() => {});
}

export function useLiveInit(options: UseLiveInitOptions = {}) {
  const { getWatchExternalResumeCheckResult, hasConfirmedPlaybackOnce, isPlaybackBlockedByPopup } = options;
  const socialUserStore = useUserStoreWithoutSetup();
  const { initIM, disconnectIM, restoreIMForPageShow, sendComment: sendIMComment } = useIMConnect();
  const { initPlayer, reset: resetPlayer, playerBridge } = usePlayerControl();
  const { isLoggedIn, canInteract } = usePermission();
  const eventBus = useEventBus();
  const commentStore = useCommentStore();
  const playerStore = usePlayerStore();
  const playerStoreRefs = storeToRefs(playerStore);
  const playerRetry = usePlayerRetry();
  const timerManager = TimerManager.getInstance();
  const { getDateAfterCalibration } = useLocalTimeCalibration();
  const {
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    initSystemVar,
    resolveInitParams,
    loadLiveDetail,
    refreshCourseStatus,
    refreshLiveDetailForPlayback,
    resetBootstrapState
  } = useLiveBootstrap();
  const {
    watchedSeconds,
    isMediaCompleted,
    isTracking,
    setup: setupWatchSession,
    handlePlay: handleProgressPlay,
    handlePause: handleProgressPause,
    handleEnded: handleProgressEnded,
    handleTimeUpdate: handleProgressTimeUpdate,
    flush: flushWatchSession,
    drainReportQueue: drainWatchReportQueue,
    cleanup: cleanupWatchSession,
    reset: resetWatchSession,
    isCourseAlreadyEnded,
    pauseForPageHide: pauseWatchSessionForPageHide,
    resumeForPageShow: resumeWatchSessionForPageShow,
    onPlayerError: handlePlayerErrorForWatchSession,
    pauseForPlaybackInterruption: pauseWatchSessionForPlaybackInterruption,
    onPlayerRetrySuccess: handlePlayerRetrySuccessForWatchSession,
    prepareRetry: prepareRetryForWatchSession,
    rewardReady
  } = useLiveWatchSession({
    playerStore: {
      playState: playerStoreRefs.playState,
      isPlaying: playerStoreRefs.isPlaying,
      hasError: playerStoreRefs.hasError,
      error: playerStoreRefs.error
    },
    getExternalResumeCheckResult: getWatchExternalResumeCheckResult,
    hasConfirmedPlaybackOnce: hasConfirmedPlaybackOnce, // ✅ v2.2.1 新增：首播确认检查
    isPlaybackBlockedByPopup, // ✅ 防挂机弹窗展示中阻塞 TRACKING 拉起
    debug: false
  });

  const initStatus = ref<InitStatus>('idle');
  const errorMessage = ref<string | null>(null);
  const liveInfo = ref<LiveInfo | null>(null);
  const onlineCount = ref(0);
  const lastCommentTimestamp = ref(0);
  const courseStatus = ref<CourseStatusEnum>(CourseStatusEnum.idle);
  const businessMessage = ref('');
  const isCourseEnded = ref(false);
  let cleanupPromise: Promise<void> | null = null;
  let hasEnteredRoom = false;
  let liveRoomEnteredAt = 0;
  // 直播断流、播放结束、播放器 error 都可能命中回放兜底，只允许切一次避免重复重建播放器。
  let hasSwitchedToLivePlayback = false;
  // 同步锁：防止 handlePlaybackReady 并发执行（IM 可能快速发送多条回放通知）
  let isPlaybackSwitching = false;
  // 初始化时 resolveInitParams 解析出的 state，用于恢复时以相同标识调用 API
  // 当入口是 web course state 时，liveInfo.liveId 是后端返回的真实课程 ID，
  // 但 API 需要用原始 state 调用才能得到正确结果
  let resolvedInitState = '';
  // ✅ 借鉴 livecore-lite：暂离时间戳（用于恢复时判断是否需要刷新状态）
  let backgroundTimestamp: number | null = null;
  let initAttemptId = 0;

  function getInitDebugMeta() {
    return {
      initAttemptId,
      liveId: String(liveInfo.value?.liveId || ''),
      courseTplId: String(liveInfo.value?.courseTplId || ''),
      imGroupId: String(liveInfo.value?.imGroupId || ''),
      courseStatus: courseStatus.value,
      initStatus: initStatus.value,
      hasEnteredRoom,
      resolvedInitState,
    };
  }

  // 直达 JTLive index 且登录态失效时，优先复用当前入口携带的 state，其次再回退到与当前 liveId 对得上的缓存 state。
  function resolveLoginEntryState(
    liveId: string,
    extraParams?: {
      courseTplId?: string;
      imGroupId?: string;
      endTime?: string;
      state?: string;
    }
  ) {
    const explicitState = String(extraParams?.state || '').trim();
    if (explicitState) {
      return explicitState;
    }

    const cachedCourseId = String(socialUserStore.officialState?.courseDto?.id || '').trim();
    const currentLiveId = String(liveId || '').trim();
    const canUseCachedState = !currentLiveId || !cachedCourseId || cachedCourseId === currentLiveId;
    if (!canUseCachedState) {
      return '';
    }

    return String(socialUserStore.officialState?.state || socialUserStore.miniProgramState || '').trim();
  }

  // 未登录但还能确定入口 state 时，统一回到 JTLiveCheck 补登录，避免 index 页直接初始化失败。
  async function redirectToLoginCheck(entryState: string) {
    if (!entryState) {
      return false;
    }

    initStatus.value = 'idle';
    errorMessage.value = null;
    hideInitLoading();

    await redirectTo({
      url: RouteName.JTLiveCheck,
      props: { state: entryState }
    });

    return true;
  }

  function handleUserKickedOut(event?: { content?: string }) {
    businessMessage.value = event?.content || '您已被移出当前直播间';
    courseStatus.value = CourseStatusEnum.kickoff;
    void disconnectIM();
  }

  // ==================== 回放状态切换（公共） ====================

  /**
   * 公共回放状态切换逻辑。
   *
   * @description
   * 被 switchToLivePlayback（课程结束触发）和 handlePlaybackReady（IM 事件触发）共用。
   * 统一处理：状态标记、定时器停止、reactive 赋值、播放器重建、事件通知。
   *
   * 注意：不操作 IM 和观看进度，事件切换时保持两者继续运行。
   *
   * 支持回放 URL 更新：当已处于回放模式但收到不同 URL 时（如转码后的回放地址），
   * 允许重新切换；同一 URL 不重复触发。
   */
  function applyPlaybackState(playbackUrl: string) {
    if (hasSwitchedToLivePlayback && liveCourseDetailReactive.mediaSrc === playbackUrl) {
      return false;
    }

    // 统一入口：标记回放切换已完成，防止 switchToLivePlayback / handlePlaybackReady 重复触发
    hasSwitchedToLivePlayback = true;
    isPlaybackSwitching = false;
    isCourseEnded.value = false;
    businessMessage.value = '';
    stopCourseEndTimer();
    playerStore.setError(null);
    // 恢复 Engine 状态确认，确保回放播放器 play 事件能正确恢复计时
    // 修复：直播停止→播放器错误→IM回放切换时，因 statusConfirmed=false 导致 play 事件被忽略，
    // Engine 停留 PAUSED，观看计时/红包/完播倒计时不恢复
    prepareRetryForWatchSession();

    liveCourseDetailReactive.status = CourseStatusEnum.success;
    // 同步 ref，确保 useLiveRoomFeatures（红包/优惠券等子 hook）读到正确的课程状态
    courseStatus.value = CourseStatusEnum.success;
    liveCourseDetailReactive.mediaSrc = playbackUrl;
    liveRoomConfigReactive.isStreamCycleMode = true;

    initPlayer(playbackUrl);

    // 通知商品、优惠券等 hooks（当前通过 watch 响应式字段被动触发，
    // 此事件预留为未来需要主动 reload 的场景）
    eventBus.emit(LiveEvents.PLAYBACK_REFRESHED);
    return true;
  }

  // ==================== IM 事件处理 ====================

  /**
   * 收到 IM 回放就绪事件（直播 → 直播回放，或回放 URL 更新）。
   *
   * @description
   * 与初始化阶段 initLivePlayback 的区别：
   * - 需要调用 refreshLiveDetailForPlayback 刷新接口数据
   * - 不重新初始化 IM（保持当前连接）
   * - 不重置观看进度（保持当前计时）
   * - 优惠券/商品通过 watch hasLivePlayback/playType 变化自动 reload
   *
   * 支持回放中 URL 更新：直播结束后先生成原始回放，约 3 分钟后生成转码回放，
   * IM 再次推送 PLAYBACK_READY 事件，此时需要切换到新的转码地址。
   */
  async function handlePlaybackReady(event?: { playbackUrl?: string }) {
    const playbackUrl = String(event?.playbackUrl || '').trim();
    if (!playbackUrl || isPlaybackSwitching) {
      return;
    }

    isPlaybackSwitching = true;
    // 防止 switchToLivePlayback 在异步等待期间并发触发，
    // 但不在最终 applyPlaybackState 成功前设置 hasSwitchedToLivePlayback，
    // 以确保降级路径仍可生效。

    liveCourseDetailReactive.hasLivePlayback = 1;
    liveCourseDetailReactive.livePlaybackUrl = playbackUrl;

    try {
      showInitLoading();
      // ✅ 优先使用初始化时保存的 state（web course state），确保红包/优惠券数据一致
      // 如果没有 state，才使用课程 ID
      const courseIdOrState = resolvedInitState || liveCourseDetailReactive.id;
      if (courseIdOrState) {
        await refreshLiveDetailForPlayback(courseIdOrState, playbackUrl);
      }
      // refreshLiveDetailForPlayback 仅刷新业务数据（课程信息、房间配置等），
      // 播放状态切换由下方 applyPlaybackState 统一处理。
    } catch (error) {
      console.error('[useLiveInit] 刷新课程详情失败，降级走轻量切换:', error);
    } finally {
      hideInitLoading();
      // 无论是否已处于回放模式，都需要在异步操作完成后释放并发锁。
      // applyPlaybackState 内部也会重置 isPlaybackSwitching，此处作为兜底确保锁不泄漏。
      isPlaybackSwitching = false;
    }

    applyPlaybackState(playbackUrl);
  }

  eventBus.on(RoomEvents.USER_KICKED_OUT, handleUserKickedOut);
  eventBus.on(LiveEvents.PLAYBACK_READY, handlePlaybackReady);

  function showInitLoading() {
    uni.showLoading({
      title: '加载中',
      mask: true
    });
  }

  function hideInitLoading() {
    uni.hideLoading();
  }

  function resetPageState() {
    liveInfo.value = null;
    onlineCount.value = 0;
    lastCommentTimestamp.value = 0;
    courseStatus.value = CourseStatusEnum.idle;
    businessMessage.value = '';
    isCourseEnded.value = false;
    hasEnteredRoom = false;
    hasSwitchedToLivePlayback = false;
    isPlaybackSwitching = false;
    resolvedInitState = '';
    resetBootstrapState();
  }

  function switchToLivePlayback() {
    const playbackUrl = String(liveCourseDetailReactive.livePlaybackUrl || '').trim();
    if (
      hasSwitchedToLivePlayback ||
      isPlaybackSwitching ||
      liveCourseDetailReactive.playType !== 1 ||
      liveCourseDetailReactive.hasLivePlayback !== 1 ||
      !playbackUrl
    ) {
      return false;
    }

    isPlaybackSwitching = true;

    // 课程结束触发回放切换，复用公共状态逻辑
    return applyPlaybackState(playbackUrl);
  }

  function isPlaybackSwitchingToLivePlayback() {
    return isPlaybackSwitching;
  }

  function stopRoomTimers() {
    stopOnlineCountPolling();
    stopCourseEndTimer();
    timerManager.stopAll();
  }

  async function resetRuntimeStateAfterInitFailure() {
    console.warn('[useLiveInit] 初始化失败，开始回收页面运行时状态', getInitDebugMeta());
    stopRoomTimers();
    await disconnectIM();
    resetPlayer();
    resetWatchSession();

    // 初始化失败时补发退出埋点，避免进入记录孤留
    if (hasEnteredRoom && liveInfo.value) {
      enterOrExitLive({
        courseTplId: liveInfo.value.courseTplId,
        entryOrExit: 0,
        isCloudStream: liveCourseDetailReactive.isCloudStream
      }).catch((error) => {
        console.error('[useLiveInit] 初始化失败后退出直播间埋点发送失败:', error);
      });
    }

    resetPageState();
    console.log('[useLiveInit] 初始化失败后的运行时状态回收完成', getInitDebugMeta());
  }

  /**
   * 页面恢复处理（串行管线）
   *
   * @description
   * 串行恢复管线，确保各阶段严格有序执行：
   *
   * **管线流程：**
   * ① 暂离时间判断 → 预刷新（仅长暂离）
   * ② 观看会话恢复（await，复用预刷新结果，不重复调 API）
   * ③ 课程结束定时器（条件化，课程已结束则不启动）
   * ④ IM 连接恢复
   *
   * **优化点：**
   * - 长暂离（>5s）：仅调一次 API，结果在外层和 Orchestrator 间共享
   * - 短暂离（<5s）：不调 API，信任本地状态
   * - resumeWatchSessionForPageShow 正确 await，消除竞态
   * - startCourseEndTimer 条件化，课程已结束时不启动
   *
   * @version 2.0.0
   */
  async function handlePageShow(): Promise<{ prefetchedStatus?: CourseStatusEnum; courseEnded?: boolean }> {
    // ✅ 借鉴 livecore-lite：暂离时间判断
    const awayMs = backgroundTimestamp ? Date.now() - backgroundTimestamp : Infinity;
    backgroundTimestamp = null;

    // ① 长暂离时预刷新课程状态（一次 API 调用，结果传递给 Orchestrator 复用）
    let prefetchedStatus: CourseStatusEnum | undefined;

    if (awayMs > RECOVERY_REFRESH_THRESHOLD_MS && liveInfo.value?.liveId) {
      try {
        prefetchedStatus = await refreshCourseStatus(liveInfo.value.liveId, resolvedInitState);

        // 同步业务状态（courseStatus / businessMessage）
        if (prefetchedStatus !== courseStatus.value) {
          courseStatus.value = prefetchedStatus;
          businessMessage.value = getJTLiveStatusMessage(prefetchedStatus, liveCourseDetailReactive);
        }

        // 课程结束状态同步
        if (isCourseAlreadyEnded() && !isCourseEnded.value) {
          isCourseEnded.value = true;
        }

        // 非正常状态（无权限、已拉黑、被踢出等）停止播放器
        if (!isPlayableCourseStatus(prefetchedStatus) || isCourseEnded.value) {
          console.log('[useLiveInit] 页面恢复：状态异常，停止播放器', {
            prefetchedStatus,
            isCourseEnded: isCourseEnded.value,
            isAlreadyEnded: isCourseAlreadyEnded(),
          });
          if (playerBridge) {
            playerBridge.stop().catch((e) => {
              console.warn('[useLiveInit] 页面恢复：停止播放器失败:', e);
            });
          }
          stopRoomTimers();
          return { prefetchedStatus, courseEnded: isCourseEnded.value };
        }

        // 如果刷新后发现回放地址已就绪，触发回放切换逻辑
        // (switchToLivePlayback 内部已自带防重入和播放器重建逻辑)
        if (liveCourseDetailReactive.hasLivePlayback === 1 && liveCourseDetailReactive.livePlaybackUrl) {
          switchToLivePlayback();
        }
      } catch (error) {
        console.warn('[useLiveInit] 恢复前刷新状态失败，信任本地状态:', error);
        // 不阻断恢复流程，Orchestrator 将信任本地状态继续
      }
    } else {
    }

    // ①.5 播放器状态预同步（必须在 watch session 恢复之前，否则 gate.checkCanResume 会拒绝恢复）
    // 场景：音频中断（电话）后 OS 自动恢复播放，但未触发 play 事件，
    // playerStore 仍为 PAUSED，导致 Orchestrator 三阶段门禁阻断恢复。
    if (playerStore.playState === PlayerStatus.PAUSED
      && isPlayableCourseStatus(courseStatus.value)
      && !isCourseEnded.value
      && !isCourseAlreadyEnded()) {
      playerStore.updatePlayState(PlayerStatus.PLAYING);
      console.log('[useLiveInit] 恢复前预同步播放器状态（PAUSED → PLAYING）');
    }

    // ② 观看会话恢复已移至页面层 resumePlaybackRelatedActivities，
    // 统一依赖 isStableNormalPlayback() 判断，避免 watch session 先于稳定播放被恢复。
    // prefetchedStatus 将传递给外层，由 resumePlaybackRelatedActivities 在适当时机恢复。
    console.log('[useLiveInit] 页面恢复：状态刷新+预同步完成，watch session 由页面层统一恢复');

    // ③ 课程结束定时器（页面恢复后立即重启，不依赖 watch session 状态）
    startCourseEndTimer();

    // ④ IM 连接恢复
    await restoreIMForPageShow();

    return { prefetchedStatus, courseEnded: isCourseEnded.value };
  }

  function handlePageHide(): void {
    // ✅ 借鉴 livecore-lite：记录暂离时间（用于恢复时判断是否需要刷新状态）
    backgroundTimestamp = Date.now();
    // 暂离页面只暂停观看计时，真正离房仍由 cleanup 统一处理。
    stopCourseEndTimer();
    pauseWatchSessionForPageHide();
  }

  /**
   * 执行直播页初始化。
   *
   * @description
   * 主链路顺序：
   * 1. 登录校验
   * 2. 拉系统变量
   * 3. 解析入口参数
   * 4. 获取并填充直播详情
   * 5. 根据课程类型分发到对应策略函数：
   *    - 真直播 (playType=1, hasLivePlayback≠1) → initLiveStream
   *    - 直播回放 (playType=1, hasLivePlayback=1) → initLivePlayback
   *    - 录播/伪直播 (playType=0) → initRecorded
   */
  async function initialize(
    liveId: string,
    extraParams?: {
      courseTplId?: string;
      imGroupId?: string;
      endTime?: string;
      state?: string;
    }
  ): Promise<LiveInfo> {
    initAttemptId += 1;
    console.log('[useLiveInit] 开始初始化直播间', {
      initAttemptId,
      liveId,
      extraParams,
    });

    try {
      // 重置全局 Store 状态，防止切换直播间时状态残留
      commentStore.reset();
      playerStore.reset();

      initStatus.value = 'loading';
      errorMessage.value = null;
      showInitLoading();

      if (!isLoggedIn.value) {
        const entryState = resolveLoginEntryState(liveId, extraParams);
        // 分享回流或缓存恢复时可能直接落到 index 页，这里先回跳承接页补登录，再继续进入直播间。
        if (await redirectToLoginCheck(entryState)) {
          return await waitForRedirect();
        }

        throw new Error('登录状态已失效，请从直播链接重新进入');
      }

      await initSystemVar();

      const resolvedParams = await resolveInitParams({
        liveId,
        courseTplId: extraParams?.courseTplId,
        imGroupId: extraParams?.imGroupId,
        endTime: extraParams?.endTime,
        state: extraParams?.state
      });

      console.log('[useLiveInit] 初始化参数解析完成', {
        initAttemptId,
        liveId,
        resolvedLiveId: resolvedParams.liveId,
        resolvedState: resolvedParams.state,
        courseTplId: resolvedParams.courseTplId,
        imGroupId: resolvedParams.imGroupId,
      });

      // 存储解析后的 state，恢复时 refreshCourseStatus 需要以此标识调用 API
      resolvedInitState = resolvedParams.state || '';

      // bootstrap 阶段会把课程详情、房间配置、观看进度恢复字段一次性填充完成，
      // 后续页面层只消费这些响应式对象，不再重复请求详情接口。
      const detail = await loadLiveDetail(resolvedParams.liveId, resolvedParams.state);
      courseStatus.value = detail.status;
      businessMessage.value = getJTLiveStatusMessage(detail.status, detail);
      isCourseEnded.value = false;

      console.log('[useLiveInit] 直播详情加载完成', {
        initAttemptId,
        detailLiveId: detail.id || resolvedParams.liveId,
        detailStatus: detail.status,
        playType: detail.playType,
        hasLivePlayback: detail.hasLivePlayback,
        courseTplId: detail.courseTplId,
        imGroupId: detail.imGroupId,
        hasMediaSrc: !!detail.mediaSrc,
      });

      const info: LiveInfo = {
        liveId: detail.id || resolvedParams.liveId,
        courseTplId: detail.courseTplId,
        imGroupId: detail.imGroupId,
        title: detail.title,
        cover: detail.img,
        status: 1,
        startTime: detail.playStartTime,
        endTime: detail.playEndTime,
        streamerId: detail.groupMgrId,
        streamerName: detail.gmName,
        streamerImg: ''
      };
      liveInfo.value = info;

      if (resolvedParams.courseTplId && info.courseTplId && info.courseTplId !== resolvedParams.courseTplId) {
        console.warn('[useLiveInit] courseTplId 不匹配', {
          expected: resolvedParams.courseTplId,
          actual: info.courseTplId
        });
      }

      if (resolvedParams.imGroupId && info.imGroupId && info.imGroupId !== resolvedParams.imGroupId) {
        console.warn('[useLiveInit] imGroupId 不匹配', {
          expected: resolvedParams.imGroupId,
          actual: info.imGroupId
        });
      }

      // ==================== 状态守卫 ====================
      // 状态不可播放时，停止所有后续初始化请求
      if (!isPlayableCourseStatus(detail.status)) {
        console.warn('[useLiveInit] 当前课程状态不可播放，初始化提前结束', {
          initAttemptId,
          detailStatus: detail.status,
          businessMessage: businessMessage.value,
        });
        initStatus.value = 'success';
        courseStatus.value = detail.status;
        businessMessage.value = getJTLiveStatusMessage(detail.status, detail);

        // 停止所有定时器，防止后续无效请求
        stopRoomTimers();

        // 不执行：观看进度上报、播放器初始化、IM初始化、进入房间、商品加载、优惠券加载
        return info;
      }

      // ==================== 未开播特殊处理 ====================
      // courseNotStreaming（未开播）和 FECountDown（前端倒计时）不需要播放器、IM、业务数据，仅等待开播。
      // 注意：必须在 mediaSrc 检查之前，因为会员的 mediaSrc 此时为空。
      if (detail.status === CourseStatusEnum.courseNotStreaming
        || detail.status === CourseStatusEnum.FECountDown) {
        console.log('[useLiveInit] 课程尚未开始，进入待开播态', {
          initAttemptId,
          detailStatus: detail.status,
          playStartTime: detail.playStartTime,
        });
        courseStatus.value = detail.status;
        // 未开播状态不初始化播放器：主播尚未推流，播放器会因无法拉流而触发
        // waiting → error → 自动重试的死循环。播放器由 handleCountdownFinished()
        // 在课程状态变为 success 后按完整链路初始化。
        startCourseEndTimer();
        initStatus.value = 'success';
        return info;
      }

      // 状态可播放，继续初始化流程
      if (!detail.mediaSrc) {
        throw new Error('未获取到直播播放地址');
      }

      // ==================== 统一课程结束拦截 ====================
      // 所有 playType 分支在策略分发前统一检查课程是否已自然结束，
      // 避免播放器初始化后播放已结束的流
      if (isCourseAlreadyEnded()) {
        console.log('[useLiveInit] 课程已结束，跳过播放器初始化', { initAttemptId, playType: detail.playType });
        markCourseEnded();
        initStatus.value = 'success';
        return info;
      }

      // ==================== 策略分发（仅 success 状态） ====================
      // 观看会话仅在 success 状态下初始化，非播放状态不启动进度追踪和上报
      setupWatchSession(detail, liveRoomConfigReactive);

      // 超时兜底：initPlayerAndIM 中的 IM SDK 或网络请求在真机弱网下可能永久挂起，
      // 超时后强制走 error 流程，防止 initStatus 永久卡在 loading 导致黑屏。
      const initTimeout = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('初始化超时，请检查网络后重试')), INIT_TOTAL_TIMEOUT_MS)
      })

      if (detail.playType === 1 && detail.hasLivePlayback === 1) {
        console.log('[useLiveInit] 初始化策略：直播回放', { initAttemptId, ...getInitDebugMeta() });
        await Promise.race([initLivePlayback(detail), initTimeout])
      } else if (detail.playType === 1) {
        console.log('[useLiveInit] 初始化策略：真实直播', { initAttemptId, ...getInitDebugMeta() });
        await Promise.race([initLiveStream(detail), initTimeout])
      } else if (detail.playType === 0) {
        console.log('[useLiveInit] 初始化策略：录播/伪直播', { initAttemptId, ...getInitDebugMeta() });
        await Promise.race([initRecorded(detail), initTimeout])
      }

      initStatus.value = 'success';
      console.log('[useLiveInit] 直播间初始化成功', getInitDebugMeta());

      return info;
    } catch (error) {
      await resetRuntimeStateAfterInitFailure();
      initStatus.value = 'error';
      errorMessage.value = error instanceof Error ? error.message : '初始化失败';
      console.error('[useLiveInit] 初始化失败:', error);
      try {
        const msg = error instanceof Error ? error.message : String(error)
        const phase = msg.includes('登录') ? 'login'
          : msg.includes('超时') ? 'timeout'
          : msg.includes('IM') || msg.includes('im') ? 'im'
          : msg.includes('播放') || msg.includes('player') ? 'player'
          : 'bootstrap'
        reportInitFail(phase, msg)
      }
      catch (_e) { /* 上报失败不影响主流程 */ }
      throw error;
    } finally {
      hideInitLoading();
    }
  }

  // ==================== 开播倒计时结束处理 ====================

  /**
   * 倒计时归零或未开始轮询触发。
   *
   * @description
   * 刷新课程状态，若变为可播放则补充初始化 IM、观看进度、业务数据。
   * 仍为未开始时，UI 层 watcher 会自动重启倒计时/轮询。
   */
  async function handleCountdownFinished(): Promise<void> {
    const courseId = String(liveInfo.value?.liveId || '').trim();
    if (!courseId) return;

    try {
      const newStatus = await refreshCourseStatus(courseId, resolvedInitState);
      courseStatus.value = newStatus;
      businessMessage.value = getJTLiveStatusMessage(newStatus, liveCourseDetailReactive);

      // 仍为未开始 → UI 层自动重启倒计时，无需额外处理
      if (!isPlayableCourseStatus(newStatus)) return;

      // 状态变为可播放 → 补充初始化
      const detail = liveCourseDetailReactive;
      if (!detail.mediaSrc) {
        // At the start boundary, status can flip to success before pullUrl is ready.
        // Keep the room in the waiting state so the countdown/polling path keeps retrying.
        courseStatus.value = CourseStatusEnum.courseNotStreaming;
        liveCourseDetailReactive.status = CourseStatusEnum.courseNotStreaming;
        businessMessage.value = getJTLiveStatusMessage(CourseStatusEnum.courseNotStreaming, liveCourseDetailReactive);
        return;
      }

      // 停止旧的未开播定时器
      stopCourseEndTimer();

      // 初始化观看进度
      setupWatchSession(detail, liveRoomConfigReactive);

      // 按课程类型分发初始化
      if (detail.playType === 1 && detail.hasLivePlayback === 1) {
        await initLivePlayback(detail);
      } else if (detail.playType === 1) {
        if (!liveSystemVarReactive.allowAnswerAfterPlayEndTime && isCourseAlreadyEnded()) {
          markCourseEnded();
          return;
        }
        await initLiveStream(detail);
      } else if (detail.playType === 0) {
        await initRecorded(detail);
      }
    } catch (error) {
      console.error('[useLiveInit] 倒计时结束刷新失败:', error);
    }
  }

  // ==================== 初始化策略函数 ====================

  /**
   * 通用初始化流程：播放器 → IM → 进入直播间。
   * 所有模式（真直播/直播回放/录播）共用，通过 options 差异化。
   */
  async function initPlayerAndIM(
    detail: JTLiveCourseDetail,
    options?: { label?: string; startEndTimer?: boolean }
  ): Promise<void> {
    const label = options?.label || '未知模式';
    console.log('[useLiveInit] 开始初始化播放器与 IM', {
      initAttemptId,
      label,
      courseTplId: detail.courseTplId,
      imGroupId: detail.imGroupId,
      playType: detail.playType,
      hasMediaSrc: !!detail.mediaSrc,
      startEndTimer: !!options?.startEndTimer,
    });
    initPlayer(detail.mediaSrc);

    await initIM({
      courseTplId: detail.courseTplId,
      imGroupId: detail.imGroupId,
      playEndTime: detail.playEndTime,
      liveType: detail.playType,
      liveCourseDetailReactive
    });

    await enterOrExitLive({
      courseTplId: detail.courseTplId,
      entryOrExit: 1,
      isCloudStream: detail.isCloudStream
    });
    if (liveRoomConfigReactive.userId) {
      setAegisUserId(String(liveRoomConfigReactive.userId));
    }
    hasEnteredRoom = true;
    liveRoomEnteredAt = Date.now();
    reportRoomEvent({
      eventType: 'enter',
      courseTplId: detail.courseTplId,
      timestamp: new Date().toISOString(),
    });
    console.log('[useLiveInit] 播放器、IM、进房埋点初始化完成', {
      initAttemptId,
      label,
      ...getInitDebugMeta(),
    });

    if (options?.startEndTimer) {
      // 真直播需要课程结束定时器，结束时尝试切换到回放
      startCourseEndTimer();
    }
  }

  /** 真直播初始化（playType=1, hasLivePlayback≠1） */
  async function initLiveStream(detail: JTLiveCourseDetail): Promise<void> {
    await initPlayerAndIM(detail, { label: '真直播', startEndTimer: true });
  }

  /** 直播回放初始化（playType=1, hasLivePlayback=1） */
  async function initLivePlayback(detail: JTLiveCourseDetail): Promise<void> {
    await initPlayerAndIM(detail, { label: '直播回放' });
  }

  /** 录播/伪直播初始化（playType=0） */
  async function initRecorded(detail: JTLiveCourseDetail): Promise<void> {
    await initPlayerAndIM(detail, { label: '录播/伪直播' });
  }

  async function cleanup(): Promise<void> {
    if (cleanupPromise) {
      return cleanupPromise;
    }

    cleanupPromise = (async () => {
      console.log('[useLiveInit] 开始清理直播间页面资源', getInitDebugMeta());
      hideInitLoading();

      const exitPayload =
        hasEnteredRoom && liveInfo.value
          ? {
              courseTplId: liveInfo.value.courseTplId,
              isCloudStream: liveCourseDetailReactive.isCloudStream
            }
          : null;

      stopRoomTimers();
      await disconnectIM();
      resetPlayer();

      try {
        await cleanupWatchSession();
      } catch (error) {
        console.error('[useLiveInit] 清理观看进度失败:', error);
        resetWatchSession();
      }

      if (exitPayload) {
        reportRoomEvent({
          eventType: 'exit',
          courseTplId: exitPayload.courseTplId,
          durationSeconds: liveRoomEnteredAt > 0
            ? Math.max(0, Math.floor((Date.now() - liveRoomEnteredAt) / 1000))
            : undefined,
          timestamp: new Date().toISOString(),
        });
        enterOrExitLive({
          courseTplId: exitPayload.courseTplId,
          entryOrExit: 0,
          isCloudStream: exitPayload.isCloudStream
        }).catch((error) => {
          console.error('[useLiveInit] 退出直播间失败:', error);
        });
      }

      initStatus.value = 'idle';
      errorMessage.value = null;
      liveRoomEnteredAt = 0;
      resetPageState();
      console.log('[useLiveInit] 直播间页面资源清理完成', getInitDebugMeta());
    })().finally(() => {
      cleanupPromise = null;
    });

    return cleanupPromise;
  }

  let onlineCountTimer: IntervalId | null = null;
  let courseEndTimer: TimerId | null = null;

  function startOnlineCountPolling(groupId: string) {
    stopOnlineCountPolling();
    void fetchOnlineCount(groupId);
    onlineCountTimer = globalTimerRegistry.setInterval(
      TimerNamespace.ROOM,
      () => {
        void fetchOnlineCount(groupId);
      },
      30000,
      'LiveInit.onlineCountPolling'
    );
  }

  async function fetchOnlineCount(groupId: string) {
    try {
      const res = await getOnlineMemberNum(groupId);
      const count = typeof res === 'number' ? res : Number(res?.onlineNumber ?? res?.count ?? 0);

      onlineCount.value = Number.isFinite(count) ? count : 0;
    } catch (error) {
      console.error('[useLiveInit] 获取在线人数失败:', error);
    }
  }

  function stopOnlineCountPolling() {
    if (onlineCountTimer) {
      globalTimerRegistry.clearInterval(onlineCountTimer);
      onlineCountTimer = null;
    }
  }

  /**
   * 定时检查课程是否到达结束时间。
   */
  function resolveCourseEndDelay() {
    if (hasSwitchedToLivePlayback || liveCourseDetailReactive.playType === 0) {
      return null;
    }

    if (liveSystemVarReactive.allowAnswerAfterPlayEndTime || !liveCourseDetailReactive.playEndTime) {
      return null;
    }

    const endTimestamp = toTimestamp(liveCourseDetailReactive.playEndTime);
    if (endTimestamp <= 0) {
      return null;
    }

    return endTimestamp - getDateAfterCalibration().getTime();
  }

  function scheduleCourseEnd(delay: number) {
    const timeoutDelay = Math.min(delay, MAX_TIMEOUT_DELAY);

    courseEndTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        courseEndTimer = null;

        if (isCourseAlreadyEnded()) {
          markCourseEnded();
          return;
        }

        startCourseEndTimer();
      },
      timeoutDelay,
      'LiveInit.courseEndTimer'
    );
  }

  function startCourseEndTimer() {
    stopCourseEndTimer();

    const delay = resolveCourseEndDelay();
    if (delay == null) {
      return;
    }

    if (delay <= 0) {
      markCourseEnded();
      return;
    }

    scheduleCourseEnd(delay);
  }

  function stopCourseEndTimer() {
    if (courseEndTimer) {
      globalTimerRegistry.clearTimeout(courseEndTimer);
      courseEndTimer = null;
    }
  }

  /**
   * 把当前直播标记为“已结束”。
   *
   * @description
   * 此处只负责页面内状态切换和进度暂停，不直接做页面跳转。
   */
  function markCourseEnded() {
    if (isCourseEnded.value) {
      return;
    }

    if (hasSwitchedToLivePlayback) {
      stopCourseEndTimer();
      return;
    }

    if (switchToLivePlayback()) {
      stopCourseEndTimer();
      return;
    }

    // 结束态只切换当前页的展示状态，由页面层决定是否提示、是否允许其它互动入口继续展示。
    isCourseEnded.value = true;
    businessMessage.value = '直播已结束';
    stopCourseEndTimer();

    // 课程已结束且无回放可切，停止播放器防止继续播放已结束的流
    if (playerBridge) {
      playerBridge.stop().catch((e) => {
        console.warn('[useLiveInit] markCourseEnded 停止播放器失败:', e);
      });
    }
    handleProgressPause();
  }

  /**
   * 发送直播评论。
   *
   * @description
   * 这里统一做课程结束、评论开关、禁言状态和发送频率校验。
   */
  async function sendComment(content: string): Promise<void> {
    if (!liveInfo.value) {
      throw new Error('直播间尚未初始化完成');
    }

    if (isCourseEnded.value) {
      throw new Error('直播已结束');
    }

    if (liveRoomConfigReactive.enableComment !== 1) {
      throw new Error('当前直播间未开启评论');
    }

    if (commentStore.isGlobalMuted || liveCourseDetailReactive.isAllMute) {
      throw new Error('当前全员禁言中');
    }

    if (!canInteract(liveCourseDetailReactive.isMute || commentStore.isSelfMuted)) {
      throw new Error(liveCourseDetailReactive.isMute || commentStore.isSelfMuted ? '当前已被禁言' : '当前无发言权限');
    }

    const intervalSeconds = liveCourseDetailReactive.isCloudStream
      ? liveCourseDetailReactive.cloudStreamSendInterval
      : (liveSystemVarReactive.liveCommentSendIntervalTime ?? 10);

    const now = Date.now();
    if (intervalSeconds > 0) {
      const elapsed = now - lastCommentTimestamp.value;
      if (lastCommentTimestamp.value && elapsed < intervalSeconds * 1000) {
        const waitSeconds = Math.ceil((intervalSeconds * 1000 - elapsed) / 1000);
        throw new Error(`发送过于频繁，请${waitSeconds}秒后再试`);
      }
    }

    await sendIMComment(content);
    lastCommentTimestamp.value = now;
  }

  async function handlePlayerPlay() {
    await handleProgressPlay();
  }

  function handlePlayerPause() {
    handleProgressPause();
  }

  function handlePlayerEnded() {
    handleProgressEnded();
  }

  function handlePlayerTimeUpdate(currentTime?: number) {
    handleProgressTimeUpdate(currentTime);
  }

  /**
   * 手动重试前刷新播放源（避免重复使用过期签名 URL）。
   *
   * @returns 最新 mediaSrc，失败时返回空字符串
   */
  async function refreshPlaybackSourceForRetry(): Promise<string> {
    const courseId = String(liveInfo.value?.liveId || '').trim();
    if (!courseId) {
      return '';
    }

    try {
      const detail = await loadLiveDetail(courseId);
      courseStatus.value = detail.status;
      businessMessage.value = getJTLiveStatusMessage(detail.status, detail);
      return String(detail.mediaSrc || '').trim();
    } catch (error) {
      console.warn('[useLiveInit] 刷新播放源失败，降级使用当前地址:', error);
      return '';
    }
  }

  onBeforeUnmount(() => {
    eventBus.off(RoomEvents.USER_KICKED_OUT, handleUserKickedOut);
    eventBus.off(LiveEvents.PLAYBACK_READY, handlePlaybackReady);
    void cleanup();
  });

  return {
    initStatus,
    errorMessage,
    liveInfo,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    onlineCount,
    watchedSeconds,
    isMediaCompleted,
    isTracking,
    rewardReady,
    courseStatus,
    businessMessage,
    isCourseEnded,
    isPlaybackSwitchingToLivePlayback,
    switchToLivePlayback,
    initialize,
    cleanup,
    sendComment,
    flushWatchSession,
    drainWatchReportQueue,
    handlePlayerErrorForWatchSession,
    pauseWatchSessionForPlaybackInterruption,
    handlePlayerRetrySuccessForWatchSession,
    prepareRetryForWatchSession, // ✅ 新增：准备重试（预确认状态）
    resumeWatchSessionForPageShow, // ✅ 暴露给页面层，用于统一恢复管线
    playerBridge,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    markCourseEnded,
    handlePlayerTimeUpdate,
    refreshPlaybackSourceForRetry,
    pauseForPageHide: handlePageHide,
    resumeForPageShow: handlePageShow,
    handleCountdownFinished
  };
}
