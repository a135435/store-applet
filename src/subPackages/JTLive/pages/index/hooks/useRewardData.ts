/**
 * @module pages/index/hooks/useRewardData
 * @description 红包/积分奖励 - 数据获取与规范化层
 *
 * 职责：
 * 1. 调用 hbCountdown API 获取奖励数据
 * 2. 规范化原始数据为 RewardItem[]
 * 3. 拆分为积分列表（point>0）和红包列表（money>0）
 * 4. 管理已领取/已消耗的集合状态
 */

import type { Ref } from 'vue'
import { computed, ref } from 'vue'
import { hbCountdownRequestPost } from '@/services/api/S/stream'
import { PointRuleTypeEnum } from '@/services/api/S/points'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { CourseStatusEnum, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'
import type { JTLiveCourseDetail, JTLiveRoomConfig, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import { FORCE_ACTIVATION_COOLDOWN_MS } from '@/subPackages/JTLive/constants/timing'
import type { HbTimeInfoRaw, RewardItem, RewardTrackItem } from './rewardTypes'
import { HbType } from './rewardTypes'

// ═══════════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════════

function normalizeNumber(value: unknown): number {
  const result = Number(value || 0)
  return Number.isFinite(result) ? result : 0
}

function isReceivedValue(value: unknown): boolean {
  if (value === true || value === 1) return true
  const str = String(value || '').trim().toLowerCase()
  return str === 'true' || str === '1'
}

function createItemKey(item: RewardItem): string {
  return [
    item.hbType,
    item.hbReceiveTime,
    item.money,
    item.point,
    item.completePoint,
    item.completeDay,
    item.tplLevelId,
  ].join('_')
}

/** 规范化后端原始数据为 RewardItem */
function normalizeItem(raw: HbTimeInfoRaw): RewardItem {
  return {
    hbType: normalizeNumber(raw.hbType) as HbType,
    tplLevelId: raw.tplLevelId == null ? '' : String(raw.tplLevelId),
    isAvailability: normalizeNumber(raw.isAvailability) === 1 ? 1 : 0,
    money: normalizeNumber(raw.money),
    point: normalizeNumber(raw.point),
    completePoint: normalizeNumber(raw.completePoint),
    completeDay: normalizeNumber(raw.completeDay),
    hbReceiveTime: normalizeNumber(raw.hbReceiveTime),
    isReceived: isReceivedValue(raw.isReceived),
  }
}

/** 判断是否有任何奖励值 */
function hasRewardValue(item: RewardItem): boolean {
  return item.money > 0 || item.point > 0 || item.completePoint > 0
}

/** 判断是否有积分奖励 */
function hasPoints(item: RewardItem): boolean {
  return item.point > 0 || item.completePoint > 0
}

/** 判断是否有红包奖励 */
function hasMoney(item: RewardItem): boolean {
  return item.money > 0
}

function normalizeGroupMgrId(value: unknown): string {
  return String(value ?? '').trim()
}

function isUnboundGroupMgrId(value: unknown): boolean {
  const id = normalizeGroupMgrId(value)
  return !id || id === '1000'
}

// ═══════════════════════════════════════════════════════════
// Options
// ═══════════════════════════════════════════════════════════

export interface UseRewardDataOptions {
  courseStatus: Ref<CourseStatusEnum>
  isCourseEnded: Ref<boolean>
  isTracking: Ref<boolean>
  liveSystemVarReactive: JTLiveSystemVar
  liveRoomConfigReactive: JTLiveRoomConfig
  liveCourseDetailReactive: JTLiveCourseDetail
}

// ═══════════════════════════════════════════════════════════
// Hook
// ═══════════════════════════════════════════════════════════

export function useRewardData(options: UseRewardDataOptions) {
  const {
    courseStatus,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
  } = options

  const userStore = useUserStoreWithoutSetup()

  // ─── 核心状态 ───
  const rewardList = ref<RewardItem[]>([])
  const syncedWatchSeconds = ref(0)
  const isRewardLoading = ref(false)
  const hasLoaded = ref(false)
  let loadVersion = 0

  // ─── 集合状态 ───
  const issuedKeys = new Set<string>()
  const consumedKeys = new Set<string>()
  const serverReceivedKeys = new Set<string>()
  const presentedKeys = new Set<string>()
  const queueVersion = ref(0)

  // ─── 防重入 ───
  let activationInProgress = false
  let lastForceActivationTime = 0
  let lastLoadCompleteTime = 0
  let hasRequestedNewRegisterViewType = false
  let hasTriggeredCompletionFallbackRefresh = false

  // ─── 启用条件 ───
  const isRewardEnabled = computed(() => {
    if (!liveSystemVarReactive.isOpenMall) return false
    if (!isBusinessDataAllowed(courseStatus)) return false
    const userGroupMgrId = normalizeGroupMgrId(userStore.userInfo?.groupMgrId)
    const courseGroupMgrId = normalizeGroupMgrId(liveCourseDetailReactive.groupMgrId)
    if (
      !isUnboundGroupMgrId(userGroupMgrId)
      && courseGroupMgrId
      && userGroupMgrId !== courseGroupMgrId
    ) return false
    return liveRoomConfigReactive.roleType === RoleTypeEnum.Member
      && !!liveCourseDetailReactive.id
  })

  // ─── 统一待领列表 ───
  /** 待领取列表：isAvailability=1 且有奖励值且未被消费/已领取 */
  const pendingList = computed<RewardTrackItem[]>(() => {
    void queueVersion.value
    return rewardList.value
      .map((raw, index) => ({ raw, sourceIndex: index, key: createItemKey(raw) }))
      .filter(t => t.raw.isAvailability === 1 && hasRewardValue(t.raw) && !consumedKeys.has(t.key) && !serverReceivedKeys.has(t.key))
  })

  /** 当前待领项（队列头部） */
  const currentItem = computed<RewardTrackItem | null>(() => pendingList.value[0] || null)

  // ─── 按类型拆分的列表（deprecated，保留兼容） ───
  /** @deprecated 使用 pendingList 代替 */
  const pointsList = computed<RewardTrackItem[]>(() => {
    void queueVersion.value
    return rewardList.value
      .map((raw, index) => ({ raw, sourceIndex: index, key: createItemKey(raw) }))
      .filter(t => t.raw.isAvailability === 1 && hasPoints(t.raw) && !consumedKeys.has(t.key) && !serverReceivedKeys.has(t.key))
  })

  /** @deprecated 使用 pendingList 代替 */
  const redPacketList = computed<RewardTrackItem[]>(() => {
    void queueVersion.value
    return rewardList.value
      .map((raw, index) => ({ raw, sourceIndex: index, key: createItemKey(raw) }))
      .filter(t => t.raw.isAvailability === 1 && hasMoney(t.raw) && !consumedKeys.has(t.key) && !serverReceivedKeys.has(t.key))
  })

  /** 完播阈值（秒） */
  const completionThreshold = computed(() => {
    if (!liveCourseDetailReactive.id) return 0
    if (liveCourseDetailReactive.playType === 1) {
      return Math.max(0, Number(liveCourseDetailReactive.completionTime || 0))
    }
    return Math.max(0, Math.ceil(liveCourseDetailReactive.duration * (liveRoomConfigReactive.periodPercent / 100)))
  })

  // ─── 集合操作 ───
  function markIssued(key: string) { issuedKeys.add(key) }
  function markConsumed(key: string) { consumedKeys.add(key); queueVersion.value++ }
  function markPresented(key: string) { presentedKeys.add(key) }
  /** 精确标记单个项为 serverReceived（从显示列表移除） */
  function markServerReceived(key: string) { serverReceivedKeys.add(key); queueVersion.value++ }
  function isIssued(key: string) { return issuedKeys.has(key) }
  function isConsumed(key: string) { return consumedKeys.has(key) }
  function isServerReceived(key: string) { return serverReceivedKeys.has(key) }
  function isPresented(key: string) { return presentedKeys.has(key) }

  /** 将已被统一接口处理的奖励项标记为服务端已接收 */
  function markServerReceivedBatch(matcher: (item: RewardItem) => boolean) {
    let changed = false
    rewardList.value.forEach((item) => {
      if (!matcher(item)) return
      const key = createItemKey(item)
      if (serverReceivedKeys.has(key)) return
      serverReceivedKeys.add(key)
      changed = true
    })
    if (changed) queueVersion.value++
  }

  /** 批量标记匹配项为 issued（阻止重复 API 调用，但保留在显示列表中） */
  function markIssuedBatch(matcher: (item: RewardItem) => boolean) {
    rewardList.value.forEach((item) => {
      if (!matcher(item)) return
      issuedKeys.add(createItemKey(item))
    })
  }

  function rollbackIssued(key: string) { issuedKeys.delete(key) }

  /** 判断是否应请求 NEW_REGISTER viewType */
  function shouldRequestNewRegisterViewType(): boolean {
    if (hasRequestedNewRegisterViewType) return false
    if (liveRoomConfigReactive.roleType !== RoleTypeEnum.Member) return false
    const userInfo = userStore.userInfo as Record<string, any> | null
    return Number(userInfo?.isFirstWatchReward ?? 1) === 0
  }

  function markFirstWatchRewardRequested() {
    hasRequestedNewRegisterViewType = true
    const userInfo = userStore.userInfo as Record<string, any> | null
    if (!userInfo || Number(userInfo.isFirstWatchReward ?? 1) !== 0) return
    userStore.setUserInfo({ ...userInfo, isFirstWatchReward: 1 })
  }

  // ─── 数据加载 ───
  function resetState() {
    isRewardLoading.value = false
    rewardList.value = []
    syncedWatchSeconds.value = 0
    hasLoaded.value = false
    issuedKeys.clear()
    consumedKeys.clear()
    serverReceivedKeys.clear()
    presentedKeys.clear()
    hasRequestedNewRegisterViewType = false
    hasTriggeredCompletionFallbackRefresh = false
    lastLoadCompleteTime = 0
    queueVersion.value++
  }

  async function loadRewardData(force = false): Promise<boolean> {
    if (!isRewardEnabled.value) { resetState(); return false }
    if (hasLoaded.value && !force) return true
    // 防御性 cooldown：已加载后 5 秒内拒绝重复 force reload，
    // 防止多个 watcher/事件在同一次初始化中触发冗余请求。
    if (force && hasLoaded.value && Date.now() - lastLoadCompleteTime < 5000) {
      return true
    }

    isRewardLoading.value = true
    const version = ++loadVersion
    const reqCourseId = String(liveCourseDetailReactive.id || '')
    const reqPlayType = Number(liveCourseDetailReactive.playType || 0) === 0 ? 0 : 1

    try {
      const useNewRegister = shouldRequestNewRegisterViewType()
      const response: any = await hbCountdownRequestPost({
        data: {
          courseId: liveCourseDetailReactive.id,
          playType: reqPlayType,
          ...(useNewRegister ? { viewType: PointRuleTypeEnum.NEW_REGISTER } : {}),
        },
      })

      // 丢弃过期响应
      const curPlayType = Number(liveCourseDetailReactive.playType || 0) === 0 ? 0 : 1
      if (!isRewardEnabled.value || reqCourseId !== String(liveCourseDetailReactive.id || '') || reqPlayType !== curPlayType) {
        return false
      }

      if (useNewRegister) markFirstWatchRewardRequested()

      syncedWatchSeconds.value = Math.max(
        normalizeNumber(response?.watchTime),
        normalizeNumber(liveCourseDetailReactive.watchSec),
      )

      // 规范化 + 过滤
      const normalized: RewardItem[] = (Array.isArray(response?.hbTimeInfoList) ? response.hbTimeInfoList : [])
        .map((raw: HbTimeInfoRaw) => normalizeItem(raw))
        .filter(item => item.isAvailability === 1 && hasRewardValue(item))
        .sort((a, b) => a.hbReceiveTime - b.hbReceiveTime)

      rewardList.value = normalized
      if (force) {
        issuedKeys.clear()
        consumedKeys.clear()
        presentedKeys.clear()
      }
      serverReceivedKeys.clear()

      // 同步 isReceived 标记
      normalized.forEach((item) => {
        if (item.isReceived) serverReceivedKeys.add(createItemKey(item))
      })

      // 防御：全部已领取时全部标记
      const hasUnreceived = normalized.some(item => !serverReceivedKeys.has(createItemKey(item)))
      if (!hasUnreceived && normalized.length > 0) {
        normalized.forEach((item) => serverReceivedKeys.add(createItemKey(item)))
      }

      queueVersion.value++
      hasLoaded.value = true
      lastLoadCompleteTime = Date.now()
      return true
    } catch (error) {
      const curPlayType = Number(liveCourseDetailReactive.playType || 0) === 0 ? 0 : 1
      if (!isRewardEnabled.value || reqCourseId !== String(liveCourseDetailReactive.id || '') || reqPlayType !== curPlayType) {
        return false
      }
      rewardList.value = []
      hasLoaded.value = false
      console.error('[useRewardData] 加载失败:', error)
      return false
    } finally {
      if (version === loadVersion) isRewardLoading.value = false
    }
  }

  async function activateRewardFlow(force = false): Promise<boolean> {
    const now = Date.now()
    if (activationInProgress) return false
    if (force && now - lastForceActivationTime < FORCE_ACTIVATION_COOLDOWN_MS) return false

    let preservedSyncedWatchSeconds = 0
    let preservedWatchSecBaseline = 0
    if (force) {
      // 保存当前观看秒数基线，防止回放切换时丢失（Issue 5）
      preservedSyncedWatchSeconds = syncedWatchSeconds.value
      // Bug 6 修复：保存课程详情中的历史观看时长，防止回放重入时基线丢失
      preservedWatchSecBaseline = Number(liveCourseDetailReactive.watchSec || 0)
      issuedKeys.clear()
      consumedKeys.clear()
      serverReceivedKeys.clear()
      presentedKeys.clear()
      hasLoaded.value = false
      rewardList.value = []
      syncedWatchSeconds.value = 0
      lastForceActivationTime = now
      queueVersion.value++
    }

    if (!force && hasLoaded.value) return true

    activationInProgress = true
    try {
      const result = await loadRewardData(force)
      // 取服务器值与本地保存值的最大值，防止回放切换时基线丢失
      if (force && preservedSyncedWatchSeconds > 0) {
        syncedWatchSeconds.value = Math.max(
          syncedWatchSeconds.value,
          preservedSyncedWatchSeconds,
          preservedWatchSecBaseline,
        )
      } else if (force && preservedWatchSecBaseline > 0) {
        syncedWatchSeconds.value = Math.max(
          syncedWatchSeconds.value,
          preservedWatchSecBaseline,
        )
      }
      return result
    } finally {
      activationInProgress = false
    }
  }

  /** 完播后 +300 秒兜底刷新检查 */
  function checkCompletionFallbackRefresh(watchSeconds: number, threshold: number) {
    if (!isRewardEnabled.value || threshold <= 0 || hasTriggeredCompletionFallbackRefresh) return
    if (watchSeconds >= threshold + 300) {
      hasTriggeredCompletionFallbackRefresh = true
      void loadRewardData(true)
    }
  }

  // ─── 暂停/恢复 ───
  let isPaused = false
  let frozenSyncedWatchSeconds = 0

  function pauseDataSync() {
    frozenSyncedWatchSeconds = syncedWatchSeconds.value
    isPaused = true
  }

  function resumeDataSync() {
    isPaused = false
  }

  function getSyncedWatchSeconds(): number {
    return syncedWatchSeconds.value
  }

  return {
    // 状态
    rewardList,
    pendingList,
    currentItem,
    pointsList,
    redPacketList,
    syncedWatchSeconds,
    isRewardLoading,
    isRewardEnabled,
    hasLoaded,
    completionThreshold,

    // 集合操作
    markIssued,
    markConsumed,
    markPresented,
    markServerReceived,
    markServerReceivedBatch,
    markIssuedBatch,
    rollbackIssued,
    isIssued,
    isConsumed,
    isServerReceived,
    isPresented,
    createItemKey,

    // 数据操作
    loadRewardData,
    activateRewardFlow,
    resetState,
    checkCompletionFallbackRefresh,

    // 暂停/恢复
    pauseDataSync,
    resumeDataSync,
    getSyncedWatchSeconds,
  }
}

export type UseRewardDataReturn = ReturnType<typeof useRewardData>
