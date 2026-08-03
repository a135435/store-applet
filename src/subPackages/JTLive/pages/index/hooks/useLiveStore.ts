/**
 * @module pages/index/hooks/useLiveStore
 * @description 直播商品能力 Hook - 管理直播间商品入口、推荐商品、商品推送
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 负责直播间商品入口、推荐商品、商品推送以及商品跳转闭环。
 * 支持直播/录播两种模式，录播模式下根据时间线自动上下架商品。
 *
 * @features
 * - 商品列表：goodsList/allGoodsList 管理商品列表
 * - 商品入口：showProductEntry/productEntryLabel 显示商品入口
 * - 推荐商品：recommendGoods/showRecommendGoodsCard 推荐卡片
 * - 商品推送：goodsPushItem/showGoodsPushPopup 上下架推送
 * - 商品详情：storePopupDetailGoods 商品详情弹窗
 * - 时间线可见性：isGoodsVisibleByTimeline 录播自动上下架
 * - 商品事件：监听 PRODUCT_UP/PRODUCT_DOWN/PRODUCT_EXPLAIN 等事件
 * - 定时器管理：商品重载/推荐隐藏/推送隐藏定时器
 *
 * @returns
 * - showProductEntry: 是否显示商品入口
 * - goodsList: 商品列表
 * - recommendGoods: 推荐商品
 * - showStorePopup: 是否显示商品弹窗
 * - openStorePopup/closeStorePopup: 打开/关闭商品弹窗
 * - handleGoodsAction: 处理商品点击
 */

import type { Ref } from 'vue'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouteName } from '@/routes/enums/routeNameEnum'
import { navigateTo, switchTab } from '@/routes/utils/navigateUtils'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { ProductEvents } from '@/subPackages/JTLive/core/event/types'
import type { LiveGoodsItem, ProductAutoConfig, RecommendGoodsPayload, ShelfDownTip } from '@/subPackages/JTLive/services/api/product'
import { queryLiveGoodsList, resolveLiveGoodsIntegralType } from '@/subPackages/JTLive/services/api/product'
import { goodsDetail, goodsIntergralDetail } from '@/services/api/S/product'
import { convertIntegralType } from '@/utils/S/storeUtils'
import { GoodsExistIntegralEnum } from '@/enum/goodsTypeEnum'
import type { JTLiveCourseDetail, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import { CourseStatusEnum, canRequestBusinessData, isBusinessDataAllowed } from '@/subPackages/JTLive/types/course'
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils/timers/registry'
import { reportAegisEvent } from '@/utils/monitor'

type GoodsPushMode = 'up' | 'down'
interface GoodsReloadOptions {
  refreshList?: boolean
}

interface ProductEventPayload {
  productId: string
  /** 售罄状态（type 24 携带）：0=售罄 1=未售罄 */
  isSoldOut?: number
  data?: Record<string, any>
}

/** soldOutCache 条目：IM 推送的售罄值 + 写入时间戳（用于兜底 TTL 判断） */
interface SoldOutCacheEntry {
  /** 0=售罄 1=未售罄 */
  value: 0 | 1
  /** 写入时间戳（Date.now()），超过 SOLD_OUT_CACHE_FALLBACK_TTL_MS 视为可能过期 */
  setAt: number
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string') {
    const numericValue = Number(value)
    return Number.isNaN(numericValue) ? null : numericValue
  }

  return null
}

/** 将 isSoldOut 字段归一化为 0（售罄）/ 1（未售罄）/ null（缺失或异常），兼容 number/string。 */
function resolveSoldOutValue(value: unknown): 0 | 1 | null {
  if (value === 0 || value === '0') return 0
  if (value === 1 || value === '1') return 1
  return null
}

function resolveGoodsId(item?: Partial<LiveGoodsItem> | null): string {
  if (!item) {
    return ''
  }

  return String(item.productId || item.id || '')
}

function parseGoodsPayloadString(value: unknown): Record<string, any> {
  if (typeof value !== 'string') {
    return {}
  }

  const text = value.trim()
  if (!text || !text.startsWith('{')) {
    return {}
  }

  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, any>
      : {}
  }
  catch {
    return {}
  }
}

function mergeGoodsPayload(payload?: Record<string, any> | null) {
  if (!payload || typeof payload !== 'object') {
    return {}
  }

  console.log('[JTLive][Recommend] mergeGoodsPayload' ,payload)

  // payload 是 normalized message，包含 id（消息ID）、type、courseId 等非商品字段，
  // 直接展开会污染商品的 id/productId，导致后续 resolveGoodsId 取到消息 ID 而非商品 ID。
  // 因此只合并 customData 和 comment/content 中解析出的商品数据。
  const customData = payload.customData || {}
  const commentPayload = parseGoodsPayloadString(payload.comment || customData.comment)
  const contentPayload = parseGoodsPayloadString(payload.content || customData.content)

  return {
    ...customData,
    ...contentPayload,
    ...commentPayload,
  }
}

// 仅用已定义字段覆盖旧值，避免推荐接口里的 undefined 把商品列表字段抹掉。
function mergeDefinedValues<T extends Record<string, any>>(...sources: Array<Record<string, any> | null | undefined>) {
  const merged: Record<string, any> = {}

  sources.forEach((source) => {
    if (!source || typeof source !== 'object') {
      return
    }

    Object.keys(source).forEach((key) => {
      const value = source[key]
      if (value !== undefined) {
        merged[key] = value
      }
    })
  })

  return merged as T
}

function hasReplayShelfRule(item?: Partial<LiveGoodsItem> | null) {
  if (!item || typeof item !== 'object') {
    return false
  }

  if (Array.isArray(item.productAutoConfigList) && item.productAutoConfigList.length > 0) {
    return true
  }

  const ruleFields = [
    'productShelfTime',
    'productShelfDownTime',
    'shelfDownType',
    'isAutoShelf',
    'isShelfDownTip',
    'shelfDownTipTime',
    'shelfDownTipType',
    'shelfDownTipWord',
  ] as const

  return ruleFields.some((field) => {
    const value = item[field]
    return value !== undefined && value !== null && value !== ''
  })
}

function normalizeLiveGoodsItem(source?: Record<string, any> | null): LiveGoodsItem | null {
  if (!source || typeof source !== 'object') {
    return null
  }

  const rawProductId = source.productId || source.goodsId || source.id || ''
  const rawId = source.id || source.productId || source.goodsId || ''
  const productName = source.productName || source.goodsName || source.name || ''
  const frontName = source.frontName || source.goodsName || productName
  const image = source.productImg || source.productImgUrl || source.img || source.firstImg || source.goodsImage || ''
  const price = source.salePrice ?? source.price ?? source.marketPrice ?? ''

  return {
    ...source,
    id: rawId ? String(rawId) : undefined,
    productId: rawProductId ? String(rawProductId) : undefined,
    productName: productName ? String(productName) : undefined,
    frontName: frontName ? String(frontName) : undefined,
    productImg: image ? String(image) : undefined,
    productImgUrl: source.productImgUrl ? String(source.productImgUrl) : undefined,
    img: source.img ? String(source.img) : image ? String(image) : undefined,
    firstImg: source.firstImg ? String(source.firstImg) : image ? String(image) : undefined,
    goodsImage: source.goodsImage ? String(source.goodsImage) : image ? String(image) : undefined,
    goodsName: source.goodsName ? String(source.goodsName) : undefined,
    name: source.name ? String(source.name) : undefined,
    price,
    salePrice: source.salePrice ?? price,
    marketPrice: source.marketPrice ?? source.originalPrice ?? source.price,
    productType: resolveLiveGoodsIntegralType(source),
    type: source.type,
    appId: source.appId ?? false,
    isRecommend: source.isRecommend,
    isPublish: source.isPublish,
    productShowTime: source.productShowTime,
    productPosition: source.productPosition,
    productShelfTime: source.productShelfTime,
    productShelfDownTime: source.productShelfDownTime,
    shelfDownType: source.shelfDownType,
    isAutoShelf: source.isAutoShelf,
    shelfTipWord: source.shelfTipWord,
  }
}

