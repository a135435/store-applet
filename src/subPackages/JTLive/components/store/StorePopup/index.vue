<!--
 * @module components/store/StorePopup
 * @description StorePopup 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * StorePopup 功能组件
 -->
<template>
  <van-popup
    :show="popupShow"
    position="bottom"
    round
    @close="handleClose"
  >
    <view class="popup-container">
      <view class="container-header">
        <view class="header-left">
          <view v-if="curPage === StorePageEnum.GOODSLIST" class="order" @click="jumpOrder">我的订单</view>
          <view v-else class="back" @click="handleBack">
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
        <Transition name="fade" appear>
          <GoodsList
            v-show="curPage === StorePageEnum.GOODSLIST"
            ref="goodsListRef"
            :course-tpl-id="pageContext.liveCourseDetailReactive.courseTplId"
            :course-id="pageContext.liveCourseDetailReactive.id"
            :course-title="pageContext.liveCourseDetailReactive.title"
            :page-params="pageParamsMap[curPage]"
            :play-type="pageContext.liveCourseDetailReactive.playType"
            :video-play-time="videoPlayTime"
            @changeTitle="changeTitle"
            @changeParams="changeParams"
            @closePopup="handleClose"
            @jumpBack="handleBack"
            @pushRouteStock="pushRouteStock"
            @update:curPage="handlePageChange"
          ></GoodsList>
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
        </Transition>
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
import type { LiveGoodsItem } from '@/subPackages/JTLive/services/api/product'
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

const curPage = ref<StorePageNumber>(StorePageEnum.GOODSLIST)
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
  await nextTick()
  if (curPage.value !== StorePageEnum.GOODSLIST) {
    pendingGoodsListReload.value = false
    return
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

  const rawProductType = Number(goods.productType ?? goods.type ?? 1)

  return {
    id: productId,
    isIntegral: convertIntegralType(rawProductType === 2 ? 2 : 1),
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

function handleBack() {
  if (!routeHistoryStocks.value.length) {
    curPage.value = StorePageEnum.GOODSLIST
    return
  }

  const previousPage = routeHistoryStocks.value.pop()
  if (previousPage) {
    curPage.value = previousPage
  }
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

function jumpOrder() {
  handleClose()
  pageContext.openOrderPage()
}

watch(
  () => popupShow.value,
  async (visible) => {
    if (!visible) {
      resetPageState()
      return
    }

    if (pageContext.storePopupDetailGoods.value) {
      return
    }

    resetPageState()
    await reload()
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

watch(
  () => pageContext.storePopupDetailGoods.value,
  async (goods) => {
    if (!goods) {
      return
    }

    await openGoodsDetail(goods)
    pageContext.clearStorePopupDetailGoods()
  },
  { immediate: true },
)

defineExpose({
  jumpPage,
})
</script>

<style lang="scss" scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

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
  }
}
</style>
