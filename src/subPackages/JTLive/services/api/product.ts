/**
 * @module services/api/product
 * @description product 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * product 相关功能
 */

import { JRequest } from '@/services'
import { sPlatformUrl } from '@/utils/S/urlUtils'

const enum ProductApi {
  list = '/applet/mall/getProductList',
  recommend = '/applet/mall/getRecommendProduct',
}

/** 录播模式下架提示（由 useLiveStore.applyGoodsVisibility 注入） */
export interface ShelfDownTip {
  isShowTip: boolean
  tipTime: number
  tipText: string
}

/** 单条自动上下架规则（productAutoConfigList 数组元素或顶层字段） */
export interface ProductAutoConfig {
  productShelfTime?: number | string
  productShelfDownTime?: number | string
  shelfDownType?: 0 | 1 | number | string
  isAutoShelf?: 0 | 1 | number | string
  isShelfDownTip?: 0 | 1 | number | string
  shelfDownTipTime?: number | string
  shelfDownTipType?: 0 | 1 | number | string
  shelfDownTipWord?: string
}

export interface LiveGoodsItem {
  id?: string
  productId?: string
  productName?: string
  frontName?: string
  firstImg?: string
  productImg?: string
  productImgUrl?: string
  img?: string
  goodsImage?: string
  goodsName?: string
  name?: string
  price?: number | string
  salePrice?: number | string
  marketPrice?: number | string
  cateId?: string
  cateName?: string
  productType?: number | string
  appId?: string | false
  type?: number | string
  isRecommend?: 0 | 1 | number | string
  isPublish?: 0 | 1 | number | string
  productShowTime?: number | string
  /** 推荐讲解卡片展示到期时间；当前时间必须早于该时间才允许初始化展示 */
  productShowEndTime?: string
  productPosition?: 0 | 1 | number | string
  productShelfTime?: number | string
  productShelfDownTime?: number | string
  shelfDownType?: 0 | 1 | number | string
  isAutoShelf?: 0 | 1 | number | string
  shelfTipWord?: string
  /** 下架提示配置 */
  isShelfDownTip?: 0 | 1 | number | string
  shelfDownTipTime?: number | string
  shelfDownTipType?: 0 | 1 | number | string
  shelfDownTipWord?: string
  /** 多条自动上下架规则 */
  productAutoConfigList?: ProductAutoConfig[]
  /** 录播模式下架提示（运行时注入，非接口字段） */
  _shelfDownTip?: ShelfDownTip
  appletProductSpecDTOList?: Array<Record<string, unknown>>
  appletPointSpecDTOS?: Array<Record<string, unknown>>
  [key: string]: unknown
}

export function resolveLiveGoodsIntegralType(goods?: Partial<LiveGoodsItem> | Record<string, any> | null): 1 | 2 {
  if (!goods || typeof goods !== 'object') {
    return 1
  }

  const rawProductType = Number(goods.productType)
  if (rawProductType === 2) {
    return 2
  }

  if (
    Number(goods.isPoint) === 1
    || Number(goods.pointProductId) > 0
    || Number(goods.pointSpecId) > 0
    || (Array.isArray(goods.appletPointSpecDTOS) && goods.appletPointSpecDTOS.length > 0)
  ) {
    return 2
  }

  return 1
}

export function isLiveIntegralGoods(goods?: Partial<LiveGoodsItem> | Record<string, any> | null) {
  return resolveLiveGoodsIntegralType(goods) === 2
}

export interface QueryLiveGoodsListParams {
  courseTplId: string
  current?: number
  size?: number
}

export interface QueryLiveGoodsListResponse {
  records: LiveGoodsItem[]
  total: number
}

export function queryLiveGoodsList(params: QueryLiveGoodsListParams) {
  return JRequest.post<QueryLiveGoodsListResponse>({
    url: sPlatformUrl(ProductApi.list),
    params: {
      data: {
        courseId: params.courseTplId,
      },
      pageVO: {
        current: params.current || 1,
        size: params.size || 50,
      },
    },
  })
}

export function queryLiveRecommendGoods(courseTplId: string) {
  return JRequest.post<LiveGoodsItem | null>({
    url: sPlatformUrl(ProductApi.recommend),
    params: {
      data: {
        courseId: courseTplId,
      },
    },
  })
}
