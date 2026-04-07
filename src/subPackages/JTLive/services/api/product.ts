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
  productPosition?: 0 | 1 | number | string
  productShelfTime?: number | string
  productShelfDownTime?: number | string
  shelfDownType?: 0 | 1 | number | string
  isAutoShelf?: 0 | 1 | number | string
  shelfTipWord?: string
  appletProductSpecDTOList?: Array<Record<string, unknown>>
  appletPointSpecDTOS?: Array<Record<string, unknown>>
  [key: string]: unknown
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