export function useLiveStore(
  liveCourseDetailReactive: JTLiveCourseDetail,
  liveSystemVarReactive: JTLiveSystemVar,
  watchedSeconds: Ref<number>,
  courseStatus?: Ref<CourseStatusEnum>,
) {
  const eventBus = useEventBus()

  const showStorePopup = ref(false)
  const isStoreLoading = ref(false)
  const storeErrorMessage = ref('')
  // allGoodsList 保留接口全量商品，goodsList 只保留当前播放时间点真正可见的商品。
  const allGoodsList = ref<LiveGoodsItem[]>([])
  const goodsList = ref<LiveGoodsItem[]>([])
  // IM 推送的售罄状态缓存：IM 即时，列表接口有 ~5s 后端缓存延迟。
  // 策略（列表追平让位 + 兜底 TTL）：
  //  - IM 推送过的商品持续以 IM 值覆盖列表，直到列表值追平 IM（值一致）才清除 cache 让位给列表；
  //  - 列表一直没追上则持续信 IM（贴合实际）；
  //  - 兜底：cache 存活超过 SOLD_OUT_CACHE_FALLBACK_TTL_MS 视为可能过期（IM 丢失场景），回退信列表。
  // 离房 resetStoreState 清空。
  const soldOutCache = new Map<string, SoldOutCacheEntry>()
  const hasLoaded = ref(false)
  const miniCartEnabled = ref(liveCourseDetailReactive.productSwitch === 1)
  const hasReplayGoods = ref(false)
  const storePopupDetailGoods = ref<LiveGoodsItem | null>(null)
  // 预取的商品详情缓存：openGoodsDetail 阶段 fire-and-forget 预请求，详情页 useGoodsInfo 命中后直接渲染。
  // 结构：{ id: productId, promise: 详情请求 }，仅当 id 与当前 detailId 匹配时复用。
  const storePopupDetailGoodsInfo = ref<{ id: string; promise: Promise<any> } | null>(null)
  const recommendGoods = ref<LiveGoodsItem | null>(null)
  const goodsPushItem = ref<LiveGoodsItem | null>(null)
  const goodsPushMode = ref<GoodsPushMode>('up')
  const recommendCardVisible = ref(false)
  const goodsPushVisible = ref(false)

/**
 * 推荐的商品信息 IM 数据
 */
const mergeGoodsPayloadInfo = ref<RecommendGoodsPayload | null>(null)

  let goodsReloadTimer: TimerId | null = null
  let recommendHideTimer: TimerId | null = null
  let goodsPushHideTimer: TimerId | null = null
  let goodsPushClearTimer: TimerId | null = null
  let goodsListRequestVersion = 0
  let goodsReloadRunnerVersion = 0
  let goodsReloadPromise: Promise<void> | null = null
  let goodsListLoadingPromise: Promise<void> | null = null
  let goodsListLoadingCourseTplId = ''
  let pendingGoodsReloadOptions: GoodsReloadOptions | null = null
  // 伪直播时间线首次初始化时不触发上/下架弹层，避免进入页面即连续播报。
  let hasInitializedReplayTimeline = false
  // 用于判断伪直播推荐商品是否真的发生切换，避免同一商品重复弹推荐卡。
  let lastReplayRecommendKey = ''
  // S2: 上下架弹窗频率限制（5 分钟内不重复播报）
  const POPUP_GAP_TIME = 5 * 60 * 1000
  /** IM 售罄 cache 兜底 TTL：超过此时长视为 cache 可能过期（应对 IM 消息丢失导致状态翻转后卡在旧值）。
   *  正常情况列表 ~5s 内追平 IM 即清除 cache，此兜底不触发；仅在 IM 丢失且列表已更新时作为自愈手段。
   *  取值需 > 列表后端缓存延迟（~5s）；当前 8s（约 1.6 倍冗余）偏激进——列表延迟波动超过 8s 时
   *  可能误触发而短暂信任未追平的列表值，可按实际延迟观测上调。 */
  const SOLD_OUT_CACHE_FALLBACK_TTL_MS = 8 * 1000
  let lastUpPopupTime = 0
  let lastDownPopupTime = 0

  const productEntryBlocked = computed(() => {
    if (!liveSystemVarReactive.isOpenMall) {
      return true
    }

    if (liveCourseDetailReactive.isShowProduct === 0) {
      return true
    }

    return !!liveCourseDetailReactive.exclusiveLinkUrl && liveSystemVarReactive.isOpenExclusive
  })

  /**
   * 商品加载条件（统一逻辑）
   *
   * @description
   * 状态收束后，不再区分直播/录播的加载条件：
   * - 有 courseTplId + 商品开关启用即可加载
   * - miniCartEnabled 作为场控开关对所有模式生效
   * - 状态守卫：非 success 状态时拦截（idle 豁免）
   */
  const canLoadGoods = computed(() => {
    if (!isBusinessDataAllowed(courseStatus)) {
      return false
    }

    if (!liveCourseDetailReactive.courseTplId || productEntryBlocked.value) {
      return false
    }

    return miniCartEnabled.value
  })

  /**
   * 商品入口显示条件（统一逻辑）
   *
   * @description
   * - 直播模式：开关启用即显示，不等商品数据加载完成（用户点击后触发加载）
   * - 录播/回放模式：同样开关启用即显示，商品列表在 StorePopup 内按时间线过滤
   */
  const showProductEntry = computed(() => {
    if (productEntryBlocked.value) {
      return false
    }

    if (!miniCartEnabled.value) {
      return false
    }

    if (!liveCourseDetailReactive.courseTplId) {
      return false
    }

    return true
  })

  const productEntryLeft = computed(() => {
    const recommendPosition = toNumber(recommendGoods.value?.productPosition)
    if (recommendCardVisible.value && recommendPosition != null) {
      return recommendPosition === 0
    }

    return liveCourseDetailReactive.productPosition === 0
  })

  const productEntryLabel = computed(() => {
    return goodsList.value.length > 0 ? `商品(${goodsList.value.length})` : '商品'
  })

  const showRecommendGoodsCard = computed(() => {
    return recommendCardVisible.value
      && !!recommendGoods.value
      && showProductEntry.value
      && !showStorePopup.value
  })

  const showOrderEntry = computed(() => {
    return showProductEntry.value && !!liveCourseDetailReactive.courseTplId
  })

  const showGoodsPushPopup = computed(() => {
    return goodsPushVisible.value
      && !!goodsPushItem.value
      && !showStorePopup.value
  })

  const isLiveCourseMode = computed(() => Number(liveCourseDetailReactive.playType || 0) === 1)

  /** 清除商品列表防抖重载定时器 */
  function clearGoodsReloadTimer() {
    if (goodsReloadTimer) {
      globalTimerRegistry.clearTimeout(goodsReloadTimer)
      goodsReloadTimer = null
    }
  }

  /** 清除推荐商品卡片自动隐藏定时器 */
  function clearRecommendHideTimer() {
    if (recommendHideTimer) {
      globalTimerRegistry.clearTimeout(recommendHideTimer)
      recommendHideTimer = null
    }
  }

  /** 清除商品推送弹窗自动隐藏定时器 */
  function clearGoodsPushHideTimer() {
    if (goodsPushHideTimer) {
      globalTimerRegistry.clearTimeout(goodsPushHideTimer)
      goodsPushHideTimer = null
    }
  }

  /** 清除商品推送弹窗延迟清空数据定时器 */
  function clearGoodsPushClearTimer() {
    if (goodsPushClearTimer) {
      globalTimerRegistry.clearTimeout(goodsPushClearTimer)
      goodsPushClearTimer = null
    }
  }

  /**
   * 合并两次防抖窗口内的重载选项，OR 语义：任一方需要刷新则刷新。
   * 单侧为 null 时直接返回另一侧，保留精确意图。
   */
  function mergeGoodsReloadOptions(current: GoodsReloadOptions | null, next?: GoodsReloadOptions) {
    if (!current && !next) {
      return null
    }
    if (!current) return next!
    if (!next) return current

    return {
      refreshList: (current.refreshList ?? true) || (next.refreshList ?? true),
    }
  }

  /** 执行商品重载：按 options 控制刷新列表和/或推荐接口，运行中合并后续请求 */
  function queueGoodsReload(options?: GoodsReloadOptions) {
    pendingGoodsReloadOptions = mergeGoodsReloadOptions(pendingGoodsReloadOptions, options)

    if (goodsReloadPromise) {
      return
    }

    const nextOptions = pendingGoodsReloadOptions
    pendingGoodsReloadOptions = null
    const runnerVersion = ++goodsReloadRunnerVersion

    goodsReloadPromise = (async () => {
      if (nextOptions?.refreshList !== false) {
        await loadGoodsList(true)
      }
    })().finally(() => {
      if (goodsReloadRunnerVersion !== runnerVersion) {
        return
      }

      goodsReloadPromise = null
      if (pendingGoodsReloadOptions) {
        queueGoodsReload()
      }
    })
  }

  /** 关闭商品推送弹窗，延迟清空数据以完成关闭动画 */
  function closeGoodsPushPopup() {
    clearGoodsPushHideTimer()
    clearGoodsPushClearTimer()
    goodsPushVisible.value = false
    // 延迟清空数据，让弹窗关闭动画完成后再清空内容
    goodsPushClearTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.UI,
      () => {
        goodsPushClearTimer = null
        goodsPushItem.value = null
      },
      300,
      'LiveStore - clearGoodsPushItem',
    )
  }

  /** 隐藏推荐商品卡片（仅隐藏 UI，不清除推荐数据） */
  function hideRecommendGoodsCard() {
    clearRecommendHideTimer()
    recommendCardVisible.value = false
  }

  /** 统一清理推荐商品状态：清除数据 + 隐藏卡片 */
  function clearRecommendGoodsState() {
    recommendGoods.value = null
    hideRecommendGoodsCard()
  }

  /** 录播模式推荐清理：同时清除推荐源缓存和推荐展示状态 */
  /** 推荐加载前置校验：检查商品开关、课程ID、列表就绪、入口可见性 */
  /**
   * 计算推荐商品卡片显示秒数
   * @returns number 表示显示秒数，null 表示一直显示（不启动定时器）
   */
  function resolveRecommendShowSeconds(item?: LiveGoodsItem | null): number | null {
    const seconds = Number(item?.productShowTime ?? liveCourseDetailReactive.productShowTime ?? 5)
    // seconds <= 0 表示一直显示，返回 null 表示不启动隐藏定时器
    return seconds > 0 ? seconds : null
  }

  /** 在指定商品列表中按 productId 查找商品 */
  function findGoodsById(productId: string, sourceList = allGoodsList.value) {
    if (!productId) {
      return null
    }

    return sourceList.find(item => resolveGoodsId(item) === productId) || null
  }

  /** 在当前可见商品列表中按 productId 查找商品 为什么需要在列表里找 -by oukeye */
  function findVisibleGoodsById(productId: string) {
    return findGoodsById(productId, goodsList.value)
  }

  /** 获取当前播放进度（秒），用于时间线商品可见性判断 */
  function resolveCurrentGoodsSeconds() {
    return Math.max(0, Number(watchedSeconds.value || 0))
  }

  /** 计算商品的自动下架时间点（秒），根据 shelfDownType 区分相对/绝对时间 */
  function resolveGoodsShelfDownSeconds(item: LiveGoodsItem) {
    const shelfTime = Math.max(0, Number(toNumber(item.productShelfTime) || 0))
    const shelfDownTime = toNumber(item.productShelfDownTime)
    const shelfDownType = Number(toNumber(item.shelfDownType) || 0)

    if (shelfDownTime == null || shelfDownTime <= 0) {
      return null
    }

    if (shelfDownType === 1) {
      return shelfTime + (shelfDownTime * 60)
    }

    return Math.max(0, shelfDownTime)
  }

  /**
   * 计算商品在伪直播时间线里的排序权重。
   * @param item 商品数据，优先使用上架时间作为排序依据。
   * @returns 权重值，值越大表示越接近当前时间线末端。
   */
  function resolveTimelineSortWeight(item?: Partial<LiveGoodsItem> | null) {
    return Math.max(0, Number(toNumber(item?.productShelfTime) || 0))
  }

  /**
   * 从一组商品里选出时间线位置最靠后的商品。
   * @param items 候选商品列表，允许包含空值。
   * @returns 当前时间线里最应优先展示/播报的商品。
   */
  function pickLatestTimelineGoods(items: Array<LiveGoodsItem | null | undefined>) {
    let matchedGoods: LiveGoodsItem | null = null
    let matchedWeight = -1

    items.forEach((item) => {
      if (!item) {
        return
      }

      const weight = resolveTimelineSortWeight(item)
      if (weight >= matchedWeight) {
        matchedGoods = item
        matchedWeight = weight
      }
    })

    return matchedGoods
  }

  /**
   * 伪直播商品可见性：按时间线规则自动上下架。
   */
  function isReplayGoodsVisibleByTimeline(item: LiveGoodsItem) {
    if (toNumber(item.isPublish) === 0) {
      return false
    }

    // 第二轮轮播不再重新触发自动上架，带时间线规则的商品保持不再自动出现
    const firstFinishStatus = liveCourseDetailReactive.courseFirstFinishStatus
    if (firstFinishStatus === true || firstFinishStatus === 'true') {
      return !hasReplayShelfRule(item)
    }

    // S1: 兼容 productAutoConfigList 数组结构
    const autoConfigs = item.productAutoConfigList
    if (Array.isArray(autoConfigs) && autoConfigs.length > 0) {
      const currentSeconds = resolveCurrentGoodsSeconds()
      return autoConfigs.some((rule: ProductAutoConfig) => {
        const shelfTime = Math.max(0, Number(toNumber(rule.productShelfTime) || 0))
        if (currentSeconds < shelfTime) {
          return false
        }

        if (toNumber(rule.isAutoShelf) !== 1) {
          return true
        }

        const shelfDownSeconds = resolveGoodsShelfDownSeconds(rule as LiveGoodsItem)
        if (shelfDownSeconds == null) {
          return true
        }

        return currentSeconds < shelfDownSeconds
      })
    }

    // 伪直播模式下，未配置任何上下架规则的商品不应自动出现（无手动上架时机）
    if (!hasReplayShelfRule(item)) {
      return false
    }

    const currentSeconds = resolveCurrentGoodsSeconds()
    const shelfTime = Math.max(0, Number(toNumber(item.productShelfTime) || 0))
    if (currentSeconds < shelfTime) {
      return false
    }

    if (toNumber(item.isAutoShelf) !== 1) {
      return true
    }

    const shelfDownSeconds = resolveGoodsShelfDownSeconds(item)
    if (shelfDownSeconds == null) {
      return true
    }

    return currentSeconds < shelfDownSeconds
  }

  /**
   * 直播/伪直播商品可见性分流：
   * - 直播：只认后端/IM 推送后的上下架状态，不走时间线
   * - 伪直播：按时间线自动上下架
   */
  function isGoodsVisible(item: LiveGoodsItem) {
    if (toNumber(item.isPublish) === 0) {
      return false
    }

    if (isLiveCourseMode.value) {
      return true
    }

    return isReplayGoodsVisibleByTimeline(item)
  }

  /**
   * 解析商品的时间线规则列表（兼容数组结构与顶层字段）
   */
  function resolveItemRuleList(item: LiveGoodsItem): ProductAutoConfig[] {
    if (Array.isArray(item.productAutoConfigList) && item.productAutoConfigList.length > 0) {
      return item.productAutoConfigList
    }

    const ruleFields = [
      'productShelfTime', 'productShelfDownTime', 'shelfDownType',
      'isAutoShelf', 'isShelfDownTip', 'shelfDownTipTime',
      'shelfDownTipType', 'shelfDownTipWord',
    ] as const

    const hasTopLevelRule = ruleFields.some((key) => {
      const value = (item as any)[key]
      return value !== undefined && value !== null && value !== ''
    })

    return hasTopLevelRule ? [item as unknown as ProductAutoConfig] : []
  }

  /**
   * 解析商品在当前播放时刻真正生效的时间线规则。
   * @param item 商品原始数据，可能同时包含顶层规则和 productAutoConfigList。
   * @returns 合并当前生效规则后的商品；若当前时刻没有命中规则则返回 null。
   */
  function resolveReplayActiveRule(item: LiveGoodsItem) {
    const ruleList = resolveItemRuleList(item)
    if (!ruleList.length) {
      return item
    }

    const currentSeconds = resolveCurrentGoodsSeconds()
    let matchedRule: ProductAutoConfig | null = null
    let matchedShelfTime = -1

    ruleList.forEach((rule) => {
      const shelfTime = Math.max(0, Number(toNumber(rule.productShelfTime) || 0))
      if (currentSeconds < shelfTime) {
        return
      }

      if (toNumber(rule.isAutoShelf) === 1) {
        const downSeconds = resolveGoodsShelfDownSeconds(rule as unknown as LiveGoodsItem)
        if (downSeconds != null && currentSeconds >= downSeconds) {
          return
        }
      }

      if (shelfTime >= matchedShelfTime) {
        matchedRule = rule
        matchedShelfTime = shelfTime
      }
    })

    if (!matchedRule) {
      return null
    }

    return normalizeLiveGoodsItem({
      ...item,
      ...matchedRule,
    })
  }

  /**
   * 计算录播模式下的下架提示信息
   * @returns 提示信息对象，无提示时返回 null
   */
  function resolveShelfDownTipForItem(item: LiveGoodsItem): ShelfDownTip | null {
    if (isLiveCourseMode.value) {
      return null
    }

    const firstFinishStatus = liveCourseDetailReactive.courseFirstFinishStatus
    if (firstFinishStatus === true || firstFinishStatus === 'true') {
      return null
    }

    const ruleList = resolveItemRuleList(item)
    if (!ruleList.length) {
      return null
    }

    const currentSeconds = resolveCurrentGoodsSeconds()

    // 匹配当前时间点生效的规则
    const matchedRule = ruleList.find((rule: ProductAutoConfig) => {
      const shelfTime = Math.max(0, Number(toNumber(rule.productShelfTime) || 0))
      if (currentSeconds < shelfTime) return false

      if (toNumber(rule.isAutoShelf) !== 1) return true

      const downSeconds = resolveGoodsShelfDownSeconds(rule as unknown as LiveGoodsItem)
      if (downSeconds == null) return true
      return currentSeconds < downSeconds
    })

    if (!matchedRule) {
      return null
    }

    // 仅自动上架 + 开启提示的规则才有下架提示
    if (toNumber(matchedRule.isAutoShelf) !== 1 || toNumber(matchedRule.isShelfDownTip) !== 1) {
      return null
    }

    const downTime = resolveGoodsShelfDownSeconds(matchedRule as unknown as LiveGoodsItem) || 0
    const tipTimeSeconds = (Number(toNumber(matchedRule.shelfDownTipTime) || 0)) * 60
    const downTimeTip = downTime - tipTimeSeconds

    const isShowTip = currentSeconds >= downTimeTip && downTime > currentSeconds
    const diffTime = downTime - currentSeconds
    const tipMinutes = Math.floor(diffTime / 60) || 1

    let tipText = ''
    if (isShowTip) {
      if (toNumber(matchedRule.shelfDownTipType) === 2) {
        tipText = String(matchedRule.shelfDownTipWord || '')
      } else {
        tipText = `商品还有${tipMinutes}分钟下架，请尽快购买哦！`
      }
    }

    return { isShowTip, tipTime: tipMinutes, tipText }
  }

  // 推荐卡、商品详情弹层、上下架提示都依赖“当前可见商品”，因此每次时间线变化后都要同步一次。
  /** 时间线变化后同步瞬态商品状态（详情弹层、推荐卡、推送弹窗）到当前可见商品 */
  function syncTransientGoodsState() {
    // 弹窗显示期间保留用户正在查看的详情数据：列表刷新（如 loadGoodsList 完成）不应清空
    // 已打开的详情，避免点击讲解卡片后弹窗落回商品列表。
    // 商品真下架由 handleProductDown 单独清空，closeStorePopup 也会清空，此处无需兜底。
    if (storePopupDetailGoods.value && !showStorePopup.value) {
      const visibleDetailGoods = findVisibleGoodsById(resolveGoodsId(storePopupDetailGoods.value))
      if (!visibleDetailGoods) {
        storePopupDetailGoods.value = null
      }
      else {
        storePopupDetailGoods.value = visibleDetailGoods
      }
    }

    if (recommendGoods.value) {
      const recommendProductId = resolveGoodsId(recommendGoods.value)
      const visibleRecommendGoods = findVisibleGoodsById(recommendProductId)
      const shouldRequireVisibleGoods = !isLiveCourseMode.value || !!findGoodsById(recommendProductId)
      if (!visibleRecommendGoods) {
        if (shouldRequireVisibleGoods) {
          clearRecommendGoodsState()
        }
      }
      else {
        recommendGoods.value = {
          ...recommendGoods.value,
          ...visibleRecommendGoods,
        }
      }
    }

    // 上架弹窗（预告性质）不检查可见性，因为商品还没上架肯定不在列表中
    // 下架弹窗也不应因商品不在列表而关闭——下架时商品已从列表移除是正常行为
    // 仅当商品重新出现在列表中时，同步最新数据到弹窗
    if (goodsPushMode.value === 'down' && goodsPushItem.value) {
      const visiblePushGoods = findVisibleGoodsById(resolveGoodsId(goodsPushItem.value))
      if (visiblePushGoods) {
        goodsPushItem.value = {
          ...goodsPushItem.value,
          ...visiblePushGoods,
        }
      }
      // 商品不在列表时保持弹窗显示，由自动定时器(60s)或用户手动关闭
    }
  }

  /**
   * 在伪直播模式下按当前可见商品重新计算推荐商品。
   * @returns 当前时刻最适合展示的推荐商品；无匹配时返回 null。
   */
  function resolveReplayRecommendGoods() {
    if (isLiveCourseMode.value) {
      return null
    }

    // 录播优先跟随后台显式配置的推荐商品，接口无结果时再回退到时间线里的 isRecommend。
    let matchedGoods: LiveGoodsItem | null = null
    let matchedWeight = -1

    allGoodsList.value.forEach((item) => {
      if (toNumber(item.isRecommend) !== 1) {
        return
      }

      const productId = resolveGoodsId(item)
      if (!productId) {
        return
      }

      const visibleGoods = findVisibleGoodsById(productId)
      if (!visibleGoods) {
        return
      }

      const activeRuleGoods = resolveReplayActiveRule(item)
      const mergedGoods = normalizeLiveGoodsItem(mergeDefinedValues<LiveGoodsItem>(
        visibleGoods,
        activeRuleGoods,
      ))

      if (!mergedGoods) {
        return
      }

      const weight = resolveTimelineSortWeight(mergedGoods)
      if (weight >= matchedWeight) {
        matchedGoods = mergedGoods
        matchedWeight = weight
      }
    })

    return matchedGoods
  }

  /** 将推荐接口返回的商品与时间线规则合并，确保录播推荐不绕过上下架时间 */
  /**
   * 生成伪直播推荐商品的唯一标识。
   * @param item 推荐商品数据。
   * @returns 由商品 ID 与时间线权重组成的 key，用于判断推荐卡是否需要重新弹出。
   */
  function resolveReplayRecommendKey(item?: LiveGoodsItem | null) {
    const productId = resolveGoodsId(item)
    if (!productId) {
      return ''
    }

    return `${productId}:${resolveTimelineSortWeight(item)}`
  }

  /**
   * 同步伪直播时间线衍生状态。
   * @param previousVisibleItems 上一次可见商品列表，用于判断哪些商品刚上架/刚下架。
   * @param nextVisibleItems 当前可见商品列表，用于刷新推荐商品与上/下架提示。
   */
  function syncReplayTimelineState(previousVisibleItems: LiveGoodsItem[], nextVisibleItems: LiveGoodsItem[]) {
    const nextRecommendGoods = resolveReplayRecommendGoods()
    const nextRecommendKey = resolveReplayRecommendKey(nextRecommendGoods)
    const canEmitReplayTimelineEffects = hasInitializedReplayTimeline
      && !(liveCourseDetailReactive.courseFirstFinishStatus === true || liveCourseDetailReactive.courseFirstFinishStatus === 'true')

    recommendGoods.value = nextRecommendGoods
    if (!nextRecommendGoods) {
      hideRecommendGoodsCard()
    }

    if (canEmitReplayTimelineEffects) {
      const previousIds = new Set(previousVisibleItems.map(item => resolveGoodsId(item)).filter(Boolean))
      const nextIds = new Set(nextVisibleItems.map(item => resolveGoodsId(item)).filter(Boolean))

      const upGoods = pickLatestTimelineGoods(
        nextVisibleItems.filter(item => !previousIds.has(resolveGoodsId(item))),
      )
      const downGoods = pickLatestTimelineGoods(
        previousVisibleItems.filter(item => !nextIds.has(resolveGoodsId(item))),
      )

      // 同一商品同时命中上架推送和推荐卡时，仅展示推荐卡，避免重复弹层
      const upGoodsId = resolveGoodsId(upGoods)
      const recommendGoodsId = resolveGoodsId(nextRecommendGoods)

      if (upGoods && upGoodsId !== recommendGoodsId) {
        presentGoodsPush(upGoods, 'up')
      }
      else if (downGoods) {
        presentGoodsPush(downGoods, 'down')
      }
    }

    if (nextRecommendGoods && nextRecommendKey !== lastReplayRecommendKey) {
      presentRecommendGoods(nextRecommendGoods)
    }

    lastReplayRecommendKey = nextRecommendKey
    hasInitializedReplayTimeline = true
  }

  /**
   * 判断两份可见商品列表内容是否一致（id + 上下架状态 + 售罄状态 + 下架提示）。
   * 用于 applyGoodsVisibility 的引用稳定化：内容未变时不更新 goodsList 引用，
   * 避免 watchedSeconds 每秒推进时触发 GoodsList/GoodsDetail 的高频无效 watch。
   */
  function isSameVisibleGoodsList(prev: LiveGoodsItem[], next: LiveGoodsItem[]): boolean {
    if (prev === next) {
      return true
    }
    if (prev.length !== next.length) {
      return false
    }
    for (let i = 0; i < prev.length; i++) {
      const a: any = prev[i]
      const b: any = next[i]
      if (resolveGoodsId(a) !== resolveGoodsId(b)) {
        return false
      }
      if ((a.isPublish ?? 1) !== (b.isPublish ?? 1)) {
        return false
      }
      // isSoldOut：售罄状态变化也必须触发引用更新，否则 IM 售罄推送不会刷新列表/讲解卡片
      if ((a.isSoldOut ?? 1) !== (b.isSoldOut ?? 1)) {
        return false
      }
      // _shelfDownTip: { isShowTip, tipTime, tipText }（录播模式注入的派生字段）
      const aTip = a._shelfDownTip
      const bTip = b._shelfDownTip
      if (aTip?.isShowTip !== bTip?.isShowTip
        || aTip?.tipTime !== bTip?.tipTime
        || aTip?.tipText !== bTip?.tipText) {
        return false
      }
    }
    return true
  }

  /**
   * 根据直播/伪直播规则重新计算当前可见商品，并同步所有依赖可见商品的临时 UI 状态。
   */
  function applyGoodsVisibility() {
    const previousVisibleItems = [...goodsList.value]
    const visibleItems = allGoodsList.value.filter(item => isGoodsVisible(item))

    // 计算新列表（录播模式注入下架提示数据，供 Card 组件直接读取）
    const nextList = isLiveCourseMode.value
      ? visibleItems
      : visibleItems.map(item => ({
        ...item,
        _shelfDownTip: resolveShelfDownTipForItem(item),
      }))

    // 引用稳定化：内容（id + isPublish + 下架提示）无变化时不赋新引用，
    // 避免 watchedSeconds 推进时触发 GoodsList/GoodsDetail watch 的高频无效 setData
    if (!isSameVisibleGoodsList(goodsList.value, nextList)) {
      goodsList.value = nextList
    }

    hasReplayGoods.value = visibleItems.length > 0
    syncTransientGoodsState()

    if (!isLiveCourseMode.value) {
      syncReplayTimelineState(previousVisibleItems, goodsList.value)
    }
  }

  /** 判断 soldOutCache 条目是否仍在兜底 TTL 有效期内（type guard，供 applySoldOutCache / syncGoodsListItem 复用） */
  function isSoldOutCacheValid(entry: SoldOutCacheEntry | undefined): entry is SoldOutCacheEntry {
    return !!entry && Date.now() - entry.setAt < SOLD_OUT_CACHE_FALLBACK_TTL_MS
  }

  /**
   * 应用 IM 售罄缓存（「列表追平让位 + 兜底 TTL」判断，仅 loadGoodsList 调用）。
   *
   * 仅在列表接口返回值（真正的列表值）上调用：IM 即时、列表有 ~5s 后端缓存延迟，以「谁更新鲜信谁」为原则。
   * 注意：不可在 IM 来源的 item（如 syncGoodsListItem / patchGoodsItem 的 patch）上调用——
   * 那些值不是列表值，会被误判为"列表追平"而清空 cache。
   *
   * - IM 没推过 → 原样返回，信任列表
   * - cache 超过兜底 TTL（IM 丢失自愈）→ 惰性清理，信任列表
   * - 列表值 == IM 值（列表已追平，延迟已消化）→ 清除 cache 让位，信任列表
   * - 列表值 != IM 值（列表仍在延迟，还没追上）→ 信任 IM（更贴合实际）
   * - 列表值缺失（字段未返回）→ 无法判断追平，保守信任 IM
   */
  function applySoldOutCache<T extends LiveGoodsItem | Partial<LiveGoodsItem>>(item: T, productId: string): T {
    const entry = productId ? soldOutCache.get(productId) : undefined
    if (!entry) {
      return item  // IM 没推过，信任列表
    }
    // 兜底 TTL：cache 超时视为可能过期（IM 丢失 + 状态翻转），惰性清理并信任列表
    if (!isSoldOutCacheValid(entry)) {
      soldOutCache.delete(productId)
      return item
    }
    const listValue = resolveSoldOutValue((item as Partial<LiveGoodsItem>).isSoldOut)
    // 列表已追平 IM（值一致）：IM 使命完成，清 cache 让位给列表
    if (listValue !== null && listValue === entry.value) {
      soldOutCache.delete(productId)
      return item
    }
    // 列表还没追上（值不一致或缺失）：信任 IM
    return { ...item, isSoldOut: entry.value } as T
  }

  /**
   * 精确更新列表中已存在商品的部分字段（不存在则跳过，避免插入残缺空壳数据）。
   * 抽取自 updateGoodsSoldOutState / syncGoodsListItem 的公共"定位+合并+刷新可见性"逻辑。
   * @returns 是否命中并更新了商品（false 表示商品不在列表中）
   */
  function patchGoodsItem(productId: string, patch: Partial<LiveGoodsItem>): boolean {
    if (!productId) {
      return false
    }
    const index = allGoodsList.value.findIndex(goods => resolveGoodsId(goods) === productId)
    if (index === -1) {
      return false
    }
    const nextGoodsList = [...allGoodsList.value]
    // 注意：此处不应用 soldOutCache。patch 来源（updateGoodsSoldOutState 的 IM 即时值、
    // syncGoodsListItem 已合并 cache 的 item）本身就是最新售罄态，若再走 applySoldOutCache，
    // 会用 patch 值与 cache 比较而误判"列表追平"清空 cache。列表追平判断只在 loadGoodsList 进行。
    nextGoodsList[index] = { ...nextGoodsList[index], ...patch }
    allGoodsList.value = nextGoodsList
    applyGoodsVisibility()
    return true
  }

  /** 将商品数据同步到列表中（已存在则合并更新，不存在则插入头部）并刷新可见性 */
  function syncGoodsListItem(item: LiveGoodsItem | null) {
    if (!item) {
      return
    }

    const productId = resolveGoodsId(item)
    if (!productId) {
      return
    }

    // 已存在则合并更新（item 来自 IM payload，直接合并；不在此时应用 soldOutCache，
    // 列表追平判断统一由 loadGoodsList 处理，避免 IM 来源 item 的 isSoldOut 误判追平清空 cache）
    if (patchGoodsItem(productId, item)) {
      return
    }
    // 新商品插入：若此前 IM 推过售罄且 cache 未过兜底 TTL，用 IM 值覆盖 isSoldOut，修复"先售罄后上架"
    const entry = soldOutCache.get(productId)
    const cachedValue = isSoldOutCacheValid(entry) ? entry.value : undefined
    const itemToInsert = cachedValue !== undefined ? { ...item, isSoldOut: cachedValue } : item
    allGoodsList.value = [itemToInsert, ...allGoodsList.value]
    applyGoodsVisibility()
  }

  /** 商品列表刷新后同步推荐商品数据，若推荐商品已不可见则清除推荐状态 */
  function syncRecommendGoods() {
    if (!recommendGoods.value) {
      return
    }

    const productId = resolveGoodsId(recommendGoods.value)
    if (!productId) {
      return
    }

    const latestGoods = findVisibleGoodsById(productId)
    if (!latestGoods) {
      const shouldRequireVisibleGoods = !isLiveCourseMode.value || !!findGoodsById(productId)
      if (!shouldRequireVisibleGoods) {
        return
      }
      clearRecommendGoodsState()
      return
    }

    recommendGoods.value = {
      ...recommendGoods.value,
      ...latestGoods,
    }
  }

  /** 从 IM 消息 payload 构建商品数据，优先合并本地列表已有数据 */
  function buildGoodsFromPayload(payload?: Record<string, any>) {
    const mergedPayload = mergeGoodsPayload(payload)
    const normalizedGoods = normalizeLiveGoodsItem(mergedPayload)
    const productId = resolveGoodsId(normalizedGoods)
    const goodsInList = productId ? findGoodsById(productId) : null

    mergeGoodsPayloadInfo.value = mergedPayload

    if (!goodsInList && !normalizedGoods) {
      console.log('[JTLive][Recommend] build goods failed: no local goods and payload insufficient', {
        productId,
        mergedPayloadKeys: Object.keys(mergedPayload),
        hasNormalizedGoods: !!normalizedGoods,
        hasGoodsInList: !!goodsInList,
      })
      return null
    }

    const result = normalizeLiveGoodsItem({
      ...(goodsInList || {}),
      ...(normalizedGoods || {}),
    })

    console.log('[JTLive][Recommend] build goods from payload', {
      productId: resolveGoodsId(result),
      source: goodsInList ? 'local+IM' : 'IM-only',
      hasGoodsInList: !!goodsInList,
    })

    return result
  }

  /**
   * 展示推荐商品卡片（统一逻辑）
   *
   * @description
   * 状态收束后，推荐商品可见性判断统一：
   * - 所有模式都检查时间线可见性
   * - 播放器层的伪直播差异处理不影响商品层
   */
  function presentRecommendGoods(item: LiveGoodsItem | null): boolean {
    if (!item || !showProductEntry.value) {
      return false
    }

    // 过滤已下架商品（统一逻辑）
    if (toNumber(item.isPublish) === 0) {
      return false
    }

    const productId = resolveGoodsId(item)
    // 统一检查时间线可见性
    const visibleGoods = productId ? findVisibleGoodsById(productId) : null
    const shouldRequireVisibleGoods = !isLiveCourseMode.value || !!findGoodsById(productId)
    if (productId && shouldRequireVisibleGoods && !visibleGoods) {
      return false
    }

    // 以可见商品为基础，同时保留讲解/推荐链路里带回来的 productShowTime 等字段，
    // 避免 `visibleGoods || item` 把接口返回的 productShowTime=0 丢掉导致回退到默认 5 秒。
    const nextRecommendGoods = normalizeLiveGoodsItem(mergeDefinedValues<LiveGoodsItem>(
      visibleGoods || {},
      item || {},
    ))
    if (!nextRecommendGoods) {
      return false
    }
    recommendGoods.value = nextRecommendGoods
    recommendCardVisible.value = true
    clearRecommendHideTimer()

    // 只有当 showSeconds 有值时才启动定时器隐藏（null 表示一直显示）
    const showSeconds = resolveRecommendShowSeconds(nextRecommendGoods)
    if (showSeconds != null) {
      recommendHideTimer = globalTimerRegistry.setTimeout(
        TimerNamespace.UI,
        () => {
          recommendCardVisible.value = false
        },
        showSeconds * 1000,
        'LiveStore - hideRecommendCard',
      )
    }
    return true
  }

  /** 展示商品上架/下架推送弹窗，5 分钟内同类型弹窗不重复播报 */
  function presentGoodsPush(item: LiveGoodsItem | null, mode: GoodsPushMode) {
    if (!item) {
      return
    }

    // S2: 频率限制 - 5 分钟内不重复播报同类型弹窗
    const now = Date.now()
    if (mode === 'up') {
      if (lastUpPopupTime && now - lastUpPopupTime < POPUP_GAP_TIME) {
        return
      }
      lastUpPopupTime = now
    }
    else {
      if (lastDownPopupTime && now - lastDownPopupTime < POPUP_GAP_TIME) {
        return
      }
      lastDownPopupTime = now
    }

    goodsPushMode.value = mode
    clearGoodsPushClearTimer()
    goodsPushItem.value = item
    goodsPushVisible.value = true
    clearGoodsPushHideTimer()

    // S3: 下架弹窗 60 秒自动关闭，上架弹窗 5 秒自动关闭
    const hideDelay = mode === 'up' ? 5000 : 60000
    goodsPushHideTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.UI,
      () => {
        closeGoodsPushPopup()
      },
      hideDelay,
      'LiveStore - hideGoodsPush',
    )
  }

  /** 加载商品列表接口，支持并发去重和版本号淘汰 */
  async function loadGoodsList(force = false) {
    if (!canLoadGoods.value) {
      allGoodsList.value = []
      goodsList.value = []
      hasReplayGoods.value = false
      storeErrorMessage.value = ''
      hasLoaded.value = false
      return
    }

    if (!liveCourseDetailReactive.courseTplId) {
      allGoodsList.value = []
      goodsList.value = []
      storeErrorMessage.value = '未获取到商品配置'
      return
    }

    if (hasLoaded.value && !force) {
      return
    }

    const currentCourseTplId = String(liveCourseDetailReactive.courseTplId || '')
    // 初始化阶段同一 courseTplId 可能被多处并发触发强制刷新，这里合并请求，避免重复 XHR。
    if (goodsListLoadingPromise && goodsListLoadingCourseTplId === currentCourseTplId) {
      return goodsListLoadingPromise
    }

    goodsListLoadingCourseTplId = currentCourseTplId
    goodsListLoadingPromise = (async () => {
      const requestVersion = ++goodsListRequestVersion
      isStoreLoading.value = true
      storeErrorMessage.value = ''

      try {
        const response = await queryLiveGoodsList({
          courseTplId: liveCourseDetailReactive.courseTplId,
        })

        if (requestVersion !== goodsListRequestVersion) {
          return
        }

        // 使用列表接口返回数据，规范化后直接使用
        const rawRecords = Array.isArray(response?.records) ? response.records : []
        allGoodsList.value = rawRecords
          .map(item => normalizeLiveGoodsItem(item))
          .filter((item): item is LiveGoodsItem => !!item)
          // 应用 IM 售罄缓存（列表追平让位：列表值追平 IM 前信 IM，追平后清 cache 信列表），列表接口 ~5s 缓存的 isSoldOut 不可信
          .map(item => applySoldOutCache(item, resolveGoodsId(item)))

        applyGoodsVisibility()
        hasLoaded.value = true
        syncRecommendGoods()
      }
      catch (error) {
        if (requestVersion !== goodsListRequestVersion) {
          return
        }

        allGoodsList.value = []
        goodsList.value = []
        hasReplayGoods.value = false
        storeErrorMessage.value = error instanceof Error ? error.message : '商品加载失败'
      }
      finally {
        if (requestVersion === goodsListRequestVersion) {
          isStoreLoading.value = false
        }

        if (goodsListLoadingPromise) {
          goodsListLoadingPromise = null
          goodsListLoadingCourseTplId = ''
        }
      }
    })()

    return goodsListLoadingPromise
  }

  function scheduleGoodsReload(options?: GoodsReloadOptions) {
    clearGoodsReloadTimer()

    goodsReloadTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.UI,
      () => {
        queueGoodsReload(options)
      },
      200,
      'LiveStore - reloadGoods',
    )
  }

  /** 打开商店弹窗，强制刷新商品列表确保数据最新 */
  async function openStorePopup() {
    if (!showProductEntry.value) {
      return
    }

    storePopupDetailGoods.value = null
    closeGoodsPushPopup()
    showStorePopup.value = true
    // 打开弹窗时强制刷新商品列表，确保用户看到最新数据
    await loadGoodsList(true)
  }

  /** 关闭商店弹窗并清空商品详情数据 */
  function closeStorePopup() {
    showStorePopup.value = false
    storePopupDetailGoods.value = null
    clearStorePopupDetailGoodsInfo()
  }

  /** 设置商店弹窗可见性 */
  function setStorePopupVisible(value: boolean) {
    if (!value) {
      closeStorePopup()
      return
    }

    void openStorePopup()
  }

  /** 跳转购物车页面 */
  function openCartPage() {
    closeStorePopup()
    closeGoodsPushPopup()

    switchTab({
      url: RouteName.Cart,
    })
  }

  /** 跳转订单页面 */
  function openOrderPage() {
    closeStorePopup()
    closeGoodsPushPopup()

    navigateTo({ url: RouteName.Order })
  }

  /** 清空商店弹窗中正在查看的商品详情数据 */
  function clearStorePopupDetailGoods() {
    storePopupDetailGoods.value = null
  }

  /** 清空预取的商品详情缓存，避免跨商品/跨会话脏数据复用 */
  function clearStorePopupDetailGoodsInfo() {
    storePopupDetailGoodsInfo.value = null
  }

  /**
   * 预取商品详情并以 Promise 写入缓存：立即发起请求并存 Promise（不 await），
   * 详情页 useGoodsInfo 复用同一 Promise，避免“预取未完成又发新请求”的重复请求。
   * 与详情页使用同一接口（goodsDetail / goodsIntergralDetail），失败时解析为 null，
   * 消费方会清缓存并兜底走正常请求，同时避免未消费 Promise 产生未处理 rejection。
   */
  function prefetchGoodsDetail(goods: LiveGoodsItem, productId: string) {
    const isIntegral = convertIntegralType(resolveLiveGoodsIntegralType(goods)) === GoodsExistIntegralEnum.Exist
    const api = isIntegral ? goodsIntergralDetail : goodsDetail
    const promise = api(productId).catch((e) => {
      console.warn('[useLiveStore] 商品详情预取失败:', e)
      return null
    })
    // 仅当待查看商品仍是同一个时写入，避免快速切换产生脏缓存
    if (resolveGoodsId(storePopupDetailGoods.value) === productId) {
      storePopupDetailGoodsInfo.value = { id: productId, promise }
    }
  }

  /** 打开商品详情页：关闭推送弹窗 → 设置详情数据 → 打开商店弹窗 */
  async function openGoodsDetail(item: LiveGoodsItem) {
    const normalizedGoods = normalizeLiveGoodsItem(item)
    const productId = resolveGoodsId(normalizedGoods)

    if (!productId) {
      uni.showToast({
        title: '未获取到商品信息',
        icon: 'none',
      })
      return
    }


    // 先关闭推送弹窗（不影响推荐卡片显示）
    closeGoodsPushPopup()
    // 先设置商品详情数据，确保弹窗打开时直接跳转到 GoodsDetail 页面
    storePopupDetailGoods.value = normalizedGoods
    // 预取商品详情（fire-and-forget）：与详情页 useGoodsInfo 同接口，命中后跳过 loading 直接渲染。
    clearStorePopupDetailGoodsInfo()
    void prefetchGoodsDetail(normalizedGoods, productId)
    // 再打开弹窗（避免先关闭再打开导致卡片闪烁）
    showStorePopup.value = true
    // 详情卡片入口不会经过 openStorePopup，需要补齐列表数据源。
    // 否则用户从详情/下单返回商品列表时，GoodsList 只能同步到空的房间商品列表。
    void loadGoodsList(true)
  }

  /** 商品点击事件处理入口 */
  function handleGoodsAction(item: LiveGoodsItem) {
    void openGoodsDetail(item)
  }

  /** 重置所有商品相关状态：清除定时器、请求版本号、列表数据、弹窗状态 */
  function resetStoreState() {
    clearGoodsReloadTimer()
    clearRecommendHideTimer()
    clearGoodsPushHideTimer()
    clearGoodsPushClearTimer()
    // 清空 IM 售罄状态缓存（离房/重置会话）
    soldOutCache.clear()
    goodsListRequestVersion += 1
    goodsReloadRunnerVersion += 1
    goodsReloadPromise = null
    goodsListLoadingPromise = null
    goodsListLoadingCourseTplId = ''
    pendingGoodsReloadOptions = null

    // S2: 重置弹窗频率限制
    lastUpPopupTime = 0
    lastDownPopupTime = 0
    hasInitializedReplayTimeline = false
    lastReplayRecommendKey = ''

    allGoodsList.value = []
    goodsList.value = []
    isStoreLoading.value = false
    storeErrorMessage.value = ''
    hasLoaded.value = false
    hasReplayGoods.value = false
    showStorePopup.value = false
    storePopupDetailGoods.value = null
    clearStorePopupDetailGoodsInfo()
    miniCartEnabled.value = liveCourseDetailReactive.productSwitch === 1
    recommendGoods.value = null
    goodsPushItem.value = null
    recommendCardVisible.value = false
    goodsPushVisible.value = false
  }

  /** IM: 商品排序变更 — 刷新商品列表 */
  function handleProductSortChange() {
    scheduleGoodsReload()
  }

  /** IM: 推荐商品变更 — 取消推荐则清除状态，设置推荐则展示推荐卡 */
  function handleRecommendProductChange(eventData?: ProductEventPayload) {
    const payload = eventData?.data || {}
    const mergedPayload = mergeGoodsPayload(payload)

    const isRecommendFlag = mergedPayload.isRecommend
    const productId = eventData?.productId || resolveGoodsId(mergedPayload)
    const currentRecommendId = resolveGoodsId(recommendGoods.value)

    console.log('[JTLive][Recommend] IM 21 resolved', {
      productId,
      isRecommendFlag,
      currentRecommendId,
      mergedPayload,
      mergedPayloadKeys: Object.keys(mergedPayload),
      resolvedFromEvent: !!eventData?.productId,
      resolvedFromPayload: !eventData?.productId,
    })

    // 明确取消推荐（isRecommend 不是 1）：直接清除推荐状态
    // 不再校验 productId 是否与当前推荐一致——单推荐体系下，
    // 后端发了取消就意味着推荐卡应消失；ID 不匹配说明之前的 set-recommend 被静默跳过，
    // 当前推荐是脏数据，更应清除。
    if (productId && isRecommendFlag != null && toNumber(isRecommendFlag) !== 1) {
      console.log('[JTLive][Recommend] cancel recommend', { productId, currentRecommendId, matched: currentRecommendId === productId })
      clearRecommendGoodsState()
      return
    }

    // 设置推荐：IM 21 已携带推荐卡所需商品数据，直接展示。
    if (isRecommendFlag != null && toNumber(isRecommendFlag) === 1) {
      const goods = buildGoodsFromPayload(payload)
      if (goods) {
        const shown = presentRecommendGoods(goods)
        console.log('[JTLive][Recommend] set recommend', {
          productId: resolveGoodsId(goods),
          shown,
        })
      } else {
        console.log('[JTLive][Recommend] set recommend: build goods failed', { mergedPayload })
      }
      return
    }

    console.log('[JTLive][Recommend] unknown recommend flag, clear state', { productId, isRecommendFlag })
    clearRecommendGoodsState()
  }

  /** IM: 商品上架 — 本地同步商品+弹推送弹窗，刷新列表确保一致性 */
  function handleProductUp(eventData?: ProductEventPayload) {
    const goods = buildGoodsFromPayload(eventData?.data || {})
    if (goods) {
      syncGoodsListItem(goods)
      presentGoodsPush(goods, 'up')
      if (toNumber(goods.isRecommend) === 1) {
        presentRecommendGoods(goods)
      }
    }

    scheduleGoodsReload()
  }

  /** IM: 商品下架 — 本地移除+清除推荐+弹推送弹窗，刷新列表 */
  function handleProductDown(eventData?: ProductEventPayload) {
    const payload = eventData?.data || {}
    const productId = eventData?.productId || resolveGoodsId(mergeGoodsPayload(payload))
    if (productId) {
      allGoodsList.value = allGoodsList.value.filter(item => resolveGoodsId(item) !== productId)
      goodsList.value = goodsList.value.filter(item => resolveGoodsId(item) !== productId)
      // 清理下架商品的 IM 售罄缓存，避免残留条目干扰后续重新上架的售罄判断
      soldOutCache.delete(productId)
      if (resolveGoodsId(recommendGoods.value) === productId) {
        clearRecommendGoodsState()
      }
      if (resolveGoodsId(storePopupDetailGoods.value) === productId) {
        storePopupDetailGoods.value = null
      }
    }

    const goods = buildGoodsFromPayload(payload)
    if (goods) {
      presentGoodsPush(goods, 'down')
    }
    applyGoodsVisibility()
    // 下架只刷新商品列表，不重新加载推荐商品。
    // 推荐状态已通过上方 clearRecommendGoodsState() 处理，
    // 重新加载可能被 API 脏数据覆盖，导致已取消推荐的第一个商品再次被推荐。
    scheduleGoodsReload()
  }

  function handleProductExplain(eventData?: ProductEventPayload) {
    console.log('[JTLive][Recommend] product explain', { eventData })
    // 商品讲解以 IM payload 为准，不再兜底调推荐接口
    const goods = buildGoodsFromPayload(eventData?.data || {})
    if (goods) {
      // 讲解商品同步入列表，避免后续 loadGoodsList 刷新触发 syncTransientGoodsState
      // 因查不到商品而清空 storePopupDetailGoods，导致点击讲解卡片无法打开详情。
      // 与 handleProductUp 行为对齐。
      syncGoodsListItem(goods)
      const shown = presentRecommendGoods(goods)
      console.log('[JTLive][Recommend] product explain', {
        productId: resolveGoodsId(goods),
        shown,
        goods
      })
    } else {
      console.log('[JTLive][Recommend] product explain: build goods failed', {
        hasEventData: !!eventData,
        mergedPayload: mergeGoodsPayload(eventData?.data || {}),
      })
    }
  }

  function handleProductExplainEnd() {
    clearRecommendGoodsState()
  }

  /** IM: 小黄车开启 */
  function handleMiniCartEnabled() {
    miniCartEnabled.value = true
  }

  /** IM: 小黄车关闭，关闭弹窗 */
  function handleMiniCartDisabled() {
    miniCartEnabled.value = false
    closeStorePopup()
  }

  /** 精确更新某商品的售罄状态（仅更新已存在于列表的商品，避免插入残缺空壳数据） */
  function updateGoodsSoldOutState(productId: string, isSoldOut: 0 | 1) {
    patchGoodsItem(productId, { isSoldOut })
  }

  /** IM: 商品售罄状态变更（type 24）— 按 productId 精确更新 isSoldOut（0=售罄 1=未售罄）。
   * 写入 soldOutCache（含时间戳）：列表追平让位 + 兜底 TTL，详见 applySoldOutCache。 */
  function handleProductSoldOut(eventData?: ProductEventPayload) {
    const productId = eventData?.productId || resolveGoodsId(mergeGoodsPayload(eventData?.data || {}))
    const isSoldOut = Number(eventData?.isSoldOut) === 0 ? 0 : 1
    if (productId) {
      soldOutCache.set(productId, { value: isSoldOut, setAt: Date.now() })
    }
    updateGoodsSoldOutState(productId, isSoldOut)
  }

  /**
   * 下单校验回写商品售罄/上下架状态（来自 getSoldOutStatus 接口的权威结果）。
   * 用于下单弹窗校验失败时，让列表/详情/推荐立即反映最新状态，避免用户重复尝试。
   * 与 IM 事件处理（handleProductSoldOut/handleProductDown）的区别：仅做数据层同步，不触发推送弹窗等副作用。
   */
  function applyOrderGoodsStatus(productId: string, payload: { isSoldOut?: number; status?: number }) {
    if (!productId) {
      return
    }
    const patch: Partial<LiveGoodsItem> = {}
    // 售罄：更新 isSoldOut 并写入 IM 售罄缓存（与 handleProductSoldOut 对齐，保证后续列表刷新沿用最新值）
    if (payload?.isSoldOut !== undefined && Number(payload.isSoldOut) === 0) {
      patch.isSoldOut = 0
      soldOutCache.set(productId, { value: 0, setAt: Date.now() })
    }
    // 下架：更新 isPublish（applyGoodsVisibility 会自动将其移出可见列表）
    if (payload?.status !== undefined && Number(payload.status) === 0) {
      patch.isPublish = 0
    }
    if (Object.keys(patch).length === 0) {
      return
    }
    patchGoodsItem(productId, patch)
    // 同步推荐讲解商品
    if (resolveGoodsId(recommendGoods.value) === productId) {
      recommendGoods.value = { ...recommendGoods.value, ...patch } as LiveGoodsItem
    }
    // 同步详情弹窗当前商品
    if (resolveGoodsId(storePopupDetailGoods.value) === productId) {
      storePopupDetailGoods.value = { ...storePopupDetailGoods.value, ...patch } as LiveGoodsItem
    }
  }

  /** IM: 价格显示/热卖等属性变更 — 仅刷新商品列表 */
  function handleProductRefresh() {
    scheduleGoodsReload()
  }

  eventBus.on(ProductEvents.PRODUCT_SORT_CHANGE, handleProductSortChange)
  eventBus.on(ProductEvents.RECOMMEND_PRODUCT_CHANGE, handleRecommendProductChange)
  eventBus.on(ProductEvents.PRODUCT_UP, handleProductUp)
  eventBus.on(ProductEvents.PRODUCT_DOWN, handleProductDown)
  eventBus.on(ProductEvents.PRODUCT_EXPLAIN, handleProductExplain)
  eventBus.on(ProductEvents.PRODUCT_EXPLAIN_END, handleProductExplainEnd)
  eventBus.on(ProductEvents.MINI_CART_ENABLED, handleMiniCartEnabled)
  eventBus.on(ProductEvents.MINI_CART_DISABLED, handleMiniCartDisabled)
  eventBus.on(ProductEvents.PRODUCT_SOLD_OUT, handleProductSoldOut)
  const productRefreshEvents = [
    ProductEvents.PRICE_DISPLAY_ENABLED,
    ProductEvents.PRICE_DISPLAY_DISABLED,
    ProductEvents.PRODUCT_HOT_SALE,
    ProductEvents.PRODUCT_HOT_SALE_ENABLED,
    ProductEvents.PRODUCT_HOT_SALE_CANCELLED,
  ] as const
  productRefreshEvents.forEach(event => eventBus.on(event, handleProductRefresh))

  watch(
    () => [
      liveCourseDetailReactive.courseTplId,
      liveCourseDetailReactive.playType,
      liveCourseDetailReactive.hasLivePlayback,
      liveCourseDetailReactive.productSwitch,
      liveCourseDetailReactive.isShowProduct,
      liveCourseDetailReactive.exclusiveLinkUrl,
      liveSystemVarReactive.isOpenMall,
      liveSystemVarReactive.isOpenExclusive,
      // ✅ 使用 getter 函数包裹可选参数，确保 Vue 能正确追踪响应式依赖
      courseStatus ? courseStatus.value : undefined,
    ] as const,
    (newValues, oldValues) => {
      const newTplId = newValues[0]
      const newProductSwitch = newValues[3]
      const newStatus = newValues[8] // courseStatus
      const oldTplId = oldValues?.[0]
      const oldProductSwitch = oldValues?.[3]
      const oldStatus = oldValues?.[8]
      const changedIndexes = oldValues
        ? newValues
          .map((value, index) => (value !== oldValues[index] ? index : -1))
          .filter(index => index !== -1)
        : ['immediate']

      // 状态守卫：非 success 状态时拦截（idle/undefined 豁免）
      if (newStatus !== undefined && newStatus !== CourseStatusEnum.idle
        && !canRequestBusinessData(newStatus)) {
        return
      }

      // 课程切换或商品开关变化时全量重置；其他字段（hasLivePlayback 等）变化仅触发刷新
      const shouldReset = oldTplId !== undefined && (newTplId !== oldTplId || newProductSwitch !== oldProductSwitch)
      if (shouldReset) {
        resetStoreState()
      }

      // 仅状态变化（如 idle -> success）且商品已加载时，不重复触发商品/推荐初始化请求。
      const hasNonStatusFieldChanged = !!oldValues
        && newValues.some((value, index) => index !== 8 && value !== oldValues[index])
      const isStatusOnlyChanged = !!oldValues
        && !hasNonStatusFieldChanged
        && newStatus !== oldStatus
      if (isStatusOnlyChanged && hasLoaded.value) {
        return
      }

      if (!canLoadGoods.value) {
        return
      }

      void (async () => {
        await loadGoodsList(true)
      })()
    },
    { immediate: true },
  )

  /**
   * 播放进度触发商品可见性更新（统一逻辑）
   *
   * @description
   * 状态收束后，不再区分直播/录播的触发条件：
   * - 所有模式在播放进度推进时都重新计算商品可见性
   * - 直播模式下 watchedSeconds 通常不会更新（播放器特性），不影响判断
   */
  watch(
    () => watchedSeconds.value,
    () => {
      if (!hasLoaded.value) {
        return
      }

      // 播放进度每推进一次，都重新计算商品可见性（时间线上下架）
      applyGoodsVisibility()
    },
  )

  onBeforeUnmount(() => {
    resetStoreState()
  })

  return {
    showProductEntry,
    productEntryLeft,
    productEntryLabel,
    miniCartEnabled,
    showStorePopup,
    storePopupDetailGoods,
    storePopupDetailGoodsInfo,
    clearStorePopupDetailGoodsInfo,
    isStoreLoading,
    storeErrorMessage,
    goodsList,
    recommendGoods,
    mergeGoodsPayloadInfo,
    showRecommendGoodsCard,
    goodsPushItem,
    goodsPushMode,
    showGoodsPushPopup,
    loadGoodsList,
    openStorePopup,
    closeStorePopup,
    clearStorePopupDetailGoods,
    setStorePopupVisible,
    openCartPage,
    openOrderPage,
    showOrderEntry,
    closeGoodsPushPopup,
    handleGoodsAction,
    applyOrderGoodsStatus,
  }
}
