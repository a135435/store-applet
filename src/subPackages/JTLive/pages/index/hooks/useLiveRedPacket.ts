/**
 * @module pages/index/hooks/useLiveRedPacket
 * @description 直播红包/积分奖励 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间观看奖励（红包和积分）功能，包括奖励解锁倒计时、
 * 自动发放和状态展示。支持多种奖励类型（观看时长红包、完播奖励等）。
 *
 * @features
 * - 剩余时间计算：显示距离奖励解锁还需观看的时间
 * - 自动发放：达到观看时长后自动发放奖励（红包到微信零钱，积分到账户）
 * - 倒计时格式化：剩余时间以 MM:SS 格式展示
 * - 多红包队列：支持多个红包按时间顺序解锁
 * - 状态展示：红包解锁中/已到账/积分解锁中等不同状态文案
 * - 弹窗阻塞控制：其他弹窗显示时暂停红包弹窗
 *
 * @param options 配置选项
 * @param options.courseStatus - 课程状态
 * @param options.isCourseEnded - 课程是否结束
 * @param options.watchedSeconds - 已观看秒数
 * @param options.rewardPopupBlocked - 是否被其他弹窗阻塞
 * @param options.liveRoomConfigReactive - 房间配置
 * @param options.liveCourseDetailReactive - 课程详情
 * @param options.flushWatchProgress - 同步观看进度函数
 * @param options.ensureCompletionReward - 确保完播奖励已领取
 *
 * @example
 * ```typescript
 * const {
 *   showRedPacketEntry,
 *   redPacketEntryLabel,
 *   openRedPacketPopup,
 * } = useLiveRedPacket({
 *   courseStatus,
 *   isCourseEnded,
 *   watchedSeconds,
 *   rewardPopupBlocked,
 *   liveRoomConfigReactive,
 *   liveCourseDetailReactive,
 *   flushWatchProgress,
 *   ensureCompletionReward,
 * })
 * ```
 */

import type { Ref } from 'vue';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { hbCountdownRequestPost, receiveTimeHbRequestPost } from '@/services/api/S/stream';
import { PointRuleTypeEnum, videoCompletion } from '@/services/api/S/points';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { useEventBus } from '@/subPackages/JTLive/core/event/bus';
import { InteractionEvents, LiveEvents } from '@/subPackages/JTLive/core/event/types';
import { formatRemainingDuration } from '@/subPackages/JTLive/core/utils';
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course';
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role';
import type { JTLiveRedPacketItem } from '@/subPackages/JTLive/types/marketing';
import type { JTLiveCourseDetail, JTLiveRoomConfig } from '@/subPackages/JTLive/types/room';
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown';
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils';
import { isRedPacketLightweightResume } from '@/subPackages/JTLive/types/resume';
import { FORCE_ACTIVATION_COOLDOWN_MS } from '@/subPackages/JTLive/constants/timing';

interface UseLiveRedPacketOptions {
  allowRewardPresentation: Ref<boolean>;
  ignoreHistoricalRewardProgress: Ref<boolean>;
  courseStatus: Ref<CourseStatusEnum>;
  isCourseEnded: Ref<boolean>;
  watchedSeconds: Ref<number>;
  /** 引擎是否在有效计时中（非 TRACKING 时暂停倒计时） */
  isTracking: Ref<boolean>;
  rewardPopupBlocked: Ref<boolean>;
  liveRoomConfigReactive: JTLiveRoomConfig;
  liveCourseDetailReactive: JTLiveCourseDetail;
  flushWatchProgress: () => Promise<void>;
  ensureCompletionReward: () => Promise<void>;
}

function normalizeNumber(value: unknown) {
  const result = Number(value || 0);
  return Number.isFinite(result) ? result : 0;
}

function createPacketKey(packet: JTLiveRedPacketItem) {
  return [
    packet.hbType,
    packet.hbReceiveTime,
    packet.money,
    packet.point,
    packet.completePoint,
    packet.completeDay,
    packet.tplLevelId
  ].join('_');
}

