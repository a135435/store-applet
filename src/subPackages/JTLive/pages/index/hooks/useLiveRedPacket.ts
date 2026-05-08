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
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { hbCountdownRequestPost, receiveTimeHbRequestPost } from '@/services/api/S/stream';
import { PointRuleTypeEnum, videoCompletion } from '@/services/api/S/points';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { useEventBus } from '@/subPackages/JTLive/core/event/bus';
import { InteractionEvents, LiveEvents } from '@/subPackages/JTLive/core/event/types';
import { formatRemainingDuration } from '@/subPackages/JTLive/core/utils';
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course';
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role';
import type { JTLiveRedPacketItem } from '@/subPackages/JTLive/types/marketing';
import type { JTLiveCourseDetail, JTLiveRoomConfig, JTLiveSystemVar } from '@/subPackages/JTLive/types/room';
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils';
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
  /** 系统变量（含 isOpenMall 等全局开关） */
  liveSystemVarReactive: JTLiveSystemVar;
  flushWatchProgress: () => Promise<void>;
  ensureCompletionReward: () => Promise<{ isTerminalState: boolean }>;
}

type WatchingRewardPacketType = 'current' | 'money' | 'point'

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

function isMoneyRewardPacket(item: JTLiveRedPacketItem) {
  return item.money > 0
}

function isPointRewardPacket(item: JTLiveRedPacketItem) {
  return item.point > 0 || item.completePoint > 0
}

function normalizeGroupMgrId(value: unknown): string {
  return String(value ?? '').trim()
}

function isUnboundGroupMgrId(value: unknown): boolean {
  const id = normalizeGroupMgrId(value)
  return !id || id === '1000'
}

/**
 * 获取奖励项的业务目标时长。
 *
 * @description
 * - 完播红包（hbType=1）统一使用完播阈值；
 * - 其余观看奖励继续使用服务端下发的 hbReceiveTime。
 *
 * 这样可以保证：
 * 1. 红包主弹窗与完播奖励链路使用同一套时间口径；
 * 2. point 入口单独预览倒计时时，也能复用同一份目标时长计算。
 */
