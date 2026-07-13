<!--
 * @module components/store/StorePopup
 * @description 直播间商品弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间商品购买弹窗，提供完整的购物流程页面导航。
 * 包含商品列表、商品详情、确认订单、地址管理等页面。
 *
 * @features
 * - 多页面导航：商品列表 → 商品详情 → 确认订单 → 地址管理
 * - 页面历史栈：支持返回上一页，最多10层历史
 * - 动态标题：根据当前页面显示对应标题
 * - 商品详情跳转：支持直接跳转到指定商品详情
 * - 页面参数传递：页面间参数通过 paramsMap 管理
 * - 状态自动清理：弹窗关闭时重置所有状态
 *
 * @pages
 * - GoodsList: 商品列表页（默认首页）
 * - GoodsDetail: 商品详情页
 * - ConfirmOrder: 确认订单页
 * - AddressList: 地址列表页
 * - EditAddress: 编辑地址页
 *
 * @example
 * ```vue
 * <StorePopup v-if="shouldRenderStorePopup" />
 * ```
 -->
<template>
  <van-popup
    :show="popupShow"
    position="bottom"
    round
    @close="handleClose"
    @after-leave="handleAfterLeave"
  >
    <view class="popup-container">
      <view class="container-header">
        <view class="header-left">
          <!-- <view v-if="curPage === StorePageEnum.GOODSLIST" class="order" @click="jumpOrder">我的订单</view> -->
          <view v-if="curPage !== StorePageEnum.GOODSLIST" class="back" @click="handleBack">
            <van-icon name="arrow-left" size="40rpx" color="#999999" />
          </view>
        </view>
        <view class="header-center">
          {{ pageInfo.title }}
        </view>
        <view class="header-right" @click="handleClose">
          <van-icon name="close" size="40rpx" color="#999999" />
        </view>
      </view>
      <view class="container-content">
        <view class="page-switcher">
          <view
            v-if="shouldRenderGoodsList"
            v-show="curPage === StorePageEnum.GOODSLIST"
            class="goods-list-page"
          >
            <GoodsList
              ref="goodsListRef"
              :course-tpl-id="pageContext.liveCourseDetailReactive.courseTplId"
              :course-id="pageContext.liveCourseDetailReactive.id"
              :course-title="pageContext.liveCourseDetailReactive.title"
              :page-params="pageParamsMap[StorePageEnum.GOODSLIST]"
              :play-type="pageContext.liveCourseDetailReactive.playType"
              :video-play-time="videoPlayTime"
              @changeTitle="changeTitle"
              @changeParams="changeParams"
              @closePopup="handleClose"
              @jumpBack="handleBack"
              @pushRouteStock="pushRouteStock"
              @update:curPage="handlePageChange"
            ></GoodsList>
          </view>
          <GoodsDetail
            v-if="curPage === StorePageEnum.GOODSDETAIL"
            ref="goodsDetailRef"
            :course-tpl-id="pageContext.liveCourseDetailReactive.courseTplId"
            :course-id="pageContext.liveCourseDetailReactive.id"
            :course-title="pageContext.liveCourseDetailReactive.title"
            :page-params="pageParamsMap[curPage]"
            @changeTitle="changeTitle"
            @changeParams="changeParams"
            @closePopup="handleClose"
            @jumpBack="handleBack"
            @pushRouteStock="pushRouteStock"
            @update:curPage="handlePageChange"
          ></GoodsDetail>
          <ConfirmOrder
            v-if="curPage === StorePageEnum.CONFIRMORDER"
            ref="confirmOrderRef"
            :course-tpl-id="pageContext.liveCourseDetailReactive.courseTplId"
            :course-id="pageContext.liveCourseDetailReactive.id"
            :course-title="pageContext.liveCourseDetailReactive.title"
            :page-params="pageParamsMap[curPage]"
            @changeTitle="changeTitle"
            @changeParams="changeParams"
            @closePopup="handleClose"
            @jumpBack="handleBack"
            @pushRouteStock="pushRouteStock"
            @update:curPage="handlePageChange"
          ></ConfirmOrder>
          <EditAddress
            v-if="curPage === StorePageEnum.EDITADDRESS"
            :course-tpl-id="pageContext.liveCourseDetailReactive.courseTplId"
            :course-id="pageContext.liveCourseDetailReactive.id"
            :course-title="pageContext.liveCourseDetailReactive.title"
            :page-params="pageParamsMap[curPage]"
            @changeTitle="changeTitle"
            @changeParams="changeParams"
            @closePopup="handleClose"
            @jumpBack="handleBack"
            @pushRouteStock="pushRouteStock"
            @update:curPage="handlePageChange"
          ></EditAddress>
          <AddressList
            v-if="curPage === StorePageEnum.ADDRESSLIST"
            :course-tpl-id="pageContext.liveCourseDetailReactive.courseTplId"
            :course-id="pageContext.liveCourseDetailReactive.id"
            :course-title="pageContext.liveCourseDetailReactive.title"
            :page-params="pageParamsMap[curPage]"
            @changeTitle="changeTitle"
            @changeParams="changeParams"
            @closePopup="handleClose"
            @jumpBack="handleBack"
            @pushRouteStock="pushRouteStock"
            @update:curPage="handlePageChange"
          ></AddressList>
        </view>
      </view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { StorePageEnum } from '@/enum/goodsTypeEnum'