function formatCountdownLabel(seconds: number) {
  const normalized = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(normalized / 60);
  const remainSeconds = normalized % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`;
}

function hasReward(item: JTLiveRedPacketItem) {
  return item.money > 0 || item.point > 0 || item.completePoint > 0;
}

function isReceivedValue(value: unknown): boolean {
  if (value === true || value === 1) {
    return true;
  }
  // 兼容字符串 "true" / "1"
  const str = String(value || '')
    .trim()
    .toLowerCase();
  return str === 'true' || str === '1';
}

function normalizeRedPacketList(list: any[]) {
  if (!Array.isArray(list)) {
    return [];
  }

  return (
    list
      .map(
        (item): JTLiveRedPacketItem => ({
          isAvailability: normalizeNumber(item?.isAvailability) === 1 ? 1 : 0,
          hbType: normalizeNumber(item?.hbType),
          hbReceiveTime: normalizeNumber(item?.hbReceiveTime),
          money: normalizeNumber(item?.money),
          point: normalizeNumber(item?.point),
          completePoint: normalizeNumber(item?.completePoint),
          completeDay: normalizeNumber(item?.completeDay),
          tplLevelId: item?.tplLevelId == null ? '' : String(item.tplLevelId),
          // 添加 isReceived 字段，兼容 boolean/number/string 多种后端返回格式
          isReceived: isReceivedValue(item?.isReceived)
        })
      )
      // 过滤条件：
      // 1. isAvailability=1（可领取）
      // 2. 有奖励值（money/point/completePoint > 0）
      // 说明：保留 hbType=1，和外部参考项目的红包类型约定保持一致，
      // 避免完播红包在红包队列阶段被提前过滤。
      .filter((item) => item.isAvailability === 1 && hasReward(item))
      .sort((prev, next) => prev.hbReceiveTime - next.hbReceiveTime)
  );
}

export function useLiveRedPacket(options: UseLiveRedPacketOptions) {
  const {
    allowRewardPresentation,
    ignoreHistoricalRewardProgress,
    courseStatus,
    isCourseEnded,
    watchedSeconds,
    isTracking,
    rewardPopupBlocked,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress,
    ensureCompletionReward
  } = options;
  const userStore = useUserStoreWithoutSetup();

  const showRedPacketPopup = ref(false);
  const isRedPacketLoading = ref(false);
  const redPacketErrorMessage = ref('');
  const redPacketList = ref<JTLiveRedPacketItem[]>([]);
  const currentRedPacketIndex = ref(0);
  const syncedWatchSeconds = ref(0);
  const hasLoaded = ref(false);
  const hasActivatedFlow = ref(false);
  // 会话内倒计时零点守卫：仅当本会话内 logicRemainingSeconds 从正数变为 <=0 时为 true
  // 防止页面加载时观看时长从服务端恢复导致误触发自动发放弹窗
  const hasCountdownExpiredInSession = ref(false);
  let nextPacketTimerId: TimerId | null = null;
  // ✅ 防重入锁：避免并发调用时重复触发 API 请求
  let activationInProgress = false;
  // ✅ 冷却时间窗口：强制刷新后的冷却期内跳过重复调用
  // 解决初始化阶段多个恢复链路并发触发问题
  // 常量值从 constants/timing.ts 导入
  let lastForceActivationTime = 0;

  // ✅ 独立倒计时定时器（直接更新 UI 显示值，不依赖 watchedSeconds 响应式链）
  const {
    countdownRemainingSeconds: redPacketRemainingSeconds,
    startCountdownToTarget,
    stopCountdown
  } = useRegisteredCountdown({
    namespace: TimerNamespace.ROOM,
    label: 'LiveRedPacket'
  });

  const issuedPacketKeys = new Set<string>();
  const presentedPacketKeys = new Set<string>();
  let hasRequestedNewRegisterViewType = false;
  let hasTriggeredCompletionFallbackRefresh = false;

  // EventBus 监听红包推送消息
  const eventBus = useEventBus();

  function handleRedPacketPush(event: unknown) {
    // ✅ 收到IM红包推送事件，完全重置后强制刷新
    // 使用 activateRedPacketFlow(true) 统一处理，
    // 自动清除本地标记并重新加载红包列表
    console.log('[useLiveRedPacket] 收到IM红包推送事件，触发强制刷新');
    void activateRedPacketFlow(true);
  }

  // ✅ 监听回放切换事件：回放生成后强制刷新红包数据
  // 解决 hasLivePlayback watcher 在直播回放模式下不触发的问题
  function handlePlaybackRefreshed() {
    console.log('[useLiveRedPacket] 收到 PLAYBACK_REFRESHED 事件，延迟激活红包流程');
    // 延迟 1 秒等待播放器重建完成并开始播放
    setTimeout(() => {
      console.log('[useLiveRedPacket] PLAYBACK_REFRESHED 延迟激活红包流程');
      void activateRedPacketFlow(true);
    }, 1000);
  }

  eventBus.on(InteractionEvents.RED_PACKET, handleRedPacketPush);
  eventBus.on(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed);

  onBeforeUnmount(() => {
    eventBus.off(InteractionEvents.RED_PACKET, handleRedPacketPush);
    eventBus.off(LiveEvents.PLAYBACK_REFRESHED, handlePlaybackRefreshed);
    clearNextPacketTimer();
  });

  const isRedPacketEnabled = computed(() => {
    if (!isBusinessDataAllowed(courseStatus)) {
      return false;
    }
    // 对齐录播：groupMgrId 必须匹配
    const userInfo = userStore.userInfo as Record<string, any> | null;
    if (
      userInfo?.groupMgrId &&
      liveCourseDetailReactive.groupMgrId &&
      String(userInfo.groupMgrId) !== String(liveCourseDetailReactive.groupMgrId)
    ) {
      return false;
    }
    const result =
      liveRoomConfigReactive.roleType === RoleTypeEnum.Member && !isCourseEnded.value && !!liveCourseDetailReactive.id;

    if (!result) {
    }

    return result;
  });

  const currentRedPacket = computed(() => {
    return redPacketList.value[currentRedPacketIndex.value] || null;
  });

  const currentRedPacketKey = computed(() => {
    return currentRedPacket.value ? createPacketKey(currentRedPacket.value) : '';
  });

  const currentWatchSeconds = computed(() => {
    // ✅ 统一使用"本地进度 + 服务端进度"的合并值
    // 说明：直播场景下，接口返回的 watchTime 代表用户已观看时长，
    // 应纳入倒计时计算，避免"倒计时从原始值开始"的问题。
    // syncedWatchSeconds 在 loadRedPacketList 中已正确合并 watchTime。
    return Math.max(normalizeNumber(syncedWatchSeconds.value), normalizeNumber(watchedSeconds.value));
  });

  const completionThreshold = computed(() => {
    if (!liveCourseDetailReactive.id) {
      return 0;
    }

    if (liveCourseDetailReactive.playType === 1) {
      return Math.max(0, Number(liveCourseDetailReactive.completionTime || 0));
    }

    return Math.max(0, Math.ceil(liveCourseDetailReactive.duration * (liveRoomConfigReactive.periodPercent / 100)));
  });

  // ✅ 独立计算剩余秒数（用于判断红包是否可发放）
  const redPacketLogicRemainingSeconds = computed(() => {
    if (!currentRedPacket.value) {
      return 0;
    }

    // 完播红包（hbType=1）使用完播阈值计算剩余时间，
    // 与 useCompletionReward 的倒计时保持一致，
    // 避免后端 hbReceiveTime 与实际完播阈值不一致导致倒计时偏差。
    const effectiveTarget =
      currentRedPacket.value.hbType === 1 ? completionThreshold.value : currentRedPacket.value.hbReceiveTime;

    return Math.max(0, Math.ceil(effectiveTarget - currentWatchSeconds.value));
  });

  // ✅ 独立倒计时定时器策略：
  // - 只在红包变化时启动一次倒计时
  // - 使用目标时间戳模式，让倒计时独立运行
  // - UI 显示流畅更新，实际发放逻辑基于 watchedSeconds
  let countdownTargetTimestamp = 0;

  function startRedPacketCountdown() {
    console.log('[useLiveRedPacket] 🔍 startRedPacketCountdown 被调用:', {
      isTracking: isTracking.value,
      currentRedPacket: currentRedPacket.value
        ? {
            hbType: currentRedPacket.value.hbType,
            hbReceiveTime: currentRedPacket.value.hbReceiveTime,
            money: currentRedPacket.value.money,
            point: currentRedPacket.value.point
          }
        : null,
      redPacketLogicRemainingSeconds: redPacketLogicRemainingSeconds.value,
      completionThreshold: completionThreshold.value,
      currentWatchSeconds: currentWatchSeconds.value,
      watchedSeconds: watchedSeconds.value
    });

    // 未进入有效计时状态时，不启动倒计时
    // 等播放成功后 isTracking 变 true 时，isTracking watcher 会自动触发重启
    if (!isTracking.value) {
      console.log('[useLiveRedPacket] ⚠️ 未进入有效计时状态，不启动倒计时');
      stopCountdown();
      redPacketRemainingSeconds.value = 0;
      countdownTargetTimestamp = 0;
      return;
    }

    if (!currentRedPacket.value) {
      console.log('[useLiveRedPacket] ⚠️ 无当前红包，不启动倒计时');
      stopCountdown();
      redPacketRemainingSeconds.value = 0;
      countdownTargetTimestamp = 0;
      return;
    }

    const remaining = redPacketLogicRemainingSeconds.value;
    if (remaining <= 0) {
      console.log('[useLiveRedPacket] ⚠️ 剩余时间为0或负数，不启动倒计时:', {
        remaining,
        completionThreshold: completionThreshold.value,
        currentWatchSeconds: currentWatchSeconds.value
      });
      stopCountdown();
      redPacketRemainingSeconds.value = 0;
      countdownTargetTimestamp = 0;
      return;
    }

    console.log('[useLiveRedPacket] ✅ 启动倒计时:', {
      remainingSeconds: remaining,
      targetTimestamp: Date.now() + remaining * 1000,
      effectiveTarget:
        currentRedPacket.value.hbType === 1
          ? 'completionThreshold=' + completionThreshold.value
          : 'hbReceiveTime=' + currentRedPacket.value.hbReceiveTime
    });

    // ✅ 计算目标解锁时间点（毫秒）
    // 目标时间 = 当前时间 + 剩余秒数 * 1000
    countdownTargetTimestamp = Date.now() + remaining * 1000;

    // ✅ 使用目标时间戳模式，让倒计时独立运行
    // 不再因为观看时间变化而重启，确保 UI 流畅
    startCountdownToTarget({
      targetTimestamp: countdownTargetTimestamp,
      onTick: (seconds) => {
        redPacketRemainingSeconds.value = seconds;
      },
      onFinished: () => {
        console.log('[useLiveRedPacket] 🎯 倒计时归零:', {
          currentRedPacket: currentRedPacket.value
            ? {
                hbType: currentRedPacket.value.hbType,
                money: currentRedPacket.value.money,
                point: currentRedPacket.value.point
              }
            : null,
          currentWatchSeconds: currentWatchSeconds.value,
          completionThreshold: completionThreshold.value,
          redPacketLogicRemainingSeconds: redPacketLogicRemainingSeconds.value,
          watchedSeconds: watchedSeconds.value
        });
        redPacketRemainingSeconds.value = 0;
        countdownTargetTimestamp = 0;
      }
    });
  }

  // ✅ 监听引擎计时状态：非 TRACKING 时暂停倒计时，恢复时重启
  // 确保播放器暂停/错误等场景下红包倒计时与观看时间同步
  watch(
    () => isTracking.value,
    (tracking) => {
      if (!tracking) {
        // 引擎暂停 → 暂停红包倒计时（保留显示值，避免 UI 闪烁）
        pauseCountdown();
      } else {
        if (currentRedPacket.value) {
          // 引擎恢复 → 基于当前剩余秒数重启倒计时
          startRedPacketCountdown();
        }
      }
    }
  );

  // ✅ 只监听红包变化，不监听观看时间变化
  // 倒计时一旦启动就独立运行，直到红包变化才重启
  watch(
    () => currentRedPacketKey.value,
    (packetKey) => {
      if (!packetKey) {
        stopCountdown();
        redPacketRemainingSeconds.value = 0;
        countdownTargetTimestamp = 0;
        return;
      }

      startRedPacketCountdown();
    },
    { immediate: true }
  );

  const showRedPacketEntry = computed(() => {
    if (!allowRewardPresentation.value) {
      return false;
    }
    // 有观看进度才显示入口。
    // 这里要消费“本地进度 + 服务端回传进度”的合并值：
    // - 首次扫码进入直播回放时，本地 watchedSeconds 可能仍为 0
    // - 但接口已返回 watchTime / 锚点数据，红包入口应立即展示
    if (currentWatchSeconds.value <= 0) {
      return false;
    }

    // 排除已发放的红包
    if (!isRedPacketEnabled.value || !currentRedPacket.value) {
      return false;
    }

    // 防御性检查：后端返回的 isReceived 状态
    if (currentRedPacket.value.isReceived) {
      return false;
    }

    // 当前会话已发放的红包不显示入口
    const packetKey = createPacketKey(currentRedPacket.value);
    return !issuedPacketKeys.has(packetKey);
  });

  const redPacketEntryLabel = computed(() => {
    if (!currentRedPacket.value) {
      return '红包';
    }

    // ✅ 使用独立定时器更新的显示值
    if (redPacketRemainingSeconds.value > 0) {
      return formatCountdownLabel(redPacketRemainingSeconds.value);
    }

    if (currentRedPacket.value.money > 0) {
      return '拆红包';
    }

    return '查看奖励';
  });

  const redPacketStatusTitle = computed(() => {
    if (!currentRedPacket.value) {
      return '观看奖励';
    }

    if (redPacketRemainingSeconds.value > 0) {
      return currentRedPacket.value.money > 0 ? '红包解锁中' : '积分解锁中';
    }

    return currentRedPacket.value.money > 0 ? '红包已到账' : '积分已到账';
  });

  const redPacketStatusText = computed(() => {
    if (!currentRedPacket.value) {
      return '当前暂无可领取的观看奖励';
    }

    if (redPacketRemainingSeconds.value > 0) {
      return currentRedPacket.value.money > 0
        ? `继续观看 ${formatRemainingDuration(redPacketRemainingSeconds.value)}后，红包将自动发放`
        : `继续观看 ${formatRemainingDuration(redPacketRemainingSeconds.value)}后，积分奖励将自动发放`;
    }

    if (currentRedPacket.value.money > 0) {
      return '红包会稍后发放到微信零钱，请留意查收';
    }

    return '积分奖励已到账，可在个人中心或商城查看';
  });

  function clearNextPacketTimer() {
    if (!nextPacketTimerId) {
      return;
    }

    globalTimerRegistry.clearTimeout(nextPacketTimerId);
    nextPacketTimerId = null;
  }

  function resetRedPacketState() {
    clearNextPacketTimer();
    showRedPacketPopup.value = false;
    isRedPacketLoading.value = false;
    redPacketErrorMessage.value = '';
    redPacketList.value = [];
    currentRedPacketIndex.value = 0;
    syncedWatchSeconds.value = 0;
    hasLoaded.value = false;
    hasActivatedFlow.value = false;
    issuedPacketKeys.clear();
    presentedPacketKeys.clear();
    hasRequestedNewRegisterViewType = false;
    hasTriggeredCompletionFallbackRefresh = false;
    hasCountdownExpiredInSession.value = false;
  }

  function shouldRequestNewRegisterViewType() {
    if (hasRequestedNewRegisterViewType) {
      return false;
    }

    const isMember = liveRoomConfigReactive.roleType === RoleTypeEnum.Member;
    if (!isMember) {
      return false;
    }

    const userInfo = userStore.userInfo as Record<string, any> | null;
    const rawFirstWatchReward = userInfo?.isFirstWatchReward;
    // 首次观看奖励仅请求一次 NEW_REGISTER 视图，后续走普通红包列表。
    return Number(rawFirstWatchReward ?? 1) === 0;
  }

  function markFirstWatchRewardRequested() {
    hasRequestedNewRegisterViewType = true;

    const userInfo = userStore.userInfo as Record<string, any> | null;
    if (!userInfo) {
      return;
    }

    if (Number(userInfo.isFirstWatchReward ?? 1) !== 0) {
      return;
    }

    // 同步写回用户态，避免当前会话内重复走首次观看奖励分支。
    userStore.setUserInfo({
      ...userInfo,
      isFirstWatchReward: 1
    });
  }

  /**
   * 暂停红包倒计时（页面暂离时调用）
   *
   * @description
   * 停止倒计时定时器和红包队列推进定时器，保留当前逻辑剩余秒数用于恢复时重建。
   * 不重置 redPacketRemainingSeconds 为 0，避免 UI 闪烁。
   */
  function pauseCountdown() {
    stopCountdown(false);
    clearNextPacketTimer();
  }

  async function activateRedPacketFlow(force = false) {
    const now = Date.now();
    const timeSinceLastForce = now - lastForceActivationTime;

    console.log('[useLiveRedPacket] activateRedPacketFlow 被调用:', {
      force,
      hasActivatedFlow: hasActivatedFlow.value,
      activationInProgress,
      timeSinceLastForceMs: force ? timeSinceLastForce : 'N/A',
      cooldownRemainingMs: force ? Math.max(0, FORCE_ACTIVATION_COOLDOWN_MS - timeSinceLastForce) : 'N/A',
      isRedPacketEnabled: isRedPacketEnabled.value,
      courseStatus: courseStatus.value,
      roleType: liveRoomConfigReactive.roleType,
      isCourseEnded: isCourseEnded.value,
      courseId: liveCourseDetailReactive.id,
      watchedSeconds: watchedSeconds.value
    });

    // ✅ 防重入：如果已有激活任务在执行，直接返回等待
    if (activationInProgress) {
      console.log('[useLiveRedPacket] 激活任务正在执行，跳过并发调用');
      return;
    }

    // ✅ 冷却时间窗口：强制刷新后3秒内跳过重复调用
    // 解决初始化阶段多个入口并发触发问题
    // 仅对 force=true 场景生效（回放切换、IM 推送等显式刷新入口）
    if (force && timeSinceLastForce < FORCE_ACTIVATION_COOLDOWN_MS) {
      console.log('[useLiveRedPacket] 强制刷新冷却期内，跳过重复调用:', {
        timeSinceLastForce,
        cooldownMs: FORCE_ACTIVATION_COOLDOWN_MS
      });
      return;
    }

    // ✅ 强制刷新时完全重置状态（回放切换、IM推送等场景）
    // 清除所有本地标记，确保新红包数据能够正确显示入口和倒计时
    if (force) {
      console.log('[useLiveRedPacket] 强制刷新，清除所有本地标记');
      issuedPacketKeys.clear();
      presentedPacketKeys.clear();
      hasLoaded.value = false;
      redPacketList.value = [];
      currentRedPacketIndex.value = 0;
      syncedWatchSeconds.value = 0;
      // ✅ 记录本次强制刷新时间，用于冷却窗口计算
      lastForceActivationTime = now;
    }

    if (!force && hasActivatedFlow.value) {
      console.log('[useLiveRedPacket] 非强制激活且已激活过，跳过');
      return;
    }

    activationInProgress = true;
    hasActivatedFlow.value = true;

    if (!isRedPacketEnabled.value) {
      activationInProgress = false;
      console.log('[useLiveRedPacket] 红包功能未启用，跳过激活');
      return;
    }

    try {
      await loadRedPacketList(force);

      console.log('[useLiveRedPacket] 红包列表加载完成:', {
        hasLoaded: hasLoaded.value,
        redPacketListLength: redPacketList.value.length,
        currentRedPacketIndex: currentRedPacketIndex.value,
        currentRedPacket: currentRedPacket.value
      });

      // ✅ 强制重启倒计时
      // 解决回放切换后 currentRedPacketKey 未变化导致倒计时不重启的问题
      if (force && currentRedPacket.value) {
        countdownTargetTimestamp = 0;
        startRedPacketCountdown();
        console.log('[useLiveRedPacket] 强制重启倒计时完成');
      }
    } finally {
      activationInProgress = false;
    }
  }

  async function loadRedPacketList(force = false) {
    if (!isRedPacketEnabled.value) {
      resetRedPacketState();
      return;
    }

    if (hasLoaded.value && !force) {
      return;
    }

    isRedPacketLoading.value = true;
    redPacketErrorMessage.value = '';

    try {
      const playType = Number(liveCourseDetailReactive.playType || 0) === 0 ? 0 : 1;
      const shouldUseNewRegisterViewType = shouldRequestNewRegisterViewType();
      const response: any = await hbCountdownRequestPost({
        data: {
          courseId: liveCourseDetailReactive.id,
          playType,
          ...(shouldUseNewRegisterViewType ? { viewType: PointRuleTypeEnum.NEW_REGISTER } : {})
        }
      });

      if (shouldUseNewRegisterViewType) {
        markFirstWatchRewardRequested();
      }

      // ✅ 统一合并服务端进度和本地进度
      // 直播场景：用户刷新页面后，服务端已有 watchTime，应纳入倒计时计算
      syncedWatchSeconds.value = Math.max(normalizeNumber(response?.watchTime), normalizeNumber(watchedSeconds.value));
      redPacketList.value = normalizeRedPacketList(response?.hbTimeInfoList);
      // 跳过已发放的红包，自动推进到下一个未发放的红包
      currentRedPacketIndex.value = redPacketList.value.findIndex((item) => {
        const key = createPacketKey(item);
        return !issuedPacketKeys.has(key) && !item.isReceived;
      });
      // 如果所有红包都已发放，索引设为超出范围
      if (currentRedPacketIndex.value < 0) {
        currentRedPacketIndex.value = redPacketList.value.length;
      }
      hasLoaded.value = true;

      // 调试日志：记录红包数据加载结果
    } catch (error) {
      redPacketList.value = [];
      currentRedPacketIndex.value = 0;
      hasLoaded.value = false;
      redPacketErrorMessage.value = error instanceof Error ? error.message : '红包奖励加载失败';
      console.error('[useLiveRedPacket] 红包奖励加载失败:', error);
    } finally {
      isRedPacketLoading.value = false;
    }
  }

  /**
   * 回滚红包发放状态，使该红包可被重试。
   */
  function rollbackIssuedPacket(packetKey: string) {
    issuedPacketKeys.delete(packetKey);
    const rollbackIndex = redPacketList.value.findIndex((item) => createPacketKey(item) === packetKey);
    if (rollbackIndex >= 0) {
      redPacketList.value[rollbackIndex] = {
        ...redPacketList.value[rollbackIndex],
        isReceived: false
      };
    }
  }

  /**
   * 上报观看进度并等待服务端处理完成，再执行领取操作。
   * 上报失败不阻断领取流程（降级继续）。
   */
  async function flushAndWait(): Promise<void> {
    try {
      await flushWatchProgress();
    } catch (error) {
      console.warn('[useLiveRedPacket] 观看进度上报失败，降级继续:', error);
      return;
    }
    // 等待服务端处理上报数据
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  async function issueCurrentRedPacket(packet: JTLiveRedPacketItem, packetKey: string) {
    console.log('[useLiveRedPacket] 🔍 issueCurrentRedPacket 开始:', {
      packetKey,
      issuedPacketKeys: Array.from(issuedPacketKeys),
      hasIssued: issuedPacketKeys.has(packetKey),
      hbType: packet.hbType,
      tplLevelId: packet.tplLevelId,
      courseId: liveCourseDetailReactive.id,
      videoEntityId: liveCourseDetailReactive.videoEntityId
    });

    if (issuedPacketKeys.has(packetKey)) {
      console.log('[useLiveRedPacket] ⚠️ 红包已发放，跳过:', { packetKey });
      return;
    }

    issuedPacketKeys.add(packetKey);

    // 标记当前红包为已发放状态
    const index = redPacketList.value.findIndex((item) => createPacketKey(item) === packetKey);
    if (index >= 0) {
      redPacketList.value[index] = {
        ...redPacketList.value[index],
        isReceived: true
      };
    }

    console.log('[useLiveRedPacket] 🔍 红包类型判断:', {
      hbType: packet.hbType,
      isCompletionRedPacket: packet.hbType === 1,
      isFirstWatchRedPacket: packet.hbType === 3,
      isNormalRedPacket: packet.hbType === 2 || Number(packet.tplLevelId || 0) > 0
    });

    try {
      if (packet.hbType === 1) {
        console.log('[useLiveRedPacket] ✅ 完播红包(hbType=1)，调用 ensureCompletionReward');
        console.log('[useLiveRedPacket] 🔍 flushAndWait 前:', {
          watchedSeconds: watchedSeconds.value,
          syncedWatchSeconds: syncedWatchSeconds.value
        });
        await flushAndWait();
        console.log('[useLiveRedPacket] ✅ flushAndWait 完成，开始调用 ensureCompletionReward');
        await ensureCompletionReward();
        console.log('[useLiveRedPacket] ✅ ensureCompletionReward 完成');
        return;
      }

      if (packet.hbType === 3) {
        console.log('[useLiveRedPacket] ✅ 首次观看红包(hbType=3)');
        if (!liveCourseDetailReactive.videoEntityId) {
          console.log('[useLiveRedPacket] ⚠️ videoEntityId为空，跳过');
          return;
        }

        await flushAndWait();

        // hbType=3 对齐参考链路：通过 videoCompletion 触发首次观看积分发放。
        console.log('[useLiveRedPacket] 🔍 调用 videoCompletion:', {
          courseId: liveCourseDetailReactive.id,
          videoId: liveCourseDetailReactive.videoEntityId,
          type: PointRuleTypeEnum.NEW_REGISTER
        });
        await videoCompletion({
          courseId: liveCourseDetailReactive.id,
          videoId: liveCourseDetailReactive.videoEntityId,
          type: PointRuleTypeEnum.NEW_REGISTER
        });
        console.log('[useLiveRedPacket] ✅ videoCompletion 完成');
        return;
      }

      if (packet.hbType === 2 || Number(packet.tplLevelId || 0) > 0) {
        console.log('[useLiveRedPacket] ✅ 普通红包(hbType=2)，调用 receiveTimeHbRequestPost');
        await flushAndWait();

        console.log('[useLiveRedPacket] 🔍 调用 receiveTimeHbRequestPost:', {
          courseId: liveCourseDetailReactive.id,
          tplLevelId: packet.tplLevelId || undefined
        });
        await receiveTimeHbRequestPost({
          data: {
            courseId: liveCourseDetailReactive.id,
            tplLevelId: packet.tplLevelId || undefined
          }
        });
        console.log('[useLiveRedPacket] ✅ receiveTimeHbRequestPost 完成');
      }
    } catch (error) {
      console.error('[useLiveRedPacket] ❌ 红包奖励发放请求失败:', error);
      // 回滚发放状态，允许下次重试
      rollbackIssuedPacket(packetKey);
      throw error;
    }
  }

  async function activateCurrentRedPacket() {
    console.log('[useLiveRedPacket] 🔍 activateCurrentRedPacket 被调用:', {
      allowRewardPresentation: allowRewardPresentation.value,
      currentRedPacket: currentRedPacket.value,
      packetKey: currentRedPacketKey.value,
      hbType: currentRedPacket.value?.hbType,
      issuedPacketKeys: Array.from(issuedPacketKeys),
      presentedPacketKeys: Array.from(presentedPacketKeys),
      rewardPopupBlocked: rewardPopupBlocked.value
    });

    if (!allowRewardPresentation.value) {
      console.log('[useLiveRedPacket] ⚠️ 奖励展示未开放，跳过自动发放/弹窗');
      return;
    }

    const packet = currentRedPacket.value;
    const packetKey = currentRedPacketKey.value;

    if (!packet || !packetKey) {
      console.log('[useLiveRedPacket] ⚠️ 无当前红包或packetKey，跳过');
      return;
    }

    console.log('[useLiveRedPacket] ✅ 开始发放红包:', {
      hbType: packet.hbType,
      money: packet.money,
      point: packet.point,
      completePoint: packet.completePoint,
      packetKey
    });

    try {
      await issueCurrentRedPacket(packet, packetKey);
      console.log('[useLiveRedPacket] ✅ 红包发放请求完成');
    } catch (error) {
      console.log('[useLiveRedPacket] ⚠️ 红包发放失败:', error);
      // 发放失败，不展示弹窗，已回滚的状态允许下次重试
      return;
    }

    console.log('[useLiveRedPacket] 🔍 检查弹窗展示条件:', {
      rewardPopupBlocked: rewardPopupBlocked.value,
      presentedPacketKeys: Array.from(presentedPacketKeys),
      hasPacketKey: presentedPacketKeys.has(packetKey)
    });

    if (rewardPopupBlocked.value || presentedPacketKeys.has(packetKey)) {
      console.log('[useLiveRedPacket] ⚠️ 弹窗被阻塞或已展示过，跳过:', {
        blocked: rewardPopupBlocked.value,
        presented: presentedPacketKeys.has(packetKey)
      });
      return;
    }

    console.log('[useLiveRedPacket] ✅ 展示红包弹窗');
    presentedPacketKeys.add(packetKey);
    showRedPacketPopup.value = true;
  }

  function moveToNextRedPacket() {
    clearNextPacketTimer();
    showRedPacketPopup.value = false;

    if (!currentRedPacket.value) {
      return;
    }

    currentRedPacketIndex.value += 1;
  }

  function scheduleNextRedPacket(delay = 500) {
    showRedPacketPopup.value = false;

    if (!currentRedPacket.value) {
      clearNextPacketTimer();
      return;
    }

    clearNextPacketTimer();
    nextPacketTimerId = globalTimerRegistry.setTimeout(
      TimerNamespace.ROOM,
      () => {
        nextPacketTimerId = null;
        currentRedPacketIndex.value += 1;
      },
      delay,
      'LiveRedPacket.nextPacket'
    );
  }

  async function openRedPacketPopup() {
    if (!allowRewardPresentation.value) {
      console.log('[useLiveRedPacket] 奖励展示未开放，忽略红包弹窗打开');
      return;
    }

    if (!isRedPacketEnabled.value) {
      return;
    }

    clearNextPacketTimer();
    await activateRedPacketFlow();
    await loadRedPacketList();

    if (!currentRedPacket.value) {
      uni.showToast({
        title: redPacketErrorMessage.value || '当前暂无红包奖励',
        icon: 'none'
      });
      return;
    }

    showRedPacketPopup.value = true;
  }

  function closeRedPacketPopup() {
    if (!currentRedPacket.value) {
      showRedPacketPopup.value = false;
      return;
    }

    const packetKey = createPacketKey(currentRedPacket.value);
    const isIssued = issuedPacketKeys.has(packetKey);

    // ✅ 修复：只有红包已发放才推进索引
    // 区分两种场景：
    // 1. 倒计时期间关闭：红包未发放，只关闭弹窗，保留入口继续倒计时
    // 2. 红包已发放关闭：推进索引，显示下一个红包入口或消失
    if (isIssued) {
      showRedPacketPopup.value = false;
      scheduleNextRedPacket();
    } else {
      // 红包未发放，只关闭弹窗
      showRedPacketPopup.value = false;
    }
  }

  function hideRedPacketPopup() {
    clearNextPacketTimer();
    showRedPacketPopup.value = false;
  }

  function setRedPacketPopupVisible(value: boolean) {
    if (!value) {
      closeRedPacketPopup();
      return;
    }

    void openRedPacketPopup();
  }

  watch(
    () => [
      liveCourseDetailReactive.id,
      liveCourseDetailReactive.playType,
      liveRoomConfigReactive.roleType,
      courseStatus.value,
      isCourseEnded.value
    ],
    () => {
      resetRedPacketState();
    },
    { immediate: true }
  );

  // 监听倒计时零点：仅当本会话内 logicRemainingSeconds 从正数变为 <=0 时标记
  // 这是"会话感知发放"的核心：区分"历史时长已达标"和"本次观看实时达标"
  watch(
    () => redPacketLogicRemainingSeconds.value,
    (current, prev) => {
      if (prev > 0 && current <= 0) {
        hasCountdownExpiredInSession.value = true;
      }
    }
  );

  watch(
    () => [currentWatchSeconds.value, completionThreshold.value, isRedPacketEnabled.value] as const,
    ([watchSecondsValue, threshold, enabled]) => {
      if (!enabled || threshold <= 0 || hasTriggeredCompletionFallbackRefresh) {
        return;
      }

      // 参考链路：完播后 +300 秒做一次兜底刷新，防止弱网场景遗漏红包状态同步。
      if (watchSecondsValue >= threshold + 300) {
        hasTriggeredCompletionFallbackRefresh = true;
        void loadRedPacketList(true);
      }
    },
    { immediate: true }
  );

  watch(
    () => [isRedPacketEnabled.value, liveCourseDetailReactive.id, liveCourseDetailReactive.playType] as const,
    ([enabled, courseId]) => {
      if (!enabled || !courseId) {
        return;
      }

      // 红包入口需要在课程切换后立即重新激活，否则会出现“直播结束后才看到入口”的时序问题。
      void activateRedPacketFlow();
    },
    { immediate: true }
  );

  watch(
    () => allowRewardPresentation.value,
    (allowed) => {
      if (!allowed) {
        hideRedPacketPopup();
      }
    }
  );

  // 🔍 诊断日志：发放触发 watcher
  // ✅ v2.2.1 优化：节流日志输出，避免每秒触发导致日志泛滥
  // 只在关键时刻输出：条件满足、剩余秒数到达关键节点（60/30/10/0秒）
  let lastLoggedRemainingSeconds = -1;
  const LOG_THRESHOLD_SECONDS = [60, 30, 10, 0]; // 关键节点

  watch(
    () =>
      [
        currentRedPacketKey.value,
        redPacketLogicRemainingSeconds.value,
        rewardPopupBlocked.value,
        allowRewardPresentation.value
      ] as const,
    ([packetKey, logicRemainingSeconds, blocked, allowPresentation]) => {
      // ✅ 节流诊断日志：只在关键时刻输出
      const shouldLog =
        LOG_THRESHOLD_SECONDS.includes(logicRemainingSeconds) ||
        (lastLoggedRemainingSeconds !== logicRemainingSeconds && logicRemainingSeconds <= 10) ||
        (logicRemainingSeconds <= 0 && lastLoggedRemainingSeconds > 0);

      if (shouldLog) {
        lastLoggedRemainingSeconds = logicRemainingSeconds;
        console.log('[useLiveRedPacket] 🔍 发放条件检查:', {
          packetKey,
          logicRemainingSeconds,
          blocked,
          allowPresentation,
          currentWatchSeconds: currentWatchSeconds.value,
          completionThreshold: completionThreshold.value,
          hbType: currentRedPacket.value?.hbType,
          hbReceiveTime: currentRedPacket.value?.hbReceiveTime,
          isTracking: isTracking.value,
          watchedSeconds: watchedSeconds.value,
          syncedWatchSeconds: syncedWatchSeconds.value
        });
      }

      // 恢复倒计时时，UI 展示用的 redPacketRemainingSeconds 可能会在重建目标时间戳前短暂为 0，
      // 如果直接消费这个值，会把”尚未到点的下一个红包”误判成可自动发放。
      // 这里统一改为消费业务口径的逻辑剩余时长，避免恢复场景误弹奖励弹窗。
      if (!allowPresentation || !packetKey || logicRemainingSeconds > 0 || blocked) {
        // ✅ 节流日志：只在状态变化时输出
        // if (shouldLog || lastLoggedRemainingSeconds <= 0) {
        //   console.log('[useLiveRedPacket] ⚠️ 发放条件不满足:', {
        //     reason: !allowPresentation ? 'allowPresentation=false'
        //       : !packetKey ? 'packetKey空'
        //       : logicRemainingSeconds > 0 ? `剩余${logicRemainingSeconds}秒`
        //       : blocked ? '弹窗阻塞' : '未知',
        //   })
        // }
        return;
      }

      // 倒计时未启动时 watchedSeconds=0，remainingSeconds 为初始值 0，
      // 不应触发自动发放。这里同样使用合并后的进度值，避免首进回放时
      // 服务端已有 watchTime，但本地尚未开始 tick 导致奖励链路被错误拦截。
      if (currentWatchSeconds.value <= 0) {
        console.log('[useLiveRedPacket] ⚠️ 观看时长为0，跳过发放');
        return;
      }

      // 已发放/已展示的红包直接跳过，避免错误恢复后 flushWatchProgress
      // 更新 watchedSeconds 触发响应式依赖循环导致反复调用 activateCurrentRedPacket
      if (issuedPacketKeys.has(packetKey) || presentedPacketKeys.has(packetKey)) {
        return
      }

      // 倒计时零点守卫：必须本会话内倒计时经历过从正数到<=0的过程才允许自动发放
      // 避免观看时长从服务端恢复后立即满足条件而误弹窗
      if (!hasCountdownExpiredInSession.value) {
        if (shouldLog) {
          console.log('[useLiveRedPacket] ⚠️ 非本会话倒计时归零，跳过发放');
        }
        return;
      }

      console.log('[useLiveRedPacket] ✅ 发放条件满足，触发发放');
      void activateCurrentRedPacket();
    },
    { immediate: true }
  );

  // ============================================
  // 统一领域动作接口（与 useCompletionReward 保持一致）
  // ============================================

  /**
   * 统一暂停奖励活动（领域动作别名）
   *
   * @description
   * 与 useCompletionReward 保持接口一致性，
   * 让 features 层只需调用 pauseActivity 而无需感知内部实现细节。
   */
  function pauseActivity(): void {
    pauseCountdown();
  }

  function resumePausedCountdownIfNeeded(reason: string): void {
    if (!isTracking.value) {
      console.log('[useLiveRedPacket] 恢复倒计时跳过：未进入有效计时状态', { reason });
      if (countdownTargetTimestamp > 0) {
        pendingResumeReason = reason;
        console.log('[useLiveRedPacket] 记录延迟恢复请求，等待 isTracking 变为 true', { pendingResumeReason });
      }
      return;
    }

    if (!currentRedPacket.value) {
      console.log('[useLiveRedPacket] 恢复倒计时跳过：当前无待处理红包', {
        reason,
        hasLoaded: hasLoaded.value
      });
      return;
    }

    if (countdownTargetTimestamp > 0 && redPacketRemainingSeconds.value > 0) {
      console.log('[useLiveRedPacket] 恢复倒计时跳过：倒计时已在运行', {
        remainingSeconds: redPacketRemainingSeconds.value,
        reason
      });
      return;
    }

    startRedPacketCountdown();
  }

  /**
   * 统一恢复奖励活动（领域动作别名）
   *
   * @description
   * 除初始化兜底外，恢复场景只恢复“暂停态”倒计时，
   * 不再做强制刷新，避免错误恢复/页面恢复时清空本地已发放标记，
   * 导致同一红包被重复发放或重复弹窗。
   *
   * @param reason 恢复原因，用于诊断日志
   */
  async function resumeActivity(reason?: string): Promise<void> {
    const resolvedReason = reason || 'resume-activity';

    if (!hasLoaded.value) {
      console.log('[useLiveRedPacket] 恢复时红包列表尚未加载，执行非强制激活', {
        reason: resolvedReason
      });
      await activateRedPacketFlow();
      return;
    }

    if (!isRedPacketLightweightResume(resolvedReason)) {
      console.log('[useLiveRedPacket] 非初始化恢复场景，仅恢复暂停态，不强制刷新红包链路', {
        reason: resolvedReason
      });
    }

    resumePausedCountdownIfNeeded(resolvedReason);
  }

  // ==================== v3.1.1 新增：isTracking 变化后自动恢复 ====================
  /**
   * 延迟恢复请求记录
   *
   * @description
   * 当恢复因 isTracking=false 被跳过时，记录恢复请求。
   * watcher 监听 isTracking 变化后自动执行恢复。
   */
  let pendingResumeReason: string | null = null;

  /**
   * 监听 isTracking 变化，当它变为 true 时自动恢复延迟的倒计时
   *
   * @description
   * 解决问题 3：小窗口恢复后奖励倒计时不恢复
   * 场景：页面恢复时 isTracking 暂时为 false（等待播放验证），导致 resumeActivity 跳过恢复
   * 当播放稳定后 isTracking 变为 true，需要自动恢复倒计时
   */
  watch(
    () => isTracking.value,
    (tracking, prevTracking) => {
      // 从 false 变为 true 且有延迟恢复请求
      if (tracking && !prevTracking && pendingResumeReason) {
        console.log('[useLiveRedPacket] isTracking 变为 true，执行延迟恢复', {
          reason: pendingResumeReason
        });

        // 检查倒计时是否需要启动
        if (countdownTargetTimestamp > 0 && redPacketRemainingSeconds.value <= 0) {
          startRedPacketCountdown();
        }

        pendingResumeReason = null;
      }
    }
  );

  return {
    showRedPacketEntry,
    redPacketEntryLabel,
    showRedPacketPopup,
    isRedPacketLoading,
    redPacketErrorMessage,
    currentRedPacket,
    redPacketRemainingSeconds,
    redPacketStatusTitle,
    redPacketStatusText,
    activateRedPacketFlow,
    loadRedPacketList,
    openRedPacketPopup,
    closeRedPacketPopup,
    hideRedPacketPopup,
    setRedPacketPopupVisible,
    pauseCountdown,
    // ✅ 统一领域动作接口
    pauseActivity,
    resumeActivity
  };
}