function getPacketEffectiveTarget(
  packet: JTLiveRedPacketItem | null | undefined,
  completionThreshold: number,
) {
  if (!packet) {
    return 0
  }

  return packet.hbType === 1 ? completionThreshold : packet.hbReceiveTime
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
    liveSystemVarReactive,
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
  // 暂停冻结：页面暂离时冻结 currentWatchSeconds，防止恢复时服务端同步导致倒计时跳变
  let isPausedForPageHide = false;
  let frozenCurrentWatchSeconds = 0;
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

  const issuedPacketKeys = new Set<string>();
  const consumedPacketKeys = new Set<string>();
  const serverReceivedPacketKeys = new Set<string>();
  const presentedPacketKeys = new Set<string>();
  // ✅ 响应式版本号：consumedPacketKeys / serverReceivedPacketKeys 变更时递增，
  // 驱动 remainingRewardQueue 重新计算，确保积分/红包领取后入口图标及时消失。
  const rewardQueueVersion = ref(0);
  let hasRequestedNewRegisterViewType = false;
  let hasTriggeredCompletionFallbackRefresh = false;
  // 请求版本号：用于丢弃课程切换、播放类型切换后的旧响应，避免旧数据把新状态覆盖回去
  let redPacketLoadVersion = 0;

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
    // 对齐录播和完播奖励：isOpenMall 未开启时隐藏红包/积分入口
    if (!liveSystemVarReactive.isOpenMall) {
      return false;
    }
    if (!isBusinessDataAllowed(courseStatus)) {
      return false;
    }
    // 对齐录播：绑定会员按 groupMgrId 匹配，未绑定会员不拦截
    const userGroupMgrId = normalizeGroupMgrId(userStore.userInfo?.groupMgrId);
    const courseGroupMgrId = normalizeGroupMgrId(liveCourseDetailReactive.groupMgrId);
    if (
      !isUnboundGroupMgrId(userGroupMgrId) &&
      courseGroupMgrId &&
      userGroupMgrId !== courseGroupMgrId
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
    // ✅ 暂停冻结：页面暂离期间返回冻结值，防止 base 值被外部更新导致倒计时跳变
    if (isPausedForPageHide) {
      return frozenCurrentWatchSeconds;
    }

    // 模式感知的时间计算：
    // - 真直播：rewardWatchSeconds 是纯会话增量（已减 baseline）
    //   使用 base + increment，避免刷新后历史值压住实时增量
    // - 录播/回放：rewardWatchSeconds = 原始 watchedSeconds，已包含历史
    //   使用 max 避免双算（base 的值已包含在 watchedSeconds 中）
    const isTrueLive = liveCourseDetailReactive.playType === 1
      && liveCourseDetailReactive.hasLivePlayback !== 1;

    if (isTrueLive) {
      const baseWatchSeconds = Math.max(
        normalizeNumber(syncedWatchSeconds.value),
        normalizeNumber(liveCourseDetailReactive.watchSec),
      );
      return Math.max(0, baseWatchSeconds + normalizeNumber(watchedSeconds.value));
    }

    return Math.max(
      normalizeNumber(syncedWatchSeconds.value),
      normalizeNumber(liveCourseDetailReactive.watchSec),
      normalizeNumber(watchedSeconds.value),
    );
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
    const effectiveTarget = getPacketEffectiveTarget(currentRedPacket.value, completionThreshold.value)
    return Math.max(0, Math.ceil(effectiveTarget - currentWatchSeconds.value))
  });

  function isPacketConsumed(packet: JTLiveRedPacketItem) {
    return consumedPacketKeys.has(createPacketKey(packet));
  }

  function isPacketServerReceived(packet: JTLiveRedPacketItem) {
    return serverReceivedPacketKeys.has(createPacketKey(packet));
  }

  function canStayInRewardQueue(packet: JTLiveRedPacketItem) {
    return !isPacketConsumed(packet) && !isPacketServerReceived(packet);
  }

  /**
   * 将已被统一业务接口处理过的奖励项批量标记为"服务端已接收"。
   *
   * @description
   * 某些积分奖励并不是通过红包链路自己的 receive API 逐条领取，
   * 而是由统一积分接口一次性完成发放（例如：
   * - hbType=1 完播积分；
   * - hbType=3 首次观看积分）。
   *
   * 这类奖励在红包队列里可能仍保留一条 point 项。
   * 若不在本地同步标记为已接收，红包关闭后积分入口还会继续残留显示。
   */
  function markServerReceivedRewards(matcher: (packet: JTLiveRedPacketItem) => boolean) {
    let changed = false

    redPacketList.value.forEach((item) => {
      if (!matcher(item)) {
        return
      }

      const key = createPacketKey(item)
      if (serverReceivedPacketKeys.has(key)) {
        return
      }

      serverReceivedPacketKeys.add(key)
      changed = true
    })

    if (changed) {
      rewardQueueVersion.value++
    }
  }

  function findRewardPacketIndex(type: WatchingRewardPacketType) {
    if (type === 'current') {
      const currentPacket = redPacketList.value[currentRedPacketIndex.value]
      if (currentPacket && canStayInRewardQueue(currentPacket)) {
        return currentRedPacketIndex.value
      }

      return redPacketList.value.findIndex(packet => canStayInRewardQueue(packet))
    }

    const matcher = type === 'money' ? isMoneyRewardPacket : isPointRewardPacket
    return redPacketList.value.findIndex(packet => canStayInRewardQueue(packet) && matcher(packet))
  }

  /**
   * 将“当前奖励指针”切换到指定类型的奖励项。
   *
   * @description
   * 这是一个会影响红包主链路的显式动作：
   * - 会改写 currentRedPacket；
   * - 会连带影响主弹窗内容、自动发放和关闭后的队列推进。
   *
   * 因此它只应在“真正打开某类奖励弹窗”时调用，
   * 不能用于积分入口的被动预览/倒计时展示。
   */
  function selectRewardPacket(type: WatchingRewardPacketType = 'current') {
    const nextIndex = findRewardPacketIndex(type)
    if (nextIndex < 0) {
      if (type === 'current') {
        currentRedPacketIndex.value = redPacketList.value.length
      }
      return false
    }

    currentRedPacketIndex.value = nextIndex
    return true
  }

  function normalizeCurrentRedPacketPointer() {
    if (!redPacketList.value.length) {
      currentRedPacketIndex.value = 0;
      return;
    }

    selectRewardPacket('current')
  }

  const remainingRewardQueue = computed(() => {
    // ✅ 依赖 rewardQueueVersion：当 consumedPacketKeys / serverReceivedPacketKeys
    // 变更时版本号递增，确保此 computed 重新执行 filter，排除已领取/已接收的奖励。
    void rewardQueueVersion.value;
    return redPacketList.value.filter(packet => canStayInRewardQueue(packet));
  });

  const currentMoneyRewardPacket = computed(() => {
    return remainingRewardQueue.value.find(packet => isMoneyRewardPacket(packet)) || null;
  });

  const currentPointRewardPacket = computed(() => {
    return remainingRewardQueue.value.find(packet => isPointRewardPacket(packet)) || null;
  });

  // point 入口自己的倒计时口径：
  // 仅用于“积分入口 / 积分倒计时弹层”的展示，不改动红包主指针，
  // 避免用户只是看积分倒计时，就把 currentRedPacket 切到 point 奖励上。
  const pointRewardLogicRemainingSeconds = computed(() => {
    const effectiveTarget = getPacketEffectiveTarget(currentPointRewardPacket.value, completionThreshold.value)
    return Math.max(0, Math.ceil(effectiveTarget - currentWatchSeconds.value))
  })

  const showWatchingRewardEntry = computed(() => {
    if (!allowRewardPresentation.value) {
      return false;
    }

    if (currentWatchSeconds.value <= 0) {
      return false;
    }

    if (!isRedPacketEnabled.value) {
      return false;
    }

    return remainingRewardQueue.value.length > 0;
  });

  const hasPendingMoneyReward = computed(() => {
    // 红包入口与积分入口解耦：只要剩余队列里仍有现金奖励，就允许保留红包入口。
    // 入口展示不再依赖当前指针，避免积分奖励存在时把红包入口挤掉。
    return !!currentMoneyRewardPacket.value;
  });

  const hasPendingPointReward = computed(() => {
    // 同上：积分入口也按“剩余队列是否仍有积分奖励”独立展示。
    return !!currentPointRewardPacket.value;
  });

  const showRedPacketEntry = computed(() => {
    return showWatchingRewardEntry.value && hasPendingMoneyReward.value;
  });

  const redPacketEntryLabel = computed(() => {
    if (!currentRedPacket.value) {
      return '红包';
    }

    // ✅ 单一数据源：直接使用逻辑剩余时间
    // 倒计时随观看进度自然变化，观看暂停则倒计时暂停
    if (redPacketLogicRemainingSeconds.value > 0) {
      return formatCountdownLabel(redPacketLogicRemainingSeconds.value);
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

    // ✅ 使用逻辑剩余时间判断状态
    if (redPacketLogicRemainingSeconds.value > 0) {
      return currentRedPacket.value.money > 0 ? '红包解锁中' : '积分解锁中';
    }

    return currentRedPacket.value.money > 0 ? '红包已到账' : '积分已到账';
  });

  const redPacketStatusText = computed(() => {
    if (!currentRedPacket.value) {
      return '当前暂无可领取的观看奖励';
    }

    // ✅ 使用逻辑剩余时间判断状态
    if (redPacketLogicRemainingSeconds.value > 0) {
      return currentRedPacket.value.money > 0
        ? `继续观看 ${formatRemainingDuration(redPacketLogicRemainingSeconds.value)}后，红包将自动发放`
        : `继续观看 ${formatRemainingDuration(redPacketLogicRemainingSeconds.value)}后，积分奖励将自动发放`;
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
    consumedPacketKeys.clear();
    serverReceivedPacketKeys.clear();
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
      // ✅ 强制刷新前先关闭弹窗，避免数据清空后弹窗短暂渲染"暂无奖励"
      showRedPacketPopup.value = false;
      issuedPacketKeys.clear();
      consumedPacketKeys.clear();
      serverReceivedPacketKeys.clear();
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

      // 强制刷新后无需手动重启倒计时
      // redPacketLogicRemainingSeconds 是 computed，随数据变化自动更新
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
    // 固化本次请求上下文，返回时再二次比对，避免异步回包落到错误的直播/录播上下文
    const requestVersion = ++redPacketLoadVersion;
    const requestCourseId = String(liveCourseDetailReactive.id || '');
    const requestPlayType = Number(liveCourseDetailReactive.playType || 0) === 0 ? 0 : 1;

    try {
      const playType = requestPlayType;
      const shouldUseNewRegisterViewType = shouldRequestNewRegisterViewType();
      const response: any = await hbCountdownRequestPost({
        data: {
          courseId: liveCourseDetailReactive.id,
          playType,
          ...(shouldUseNewRegisterViewType ? { viewType: PointRuleTypeEnum.NEW_REGISTER } : {})
        }
      });

      const currentPlayType = Number(liveCourseDetailReactive.playType || 0) === 0 ? 0 : 1;
      // 课程切换、播放类型切换、总开关关闭后，旧请求结果直接丢弃
      if (
        !isRedPacketEnabled.value
        || requestCourseId !== String(liveCourseDetailReactive.id || '')
        || requestPlayType !== currentPlayType
      ) {
        return;
      }

      if (shouldUseNewRegisterViewType) {
        markFirstWatchRewardRequested();
      }

      syncedWatchSeconds.value = Math.max(
        normalizeNumber(response?.watchTime),
        normalizeNumber(liveCourseDetailReactive.watchSec),
      );
      // ✅ 数据替换前先关闭弹窗，防止完播兜底刷新等场景中弹窗短暂渲染空状态
      showRedPacketPopup.value = false;
      redPacketList.value = normalizeRedPacketList(response?.hbTimeInfoList);
      serverReceivedPacketKeys.clear();
      redPacketList.value.forEach((item) => {
        if (item.isReceived) {
          serverReceivedPacketKeys.add(createPacketKey(item));
        }
      });
      // 防御：如果所有奖励均已被服务端标记为已领取，强制将所有条目加入 serverReceivedPacketKeys
      // 避免后端返回 isReceived=true 但 isAvailability=1 导致 normalizeRedPacketList 仍保留条目
      const hasAnyUnreceived = redPacketList.value.some(item => !serverReceivedPacketKeys.has(createPacketKey(item)));
      if (!hasAnyUnreceived && redPacketList.value.length > 0) {
        redPacketList.value.forEach((item) => {
          serverReceivedPacketKeys.add(createPacketKey(item));
        });
        rewardQueueVersion.value++;
      }
      normalizeCurrentRedPacketPointer();
      hasLoaded.value = true;

      // 调试日志：记录红包数据加载结果
    } catch (error) {
      const currentPlayType = Number(liveCourseDetailReactive.playType || 0) === 0 ? 0 : 1;
      // 错误态同样只处理当前上下文，避免旧请求把新页面清空
      if (
        !isRedPacketEnabled.value
        || requestCourseId !== String(liveCourseDetailReactive.id || '')
        || requestPlayType !== currentPlayType
      ) {
        return;
      }

      showRedPacketPopup.value = false;
      redPacketList.value = [];
      currentRedPacketIndex.value = 0;
      hasLoaded.value = false;
      redPacketErrorMessage.value = error instanceof Error ? error.message : '红包奖励加载失败';
      console.error('[useLiveRedPacket] 红包奖励加载失败:', error);
    } finally {
      // 仅允许最后一次请求关闭 loading，避免旧请求提前收口造成界面闪动
      if (requestVersion === redPacketLoadVersion) {
        isRedPacketLoading.value = false;
      }
    }
  }

  /**
   * 回滚红包发放状态，使该红包可被重试。
   */
  function rollbackIssuedPacket(packetKey: string) {
    issuedPacketKeys.delete(packetKey);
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
        const completionRewardResult = await ensureCompletionReward();
        console.log('[useLiveRedPacket] ✅ ensureCompletionReward 完成');

        // 仅当完播积分链路已明确进入终态时，才回收队列中的同类 point 项。
        // 避免弱网/接口异常时，用户实际未领取成功，但前端已提前把入口吞掉。
        if (completionRewardResult.isTerminalState) {
          markServerReceivedRewards(item => item.hbType === 1 && isPointRewardPacket(item))
        }

        return;
      }

      if (packet.hbType === 3) {
        console.log('[useLiveRedPacket] ✅ 首次观看红包(hbType=3)');
        if (!liveCourseDetailReactive.videoEntityId) {
          console.log('[useLiveRedPacket] ⚠️ videoEntityId为空，回滚发放状态并跳过');
          rollbackIssuedPacket(packetKey);
          // ✅ 标记 consumed 防止 normalizeCurrentRedPacketPointer 不断指向该奖励
          consumedPacketKeys.add(packetKey);
          rewardQueueVersion.value++;
          return;
        }

        await flushAndWait();

        // hbType=3 对齐参考链路：通过 videoCompletion 触发首次观看积分发放。
        console.log('[useLiveRedPacket] 🔍 调用 videoCompletion:', {
          courseId: liveCourseDetailReactive.id,
          videoId: liveCourseDetailReactive.videoEntityId,
          type: PointRuleTypeEnum.NEW_REGISTER
        });
        const resp = await videoCompletion({
          courseId: liveCourseDetailReactive.id,
          videoId: liveCourseDetailReactive.videoEntityId,
          type: PointRuleTypeEnum.NEW_REGISTER
        });
        console.log('[useLiveRedPacket] ✅ videoCompletion 完成');

        // 仅明确成功返回奖励对象时，才认为该积分链路已进入终态。
        // string 文案沿用项目既有语义，仍按业务/异常提示处理，保留后续重试机会。
        if (resp != null && typeof resp !== 'string') {
          markServerReceivedRewards(item => item.hbType === 3 && isPointRewardPacket(item))
        }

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
      console.log('[useLiveRedPacket] ⚠️ 弹窗被阻塞或已展示过:', {
        blocked: rewardPopupBlocked.value,
        presented: presentedPacketKeys.has(packetKey)
      });
      // 弹窗被阻塞但奖励已发放（如：刚关闭上一个红包弹窗，关闭动画期间触发了下一个发放）
      // 延迟重试展示，确保用户能看到奖励结果
      if (rewardPopupBlocked.value && !presentedPacketKeys.has(packetKey)) {
        presentedPacketKeys.add(packetKey);
        globalTimerRegistry.setTimeout(
          TimerNamespace.ROOM,
          () => {
            if (!rewardPopupBlocked.value && currentRedPacketKey.value === packetKey) {
              console.log('[useLiveRedPacket] ✅ 延迟展示红包弹窗（阻塞已解除）');
              showRedPacketPopup.value = true;
            }
          },
          500,
          'delayed-red-packet-popup',
        );
      }
      return;
    }

    console.log('[useLiveRedPacket] ✅ 展示红包弹窗');
    presentedPacketKeys.add(packetKey);
    showRedPacketPopup.value = true;
  }

  function consumeCurrentRedPacket() {
    clearNextPacketTimer();

    if (!currentRedPacket.value) {
      showRedPacketPopup.value = false;
      normalizeCurrentRedPacketPointer();
      return;
    }

    const key = createPacketKey(currentRedPacket.value);
    consumedPacketKeys.add(key);
    rewardQueueVersion.value++;
    showRedPacketPopup.value = false;

    // ✅ 延迟推进指针到下一帧，避免关闭动画期间弹窗内容闪切到下一个红包
    nextTick(() => {
      normalizeCurrentRedPacketPointer();
    });
  }

  async function openRedPacketPopup(type: WatchingRewardPacketType = 'current') {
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
    if (!selectRewardPacket(type)) {
      normalizeCurrentRedPacketPointer();
    }

    if (!currentRedPacket.value) {
      // 所有红包已领取完毕，不再弹出提示 toast，入口通过 computed 自动隐藏
      // 对齐录播：红包领完后入口消失，而非点击后提示"暂无红包奖励"
      console.log('[useLiveRedPacket] 无当前红包，静默返回');
      return;
    }

    // 当当前奖励已就绪（倒计时已归零），走领取+弹窗流程
    // 解决：手动点击入口时，如果 remainingSeconds <= 0，
    // 仅 showRedPacketPopup 不会触发 issueCurrentRedPacket，
    // 导致弹窗显示"已到账"文案但实际未调用领取 API
    if (redPacketLogicRemainingSeconds.value <= 0) {
      await activateCurrentRedPacket();
      return;
    }

    showRedPacketPopup.value = true;
  }

  function closeRedPacketPopup() {
    if (!currentRedPacket.value) {
      showRedPacketPopup.value = false;
      normalizeCurrentRedPacketPointer();
      return;
    }

    const packetKey = createPacketKey(currentRedPacket.value);
    const isIssued = issuedPacketKeys.has(packetKey);

    // ✅ 修复：只有红包已发放才推进索引
    // 区分两种场景：
    // 1. 倒计时期间关闭：红包未发放，只关闭弹窗，保留入口继续倒计时
    // 2. 红包已发放关闭：推进索引，显示下一个红包入口或消失
    if (isIssued) {
      consumeCurrentRedPacket();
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
      if (!enabled) {
        // 开关关闭后立即清空本地入口/弹窗状态，避免沿用上一门课或上一轮请求的残留数据
        resetRedPacketState();
        return;
      }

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

      // 使用 redPacketLogicRemainingSeconds（业务口径的逻辑剩余时长）
      // 作为唯一数据源判断发放条件，避免恢复场景误弹奖励弹窗。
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

      // 对于 hbType=3 / target<=0 这类“即时发放”的奖励，不要求当前观看秒数必须 > 0，
      // 否则首次观看积分会在播放器刚启动时被错误拦截，只能等用户手动点开。
      const effectiveTarget = currentRedPacket.value?.hbType === 1
        ? completionThreshold.value
        : (currentRedPacket.value?.hbReceiveTime ?? 0);
      const allowImmediateIssueAtZeroWatch = effectiveTarget <= 0;

      if (currentWatchSeconds.value <= 0 && !allowImmediateIssueAtZeroWatch) {
        console.log('[useLiveRedPacket] ⚠️ 观看时长为0，跳过发放');
        return;
      }

      // 已发放/已展示的红包直接跳过，避免错误恢复后 flushWatchProgress
      // 更新 watchedSeconds 触发响应式依赖循环导致反复调用 activateCurrentRedPacket
      if (issuedPacketKeys.has(packetKey) || presentedPacketKeys.has(packetKey)) {
        return;
      }

      // 倒计时零点守卫：必须本会话内倒计时经历过从正数到<=0的过程才允许自动发放
      // 避免观看时长从服务端恢复后立即满足条件而误弹窗
      // 例外：目标时间为 0 的奖励（如首次观看 hbType=3），无需等待倒计时归零，
      // 因为其 hbReceiveTime=0，倒计时从未为正数，不应被守卫拦截
      if (!hasCountdownExpiredInSession.value) {
        if (effectiveTarget > 0) {
          if (shouldLog) {
            console.log('[useLiveRedPacket] ⚠️ 非本会话倒计时归零，跳过发放');
          }
          return;
        }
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
   * 无需手动暂停倒计时：redPacketLogicRemainingSeconds 是 computed，
   * 当观看进度（watchedSeconds）暂停时自动停止递减。
   * 仅清理下一个红包推进定时器。
   */
  function pauseActivity(): void {
    // 冻结当前观看秒数，防止暂停期间 base 值外部更新导致倒计时跳变
    frozenCurrentWatchSeconds = currentWatchSeconds.value;
    isPausedForPageHide = true;
    clearNextPacketTimer();
  }

  /**
   * 判断本次恢复是否需要补一次服务端状态同步。
   *
   * @description
   * iOS 小程序从隐藏页恢复时，奖励入口和倒计时可能落后于服务端最新状态：
   * - 本地倒计时暂停期间，服务端可能已经推进了奖励状态；
   * - 仅依赖本地 watchedSeconds 恢复，可能出现“入口还在 / 倒计时没恢复”的错觉。
   *
   * 这里仅在页面级恢复场景补一次轻量刷新，避免把初始化、IM 推送等其它链路都放大成强制重置。
   */
  function shouldSyncRewardStateOnResume(reason?: string): boolean {
    const normalizedReason = String(reason || '').toLowerCase();
    return normalizedReason.includes('page-show')
      || normalizedReason.includes('audio-end')
      || normalizedReason.includes('network-up');
  }

  /**
   * 统一恢复奖励活动（领域动作别名）
   *
   * @description
   * 无需手动恢复倒计时：redPacketLogicRemainingSeconds 是 computed，
   * 当观看进度（watchedSeconds）恢复时自动继续递减。
   * 仅处理未加载场景的初始化兜底。
   *
   * @param reason 恢复原因，用于诊断日志
   */
  async function resumeActivity(reason?: string): Promise<void> {
    console.log('[useLiveRedPacket] resumeActivity 被调用', {
      reason: reason || 'resume-activity',
      hasLoaded: hasLoaded.value,
      currentRedPacket: currentRedPacket.value ? {
        hbType: currentRedPacket.value.hbType,
        money: currentRedPacket.value.money,
        key: currentRedPacketKey.value
      } : null,
      logicRemainingSeconds: redPacketLogicRemainingSeconds.value,
      isTracking: isTracking.value,
      watchedSeconds: watchedSeconds.value
    });

    // 先解冻 currentWatchSeconds，恢复实时计算
    isPausedForPageHide = false;

    if (!hasLoaded.value) {
      console.log('[useLiveRedPacket] 恢复时红包列表尚未加载，执行非强制激活', {
        reason: reason || 'resume-activity'
      });
      await activateRedPacketFlow();
      return;
    }

    // redPacketLogicRemainingSeconds 虽然是 computed，
    // 但页面恢复后仍需要补一次服务端状态同步，确保：
    // 1. 当前红包指针重新对齐到最新可处理奖励；
    // 2. 已经失效/已领取的入口及时消失；
    // 3. iOS 隐藏页恢复后，红包/积分倒计时能继续按最新状态展示。
    if (shouldSyncRewardStateOnResume(reason)) {
      // ✅ 保留弹窗状态：loadRedPacketList 内部会关闭弹窗，恢复时应还原
      const wasPopupVisible = showRedPacketPopup.value;
      // ✅ 保留 syncedWatchSeconds：服务端返回的 watchTime 包含暂停期间的时间增量，
      // 直接使用会导致 currentWatchSeconds 跳升，倒计时减少。
      // 恢复时用本地冻结前的值，倒计时从暂停点继续。
      const savedSyncedWatchSeconds = syncedWatchSeconds.value;

      await loadRedPacketList(true);

      // 还原 syncedWatchSeconds，让倒计时从暂停点继续而非跳变
      syncedWatchSeconds.value = savedSyncedWatchSeconds;
      // 还原弹窗
      if (wasPopupVisible) {
        showRedPacketPopup.value = true;
      }

      normalizeCurrentRedPacketPointer();
    }
  }

  return {
    showRedPacketEntry,
    redPacketEntryLabel,
    showRedPacketPopup,
    isRedPacketLoading,
    redPacketErrorMessage,
    currentRedPacket,
    showWatchingRewardEntry,
    hasPendingMoneyReward,
    hasPendingPointReward,
    redPacketLogicRemainingSeconds,
    pointRewardLogicRemainingSeconds,
    redPacketStatusTitle,
    redPacketStatusText,
    activateRedPacketFlow,
    loadRedPacketList,
    selectRewardPacket,
    openRedPacketPopup,
    closeRedPacketPopup,
    consumeCurrentRedPacket,
    hideRedPacketPopup,
    setRedPacketPopupVisible,
    // ✅ 统一领域动作接口
    pauseActivity,
    resumeActivity
  };
}