import { isFunction } from '@/utils/isUtils'
import { convertIntegralType } from '@/utils/S/storeUtils'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { resolveLiveGoodsIntegralType, type LiveGoodsItem } from '@/subPackages/JTLive/services/api/product'
import type { PageInfo, PageNums, PageType } from './types'
import GoodsDetail from './pages/GoodsDetail/index.vue'
import GoodsList from './pages/GoodsList/index.vue'
import ConfirmOrder from './pages/ConfirmOrder/index.vue'
import EditAddress from './pages/EditAddress/index.vue'
import AddressList from './pages/AddressList/index.vue'

type StorePageNumber = Exclude<PageNums, null>

const pageContext = useLiveRoomPageContext()

const popupShow = computed({
  get: () => pageContext.showStorePopup.value,
  set: (value: boolean) => pageContext.handleStorePopupVisibleChange(value),
})

const videoPlayTime = computed(() => {
  return Number(pageContext.watchedSeconds?.value || 0)
})

// 初始页面预判：以"详情入口"打开（storePopupDetailGoods 已有值）时，首帧直接渲染 GoodsDetail，
// 避免依赖 watcher 异步纠正时序导致的瞬时列表渲染闪烁
const initialStorePage = pageContext.storePopupDetailGoods.value
  ? StorePageEnum.GOODSDETAIL
  : StorePageEnum.GOODSLIST
const curPage = ref<StorePageNumber>(initialStorePage)
// GoodsList 懒挂载：仅当“弹窗可见且当前为列表页”或“本次打开周期内曾进入过列表”时才渲染。
// 详情入口（storePopupDetailGoods 命中）首帧 curPage=GOODSDETAIL 且 hasVisitedList=false，
// GoodsList 及其内部 GoodsSkuModal/IntegralModal 均不创建，消除聚合弹窗直跳详情的主因卡顿。
// 进入列表后 hasVisitedList 置 true，列表→详情→返回时 GoodsList 常驻，保留搜索/分类/滚动状态。
const hasVisitedList = ref(false)
const shouldRenderGoodsList = computed(
  () => (popupShow.value && curPage.value === StorePageEnum.GOODSLIST) || hasVisitedList.value,
)
watch(
  [() => popupShow.value, () => curPage.value],
  ([visible, page]) => {
    if (visible && page === StorePageEnum.GOODSLIST) {
      hasVisitedList.value = true
    }
  },
  { immediate: true },
)
const maxStock = 10
const initParams: Record<StorePageNumber, any> = {
  [StorePageEnum.GOODSLIST]: null,
  [StorePageEnum.GOODSDETAIL]: null,
  [StorePageEnum.CONFIRMORDER]: null,
  [StorePageEnum.ADDRESSLIST]: null,
  [StorePageEnum.EDITADDRESS]: null,
}
const pageIndexMap: Record<StorePageNumber, PageType> = {
  [StorePageEnum.GOODSLIST]: 'GoodsList',
  [StorePageEnum.GOODSDETAIL]: 'GoodsDetail',
  [StorePageEnum.CONFIRMORDER]: 'ConfirmOrder',
  [StorePageEnum.ADDRESSLIST]: 'AddressList',
  [StorePageEnum.EDITADDRESS]: 'EditAddress',
}
const goodsListRef = ref<any>(null)
const goodsDetailRef = ref<any>(null)
const confirmOrderRef = ref<any>(null)
const routeHistoryStocks = ref<StorePageNumber[]>([])
const pageParamsMap = ref<Record<StorePageNumber, any>>({ ...initParams })
const pageInfoMap = ref(createPageInfoMap())
const pendingGoodsListReload = ref(false)
const lastPopupVisible = ref(false)
const pageInfo = computed<PageInfo>(() => pageInfoMap.value[pageIndexMap[curPage.value]])

function createPageInfoMap(): Record<PageType, PageInfo> {
  return {
    GoodsList: {
      index: StorePageEnum.GOODSLIST,
      key: 'GoodsList',
      title: '全部商品',
    },
    GoodsDetail: {
      index: StorePageEnum.GOODSDETAIL,
      key: 'GoodsDetail',
      title: '商品详情',
    },
    ConfirmOrder: {
      index: StorePageEnum.CONFIRMORDER,
      key: 'ConfirmOrder',
      title: '确认订单',
    },
    AddressList: {
      index: StorePageEnum.ADDRESSLIST,
      key: 'AddressList',
      title: '地址列表',
    },
    EditAddress: {
      index: StorePageEnum.EDITADDRESS,
      key: 'EditAddress',
      title: '新增地址',
    },
  }
}

