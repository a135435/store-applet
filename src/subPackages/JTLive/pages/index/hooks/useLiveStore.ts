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
import { computed, onUnmounted, ref, watch } from 'vue'
import { RouteName } from '@/routes/enums/routeNameEnum'
import { switchTab } from '@/routes/utils/navigateUtils'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { ProductEvents } from '@/subPackages/JTLive/core/event/types'
import type { LiveGoodsItem } from '@/subPackages/JTLive/services/api/product'
import { queryLiveGoodsList, queryLiveRecommendGoods, resolveLiveGoodsIntegralType } from '@/subPackages/JTLive/services/api/product'
import { goodsDetail, goodsIntergralDetail } from '@/services/api/S/product'  // 🔧 新增：商品详情 API
import type { JTLiveCourseDetail, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils/timers/registry'

type GoodsPushMode = 'up' | 'down'
interface GoodsReloadOptions {
  refreshRecommend?: boolean
}

interface ProductEventPayload {
  productId: string
  data?: Record<string, any>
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

function resolveGoodsId(item?: Partial<LiveGoodsItem> | null): string {
  if (!item) {
    return ''
  }

  return String(item.productId || item.id || '')
}

function mergeGoodsPayload(payload?: Record<string, any> | null) {
  if (!payload || typeof payload !== 'object') {
    return {}
  }

  return {
    ...payload,
    ...(payload.customData || {}),
  }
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
) {
  const eventBus = useEventBus()

  const showStorePopup = ref(false)
  const isStoreLoading = ref(false)
  const storeErrorMessage = ref('')
  // allGoodsList 保留接口全量商品，goodsList 只保留当前播放时间点真正可见的商品。
  const allGoodsList = ref<LiveGoodsItem[]>([])
  const goodsList = ref<LiveGoodsItem[]>([])
  const hasLoaded = ref(false)
  const miniCartEnabled = ref(liveCourseDetailReactive.productSwitch === 1)
  const hasReplayGoods = ref(false)
  const storePopupDetailGoods = ref<LiveGoodsItem | null>(null)
  const recommendGoods = ref<LiveGoodsItem | null>(null)
  const goodsPushItem = ref<LiveGoodsItem | null>(null)
  const goodsPushMode = ref<GoodsPushMode>('up')
  const recommendCardVisible = ref(false)
  const goodsPushVisible = ref(false)

  let goodsReloadTimer: TimerId | null = null
  let recommendHideTimer: TimerId | null = null
  let goodsPushHideTimer: TimerId | null = null
  let goodsListRequestVersion = 0
  let recommendGoodsRequestVersion = 0
  let goodsReloadRunnerVersion = 0
  let goodsReloadPromise: Promise<void> | null = null
  let pendingGoodsReloadOptions: GoodsReloadOptions | null = null

  // S2: 上下架弹窗频率限制（5 分钟内不重复播报）
  const POPUP_GAP_TIME = 5 * 60 * 1000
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
   */
  const canLoadGoods = computed(() => {
    if (!liveCourseDetailReactive.courseTplId || productEntryBlocked.value) {
      return false
    }

    return miniCartEnabled.value
  })

  /**
   * 商品入口显示条件（统一逻辑）
   *
   * @description
   * 状态收束后，不再区分直播/录播的显示条件：
   * - 商品开关启用 + miniCartEnabled + 有课程模板即可显示
   * - hasReplayGoods 统一表示有可见商品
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

    return hasReplayGoods.value
  })

  const productEntryLeft = computed(() => {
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

  function clearGoodsReloadTimer() {
    if (goodsReloadTimer) {
      globalTimerRegistry.clearTimeout(goodsReloadTimer)
      goodsReloadTimer = null
    }
  }

  function clearRecommendHideTimer() {
    if (recommendHideTimer) {
      globalTimerRegistry.clearTimeout(recommendHideTimer)
      recommendHideTimer = null
    }
  }

  function clearGoodsPushHideTimer() {
    if (goodsPushHideTimer) {
      globalTimerRegistry.clearTimeout(goodsPushHideTimer)
      goodsPushHideTimer = null
    }
  }

  function mergeGoodsReloadOptions(current: GoodsReloadOptions | null, next?: GoodsReloadOptions) {
    if (!current && !next) {
      return null
    }

    return {
      refreshRecommend: !!current?.refreshRecommend || !!next?.refreshRecommend,
    }
  }

  function queueGoodsReload(options?: GoodsReloadOptions) {
    pendingGoodsReloadOptions = mergeGoodsReloadOptions(pendingGoodsReloadOptions, options)

    if (goodsReloadPromise) {
      return
    }

    const nextOptions = pendingGoodsReloadOptions
    pendingGoodsReloadOptions = null
    const runnerVersion = ++goodsReloadRunnerVersion

    goodsReloadPromise = (async () => {
      await loadGoodsList(true)

      if (nextOptions?.refreshRecommend) {
        await loadRecommendGoods(true)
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

  function closeGoodsPushPopup() {
    clearGoodsPushHideTimer()
    goodsPushVisible.value = false
    goodsPushItem.value = null
  }

  function hideRecommendGoodsCard() {
    clearRecommendHideTimer()
    recommendCardVisible.value = false
  }

  /**
   * 计算推荐商品卡片显示秒数
   * @returns number 表示显示秒数，null 表示一直显示（不启动定时器）
   */
  function resolveRecommendShowSeconds(item?: LiveGoodsItem | null): number | null {
    const seconds = Number(item?.productShowTime ?? liveCourseDetailReactive.productShowTime ?? 5)
    // seconds <= 0 表示一直显示，返回 null 表示不启动隐藏定时器
    return seconds > 0 ? seconds : null
  }

  function findGoodsById(productId: string, sourceList = allGoodsList.value) {
    if (!productId) {
      return null
    }

    return sourceList.find(item => resolveGoodsId(item) === productId) || null
  }

  function findVisibleGoodsById(productId: string) {
    return findGoodsById(productId, goodsList.value)
  }

  function resolveCurrentGoodsSeconds() {
    return Math.max(0, Number(watchedSeconds.value || 0))
  }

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
   * 判断商品是否在当前时间点可见（统一逻辑，不再区分直播/录播）
   *
   * @description
   * 状态收束后，商品可见性判断统一处理：
   * - 所有模式都执行时间线可见性判断
   * - 播放器层的伪直播差异处理（循环模式）不影响商品层
   * - 第二轮伪直播跳过自动上下架（courseFirstFinishStatus）
   */
  function isGoodsVisibleByTimeline(item: LiveGoodsItem) {
    if (toNumber(item.isPublish) === 0) {
      return false
    }

    // S4: 第二轮伪直播（录播完播后自动重播）跳过自动上下架规则
    const firstFinishStatus = liveCourseDetailReactive.courseFirstFinishStatus
    if (firstFinishStatus === true || firstFinishStatus === 'true') {
      return true
    }

    // S1: 兼容 productAutoConfigList 数组结构
    const autoConfigs = item.productAutoConfigList
    if (Array.isArray(autoConfigs) && autoConfigs.length > 0) {
      const currentSeconds = resolveCurrentGoodsSeconds()
      return autoConfigs.some((rule: Record<string, unknown>) => {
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

  // 推荐卡、商品详情弹层、上下架提示都依赖“当前可见商品”，因此每次时间线变化后都要同步一次。
  function syncTransientGoodsState() {
    if (storePopupDetailGoods.value) {
      const visibleDetailGoods = findVisibleGoodsById(resolveGoodsId(storePopupDetailGoods.value))
      if (!visibleDetailGoods) {
        storePopupDetailGoods.value = null
      }
      else {
        storePopupDetailGoods.value = visibleDetailGoods
      }
    }

    if (recommendGoods.value) {
      const visibleRecommendGoods = findVisibleGoodsById(resolveGoodsId(recommendGoods.value))
      if (!visibleRecommendGoods) {
        recommendGoods.value = null
        hideRecommendGoodsCard()
      }
      else {
        recommendGoods.value = {
          ...recommendGoods.value,
          ...visibleRecommendGoods,
        }
      }
    }

    if (goodsPushMode.value === 'up' && goodsPushItem.value) {
      const visiblePushGoods = findVisibleGoodsById(resolveGoodsId(goodsPushItem.value))
      if (!visiblePushGoods) {
        closeGoodsPushPopup()
      }
      else {
        goodsPushItem.value = {
          ...goodsPushItem.value,
          ...visiblePushGoods,
        }
      }
    }
  }

  function applyGoodsVisibility() {
    goodsList.value = allGoodsList.value.filter(item => isGoodsVisibleByTimeline(item))
    hasReplayGoods.value = goodsList.value.length > 0
    syncTransientGoodsState()
  }

  function syncGoodsListItem(item: LiveGoodsItem | null) {
    if (!item) {
      return
    }

    const productId = resolveGoodsId(item)
    if (!productId) {
      return
    }

    const index = allGoodsList.value.findIndex(goods => resolveGoodsId(goods) === productId)
    if (index === -1) {
      allGoodsList.value = [item, ...allGoodsList.value]
      applyGoodsVisibility()
      return
    }

    const nextGoodsList = [...allGoodsList.value]
    nextGoodsList[index] = {
      ...nextGoodsList[index],
      ...item,
    }
    allGoodsList.value = nextGoodsList
    applyGoodsVisibility()
  }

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
      recommendGoods.value = null
      hideRecommendGoodsCard()
      return
    }

    recommendGoods.value = {
      ...recommendGoods.value,
      ...latestGoods,
    }
  }

  function buildGoodsFromPayload(payload?: Record<string, any>) {
    // 商品上下架消息中，商品信息可能位于 payload.customData（normalizeIncomingMessage 后）
    // 也可能直接在 payload 顶层（原始 IM 消息格式）
    const mergedPayload = mergeGoodsPayload(payload)
    const normalizedGoods = normalizeLiveGoodsItem(mergedPayload)
    const productId = resolveGoodsId(normalizedGoods)
    const goodsInList = productId ? findGoodsById(productId) : null

    if (!goodsInList && !normalizedGoods) {
      return null
    }

    return normalizeLiveGoodsItem({
      ...(goodsInList || {}),
      ...(normalizedGoods || {}),
    })
  }

  /**
   * 展示推荐商品卡片（统一逻辑）
   *
   * @description
   * 状态收束后，推荐商品可见性判断统一：
   * - 所有模式都检查时间线可见性
   * - 播放器层的伪直播差异处理不影响商品层
   */
  function presentRecommendGoods(item: LiveGoodsItem | null) {
    if (!item || !showProductEntry.value) {
      return
    }

    // 过滤已下架商品（统一逻辑）
    if (toNumber(item.isPublish) === 0) {
      return
    }

    const productId = resolveGoodsId(item)
    // 统一检查时间线可见性
    const visibleGoods = productId ? findVisibleGoodsById(productId) : null
    if (productId && !visibleGoods) {
      return
    }

    recommendGoods.value = visibleGoods || item
    recommendCardVisible.value = true
    clearRecommendHideTimer()

    // 只有当 showSeconds 有值时才启动定时器隐藏（null 表示一直显示）
    const showSeconds = resolveRecommendShowSeconds(item)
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
  }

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
    goodsPushItem.value = item
    goodsPushVisible.value = true
    clearGoodsPushHideTimer()

    // S3: 下架弹窗 60 秒自动关闭，上架弹窗 5 秒自动关闭
    const hideDelay = mode === 'up' ? 5000 : 60000
    goodsPushHideTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.UI,
      () => {
        goodsPushVisible.value = false
        goodsPushItem.value = null
      },
      hideDelay,
      'LiveStore - hideGoodsPush',
    )
  }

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

      // 🔧 FIX: 批量查询商品详情，补充缺失的商品基本信息
      const rawRecords = Array.isArray(response?.records) ? response.records : []
      allGoodsList.value = rawRecords
        .map(item => normalizeLiveGoodsItem(item))
        .filter((item): item is LiveGoodsItem => !!item)

      const productIds = allGoodsList.value
        .map(item => resolveGoodsId(item))
        .filter(id => !!id)

      if (productIds.length > 0) {
        // 并发查询所有商品详情
        const detailPromises = productIds.map(productId => {
          const goodsItem = allGoodsList.value.find(item => resolveGoodsId(item) === productId)
          const productType = resolveLiveGoodsIntegralType(goodsItem)

          // 根据商品类型选择 API
          const api = productType === 2 ? goodsIntergralDetail : goodsDetail
          return api(productId).catch(() => null)
        })

        const detailResults = await Promise.all(detailPromises)

        // 合并商品详情数据到 allGoodsList
        allGoodsList.value = allGoodsList.value.map((item) => {
          const productId = resolveGoodsId(item)
          const detailIndex = productIds.indexOf(productId)
          const detailData = detailResults[detailIndex]

          if (detailData && typeof detailData === 'object') {
            return normalizeLiveGoodsItem({
              ...detailData,  // 商品详情数据
              ...item,        // 课程商品关联数据（保留 productAutoConfigList）
              productId: detailData.productId || item.productId,
              id: item.id,  // 课程商品关联 ID
            })
          }

          return item
        })
      }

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
    }
  }

  async function loadRecommendGoods(force = false) {
    if (!showProductEntry.value || !liveCourseDetailReactive.courseTplId) {
      recommendGoods.value = null
      hideRecommendGoodsCard()
      return
    }

    if (!force && recommendGoods.value) {
      return
    }

    const requestVersion = ++recommendGoodsRequestVersion

    /**
     * 推荐商品加载（统一逻辑）
     *
     * @description
     * 状态收束后，推荐商品可见性判断统一：
     * - 所有模式都检查时间线可见性
     * - 接口返回的推荐商品必须在当前时刻可见才展示
     */
    try {
      const response = await queryLiveRecommendGoods(liveCourseDetailReactive.courseTplId)
      if (requestVersion !== recommendGoodsRequestVersion) {
        return
      }

      const recommendFromApi = normalizeLiveGoodsItem(response)
      // 统一检查时间线可见性，避免接口虽返回推荐商品，但当前时刻其实还没到上架时间
      const nextRecommendGoods = recommendFromApi
        ? findVisibleGoodsById(resolveGoodsId(recommendFromApi))
        : null

      if (!nextRecommendGoods) {
        recommendGoods.value = null
        hideRecommendGoodsCard()
        return
      }

      recommendGoods.value = nextRecommendGoods
      presentRecommendGoods(nextRecommendGoods)
    }
    catch {
      if (requestVersion !== recommendGoodsRequestVersion) {
        return
      }
    }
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

  function closeStorePopup() {
    showStorePopup.value = false
    storePopupDetailGoods.value = null
  }

  function setStorePopupVisible(value: boolean) {
    if (!value) {
      closeStorePopup()
      return
    }

    void openStorePopup()
  }

  function openCartPage() {
    closeStorePopup()
    closeGoodsPushPopup()

    switchTab({
      url: RouteName.Cart,
    })
  }

  function openOrderPage() {
    closeStorePopup()
    closeGoodsPushPopup()

    uni.navigateTo({
      url: `/${RouteName.Order}`,
    })
  }

  function clearStorePopupDetailGoods() {
    storePopupDetailGoods.value = null
  }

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
    // 再打开弹窗（避免先关闭再打开导致卡片闪烁）
    showStorePopup.value = true
    // 最后加载商品列表（不影响弹窗显示）
    await loadGoodsList()
  }

  function handleGoodsAction(item: LiveGoodsItem) {
    void openGoodsDetail(item)
  }

  function resetStoreState() {
    clearGoodsReloadTimer()
    clearRecommendHideTimer()
    clearGoodsPushHideTimer()
    goodsListRequestVersion += 1
    recommendGoodsRequestVersion += 1
    goodsReloadRunnerVersion += 1
    goodsReloadPromise = null
    pendingGoodsReloadOptions = null

    // S2: 重置弹窗频率限制
    lastUpPopupTime = 0
    lastDownPopupTime = 0

    allGoodsList.value = []
    goodsList.value = []
    isStoreLoading.value = false
    storeErrorMessage.value = ''
    hasLoaded.value = false
    hasReplayGoods.value = false
    showStorePopup.value = false
    storePopupDetailGoods.value = null
    miniCartEnabled.value = liveCourseDetailReactive.productSwitch === 1
    recommendGoods.value = null
    goodsPushItem.value = null
    recommendCardVisible.value = false
    goodsPushVisible.value = false
  }

  function handleProductSortChange() {
    scheduleGoodsReload()
  }

  function handleRecommendProductChange() {
    scheduleGoodsReload({ refreshRecommend: true })
  }

  function handleProductUp(eventData?: ProductEventPayload) {
    const goods = buildGoodsFromPayload(eventData?.data || {})
    if (goods) {
      syncGoodsListItem(goods)
      presentGoodsPush(goods, 'up')
      if (toNumber(goods.isRecommend) === 1) {
        presentRecommendGoods(goods)
      }
    }

    scheduleGoodsReload({ refreshRecommend: true })
  }

  function handleProductDown(eventData?: ProductEventPayload) {
    const payload = eventData?.data || {}
    const productId = eventData?.productId || resolveGoodsId(mergeGoodsPayload(payload))
    if (productId) {
      allGoodsList.value = allGoodsList.value.filter(item => resolveGoodsId(item) !== productId)
      goodsList.value = goodsList.value.filter(item => resolveGoodsId(item) !== productId)
      if (resolveGoodsId(recommendGoods.value) === productId) {
        recommendGoods.value = null
        hideRecommendGoodsCard()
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
    scheduleGoodsReload({ refreshRecommend: true })
  }

  function handleProductExplain(eventData?: ProductEventPayload) {
    const goods = buildGoodsFromPayload(eventData?.data || {})
    if (goods) {
      presentRecommendGoods(goods)
      return
    }

    scheduleGoodsReload({ refreshRecommend: true })
  }

  function handleProductExplainEnd() {
    recommendGoods.value = null
    hideRecommendGoodsCard()
  }

  function handleMiniCartEnabled() {
    miniCartEnabled.value = true
  }

  function handleMiniCartDisabled() {
    miniCartEnabled.value = false
    closeStorePopup()
  }

  function handleProductRefresh() {
    scheduleGoodsReload({ refreshRecommend: true })
  }

  eventBus.on(ProductEvents.PRODUCT_SORT_CHANGE, handleProductSortChange)
  eventBus.on(ProductEvents.RECOMMEND_PRODUCT_CHANGE, handleRecommendProductChange)
  eventBus.on(ProductEvents.PRODUCT_UP, handleProductUp)
  eventBus.on(ProductEvents.PRODUCT_DOWN, handleProductDown)
  eventBus.on(ProductEvents.PRODUCT_EXPLAIN, handleProductExplain)
  eventBus.on(ProductEvents.PRODUCT_EXPLAIN_END, handleProductExplainEnd)
  eventBus.on(ProductEvents.MINI_CART_ENABLED, handleMiniCartEnabled)
  eventBus.on(ProductEvents.MINI_CART_DISABLED, handleMiniCartDisabled)
  eventBus.on(ProductEvents.PRICE_DISPLAY_ENABLED, handleProductRefresh)
  eventBus.on(ProductEvents.PRICE_DISPLAY_DISABLED, handleProductRefresh)
  eventBus.on(ProductEvents.PRODUCT_SALE, handleProductRefresh)
  eventBus.on(ProductEvents.CANCEL_PRODUCT_SALE, handleProductRefresh)
  eventBus.on(ProductEvents.PRODUCT_HOT_SALE, handleProductRefresh)
  eventBus.on(ProductEvents.PRODUCT_HOT_SALE_ENABLED, handleProductRefresh)
  eventBus.on(ProductEvents.PRODUCT_HOT_SALE_CANCELLED, handleProductRefresh)

  watch(
    () => [
      liveCourseDetailReactive.courseTplId,
      liveCourseDetailReactive.playType,
      liveCourseDetailReactive.productSwitch,
      liveCourseDetailReactive.isShowProduct,
      liveCourseDetailReactive.exclusiveLinkUrl,
      liveSystemVarReactive.isOpenMall,
      liveSystemVarReactive.isOpenExclusive,
    ],
    () => {
      // 切换课程或商品开关时重置整套商品态，避免上一场直播的推荐卡片、弹层和缓存列表残留。
      resetStoreState()

      if (!canLoadGoods.value) {
        return
      }

      if (liveCourseDetailReactive.playType === 1) {
        void loadRecommendGoods(true)
        return
      }

      void loadGoodsList(true)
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

  onUnmounted(() => {
    resetStoreState()
  })

  return {
    showProductEntry,
    productEntryLeft,
    productEntryLabel,
    miniCartEnabled,
    showStorePopup,
    storePopupDetailGoods,
    isStoreLoading,
    storeErrorMessage,
    goodsList,
    recommendGoods,
    showRecommendGoodsCard,
    goodsPushItem,
    goodsPushMode,
    showGoodsPushPopup,
    loadGoodsList,
    loadRecommendGoods,
    openStorePopup,
    closeStorePopup,
    clearStorePopupDetailGoods,
    setStorePopupVisible,
    openCartPage,
    openOrderPage,
    showOrderEntry,
    closeGoodsPushPopup,
    handleGoodsAction,
  }
}
