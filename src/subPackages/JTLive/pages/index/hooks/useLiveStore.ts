/**
 * 直播商品能力 Hook
 *
 * @description
 * 负责直播间商品入口、推荐商品、商品推送以及商品跳转闭环。
 */

import { computed, onUnmounted, ref, watch } from 'vue'
import { RouteName } from '@/routes/enums/routeNameEnum'
import { switchTab } from '@/routes/utils/navigateUtils'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { IMEvents } from '@/subPackages/JTLive/core/event/types'
import { CommentTypeEnum } from '@/subPackages/JTLive/modules/im/constants/comment'
import type { LiveGoodsItem } from '@/subPackages/JTLive/services/api/product'
import { queryLiveGoodsList, queryLiveRecommendGoods } from '@/subPackages/JTLive/services/api/product'
import type { JTLiveCourseDetail, JTLiveSystemVar } from '@/subPackages/JTLive/types/room'
import { globalTimerRegistry, TimerNamespace, type TimerId } from '@/subPackages/JTLive/core/utils/timers/registry'

type GoodsPushMode = 'up' | 'down'
interface GoodsReloadOptions {
  refreshRecommend?: boolean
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
    productType: source.productType ?? source.type,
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
) {
  const eventBus = useEventBus()

  const showStorePopup = ref(false)
  const isStoreLoading = ref(false)
  const storeErrorMessage = ref('')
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

  const productEntryBlocked = computed(() => {
    if (!liveSystemVarReactive.isOpenMall) {
      return true
    }

    if (liveCourseDetailReactive.isShowProduct === 0) {
      return true
    }

    return !!liveCourseDetailReactive.exclusiveLinkUrl && liveSystemVarReactive.isOpenExclusive
  })

  const canLoadGoods = computed(() => {
    if (!liveCourseDetailReactive.courseTplId || productEntryBlocked.value) {
      return false
    }

    if (liveCourseDetailReactive.playType === 1) {
      return miniCartEnabled.value
    }

    return true
  })

  const showProductEntry = computed(() => {
    if (productEntryBlocked.value) {
      return false
    }

    if (liveCourseDetailReactive.playType === 1) {
      return miniCartEnabled.value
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

  function resolveRecommendShowSeconds(item?: LiveGoodsItem | null) {
    const seconds = Number(item?.productShowTime || liveCourseDetailReactive.productShowTime || 5)
    return seconds > 0 ? seconds : 5
  }

  function findGoodsById(productId: string) {
    if (!productId) {
      return null
    }

    return goodsList.value.find(item => resolveGoodsId(item) === productId) || null
  }

  function syncGoodsListItem(item: LiveGoodsItem | null) {
    if (!item) {
      return
    }

    const productId = resolveGoodsId(item)
    if (!productId) {
      return
    }

    const index = goodsList.value.findIndex(goods => resolveGoodsId(goods) === productId)
    if (index === -1) {
      goodsList.value = [item, ...goodsList.value]
      return
    }

    const nextGoodsList = [...goodsList.value]
    nextGoodsList[index] = {
      ...nextGoodsList[index],
      ...item,
    }
    goodsList.value = nextGoodsList
  }

  function syncRecommendGoods() {
    if (!recommendGoods.value) {
      return
    }

    const productId = resolveGoodsId(recommendGoods.value)
    if (!productId) {
      return
    }

    const latestGoods = findGoodsById(productId)
    if (!latestGoods) {
      return
    }

    recommendGoods.value = {
      ...recommendGoods.value,
      ...latestGoods,
    }
  }

  function buildGoodsFromPayload(payload?: Record<string, any>) {
    const normalizedGoods = normalizeLiveGoodsItem(payload)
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

  function presentRecommendGoods(item: LiveGoodsItem | null) {
    if (!item || !showProductEntry.value) {
      return
    }

    recommendGoods.value = item
    recommendCardVisible.value = true
    clearRecommendHideTimer()

    recommendHideTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.UI,
      () => {
        recommendCardVisible.value = false
      },
      resolveRecommendShowSeconds(item) * 1000,
      'LiveStore - hideRecommendCard',
    )
  }

  function presentGoodsPush(item: LiveGoodsItem | null, mode: GoodsPushMode) {
    if (!item) {
      return
    }

    goodsPushMode.value = mode
    goodsPushItem.value = item
    goodsPushVisible.value = true
    clearGoodsPushHideTimer()

    goodsPushHideTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.UI,
      () => {
        goodsPushVisible.value = false
        goodsPushItem.value = null
      },
      mode === 'up' ? 5000 : 3000,
      'LiveStore - hideGoodsPush',
    )
  }

  async function loadGoodsList(force = false) {
    if (!canLoadGoods.value) {
      goodsList.value = []
      hasReplayGoods.value = false
      storeErrorMessage.value = ''
      hasLoaded.value = false
      return
    }

    if (!liveCourseDetailReactive.courseTplId) {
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

      goodsList.value = (Array.isArray(response?.records) ? response.records : [])
        .map(item => normalizeLiveGoodsItem(item))
        .filter((item): item is LiveGoodsItem => !!item)
      hasReplayGoods.value = goodsList.value.length > 0
      hasLoaded.value = true
      syncRecommendGoods()

      if (!recommendGoods.value) {
        const fallbackRecommendGoods = goodsList.value.find(item => toNumber(item.isRecommend) === 1) || null
        if (fallbackRecommendGoods) {
          recommendGoods.value = fallbackRecommendGoods
        }
      }
    }
    catch (error) {
      if (requestVersion !== goodsListRequestVersion) {
        return
      }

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

    try {
      const response = await queryLiveRecommendGoods(liveCourseDetailReactive.courseTplId)
      if (requestVersion !== recommendGoodsRequestVersion) {
        return
      }

      const recommendFromApi = normalizeLiveGoodsItem(response)
      const fallbackRecommendGoods = goodsList.value.find(item => toNumber(item.isRecommend) === 1) || null
      const nextRecommendGoods = recommendFromApi || fallbackRecommendGoods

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

      const fallbackRecommendGoods = goodsList.value.find(item => toNumber(item.isRecommend) === 1) || null
      if (!fallbackRecommendGoods) {
        return
      }

      recommendGoods.value = fallbackRecommendGoods
      presentRecommendGoods(fallbackRecommendGoods)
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
    await loadGoodsList()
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

    closeStorePopup()
    closeGoodsPushPopup()
    storePopupDetailGoods.value = normalizedGoods
    showStorePopup.value = true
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

  function handleProductControlMessage(eventData: { type: string, data: Record<string, any> }) {
    const messageType = toNumber(eventData?.type)
    const payload = eventData?.data || {}

    if (messageType == null) {
      return
    }

    // 商品相关的 IM 控制消息统一在这里收口，页面和弹层只消费已经归一化的商品状态。
    switch (messageType) {
      case CommentTypeEnum.productSortChange:
        scheduleGoodsReload()
        break
      case CommentTypeEnum.recommendProductChange:
        scheduleGoodsReload({ refreshRecommend: true })
        break
      case CommentTypeEnum.goodsUpTip: {
        const goods = buildGoodsFromPayload(payload)
        if (goods) {
          syncGoodsListItem(goods)
          presentGoodsPush(goods, 'up')
          if (toNumber(goods.isRecommend) === 1) {
            presentRecommendGoods(goods)
          }
        }
        scheduleGoodsReload({ refreshRecommend: true })
        break
      }
      case CommentTypeEnum.goodsDownTip: {
        const productId = resolveGoodsId(payload)
        if (productId) {
          goodsList.value = goodsList.value.filter(item => resolveGoodsId(item) !== productId)
          if (resolveGoodsId(recommendGoods.value) === productId) {
            recommendGoods.value = null
            hideRecommendGoodsCard()
          }
        }

        const goods = buildGoodsFromPayload(payload)
        if (goods) {
          presentGoodsPush(goods, 'down')
        }
        scheduleGoodsReload({ refreshRecommend: true })
        break
      }
      case CommentTypeEnum.productExplain: {
        const goods = buildGoodsFromPayload(payload)
        if (goods) {
          presentRecommendGoods(goods)
        }
        else {
          scheduleGoodsReload({ refreshRecommend: true })
        }
        break
      }
      case CommentTypeEnum.productExplainEnd:
        void loadRecommendGoods(true)
        break
      case CommentTypeEnum.enableMiniCart:
        miniCartEnabled.value = true
        break
      case CommentTypeEnum.disableMiniCart:
        miniCartEnabled.value = false
        closeStorePopup()
        break
      case CommentTypeEnum.enablePriceDisplay:
      case CommentTypeEnum.disablePriceDisplay:
      case CommentTypeEnum.productSale:
      case CommentTypeEnum.cancelProductSale:
      case CommentTypeEnum.productHotSale:
      case CommentTypeEnum.enableProductHotSale:
      case CommentTypeEnum.cancelProductHotSale:
        scheduleGoodsReload({ refreshRecommend: true })
        break
      default:
        break
    }
  }

  eventBus.on(IMEvents.CONTROL_MESSAGE, handleProductControlMessage)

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
    closeGoodsPushPopup,
    handleGoodsAction,
  }
}