async function reload() {
  if (curPage.value !== StorePageEnum.GOODSLIST) {
    pendingGoodsListReload.value = false
    return
  }

  for (let i = 0; i < 2 && !goodsListRef.value; i++) {
    await nextTick()
  }

  if (goodsListRef.value && isFunction(goodsListRef.value.reloadFn)) {
    pendingGoodsListReload.value = false
    await goodsListRef.value.reloadFn()
    return
  }

  pendingGoodsListReload.value = true
}

function resetPageState() {
  curPage.value = StorePageEnum.GOODSLIST
  hasVisitedList.value = popupShow.value
  routeHistoryStocks.value = []
  pageParamsMap.value = { ...initParams }
  pageInfoMap.value = createPageInfoMap()
  pendingGoodsListReload.value = false
}

function resolveGoodsId(goods?: LiveGoodsItem | null) {
  return String(goods?.productId || goods?.id || '')
}

function buildDetailPageParams(goods: LiveGoodsItem) {
  const productId = resolveGoodsId(goods)
  if (!productId) {
    return null
  }

  return {
    id: productId,
    isIntegral: convertIntegralType(resolveLiveGoodsIntegralType(goods)),
  }
}

async function jumpPage(page: PageType, params?: any) {
  const pageNum = pageInfoMap.value[page].index as StorePageNumber
  popupShow.value = true
  curPage.value = pageNum
  routeHistoryStocks.value = []
  pageParamsMap.value = { ...initParams }

  if (params) {
    changeParams(pageNum, params)
  }

  await reload()
}

async function openGoodsDetail(goods: LiveGoodsItem) {
  const pageParams = buildDetailPageParams(goods)
  if (!pageParams) {
    uni.showToast({
      title: '未获取到商品信息',
      icon: 'none',
    })
    return
  }

  await jumpPage('GoodsDetail', pageParams)
}

function handlePageChange(page: StorePageNumber) {
  curPage.value = page
}

async function handleBack() {
  if (!routeHistoryStocks.value.length) {
    curPage.value = StorePageEnum.GOODSLIST
    await reload()
    return
  }

  const previousPage = routeHistoryStocks.value.pop()
  if (previousPage) {
    curPage.value = previousPage
  }

  if (previousPage === StorePageEnum.GOODSLIST) {
    return
  }

  await reload()
}

function pushRouteStock(page: PageNums) {
  if (page == null) {
    return
  }

  if (routeHistoryStocks.value.length >= maxStock) {
    throw new Error(`最大历史栈：${maxStock}`)
  }

  routeHistoryStocks.value.push(page)
}

function changeParams(type: PageNums, params: any) {
  if (type == null) {
    return
  }

  pageParamsMap.value[type] = params
}

function changeTitle(page: PageType, title: string) {
  pageInfoMap.value[page].title = title
}

function handleClose() {
  popupShow.value = false
}

function handleAfterLeave() {
  if (popupShow.value) {
    return
  }

  resetPageState()
}

function jumpOrder() {
  handleClose()
  pageContext.openOrderPage()
}

function consumePendingDetailGoods(goods: LiveGoodsItem) {
  const pageParams = buildDetailPageParams(goods)
  if (pageParams) {
    curPage.value = StorePageEnum.GOODSDETAIL
    pageParamsMap.value = { ...initParams }
    pageParamsMap.value[StorePageEnum.GOODSDETAIL] = pageParams
    routeHistoryStocks.value = []
  }

  pageContext.clearStorePopupDetailGoods()
}

watch(
  [() => popupShow.value, () => pageContext.storePopupDetailGoods.value],
  async ([visible, pendingGoods]) => {
    const wasVisible = lastPopupVisible.value
    lastPopupVisible.value = visible

    if (!visible) {
      return
    }

    // 如果有商品详情数据，直接跳转到 GoodsDetail 页面
    // 避免先显示 GoodsList 再跳转导致的闪烁
    if (pendingGoods) {
      consumePendingDetailGoods(pendingGoods)
      return
    }

    if (!wasVisible) {
      resetPageState()
      await reload()
    }
  },
  { immediate: true },
)

watch(
  () => goodsListRef.value,
  async (instance) => {
    if (!instance || !pendingGoodsListReload.value || !popupShow.value) {
      return
    }

    await reload()
  },
)

defineExpose({
  jumpPage,
})
</script>

<style lang="scss" scoped>
.popup-container {
  width: 100vw;
  height: 65vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;

  .container-header {
    display: flex;
    justify-content: space-between;
    padding: 10px 12px;
    font-size: 16px;
    position: relative;

    .header-left {
      display: flex;
      align-items: center;
      color: #999999;

      .back {
        margin-right: 12px;
      }
    }

    .header-center {
      position: absolute;
      right: 50%;
      top: 12px;
      transform: translateX(50%);
    }
  }

  .container-content {
    flex: 1;
    overflow-y: scroll;
    box-sizing: border-box;

    .page-switcher {
      height: 100%;

      .goods-list-page {
        height: 100%;
      }
    }
  }
}
</style>
