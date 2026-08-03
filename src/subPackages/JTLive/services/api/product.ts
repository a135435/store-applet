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
  list = '/applet/mall/getProductListV2',
  /** 查询商品售罄状态 */
  soldOutStatus = '/applet/mall/getSoldOutStatus',
}

/** 录播模式下架提示（由 useLiveStore.applyGoodsVisibility 注入） */
export interface ShelfDownTip {
  isShowTip: boolean
  tipTime: number
  tipText: string
}

/** SKU 规格项（appletProductSpecDTOList 数组元素） */
export interface ProductSpecItem {
  id?: string
  name?: string
  price?: number | string
  version?: string
  availStocks?: number | string
  upper?: number | string
  isDeleted?: number
  createTime?: string
  updateTime?: string
}

/**
 * 推荐商品 IM 消息 payload 类型
 * 来自 PRODUCT_EXPLAIN / RECOMMEND_PRODUCT_CHANGE 事件的完整数据
 */
export interface RecommendGoodsPayload {
  // === 消息标识 ===
  /** 消息 ID */
  id?: string
  /** IM 评论 ID */
  imCommentId?: string
  /** 消息唯一标识 */
  messageID?: string
  
  // === 课程关联 ===
  /** 课程 ID */
  courseId?: string
  /** 课程模板 ID */
  courseTplId?: number | string
  
  // === 商品核心信息 ===
  /** 商品 ID */
  productId?: string
  /** 商品名称 */
  name?: string
  /** 商品展示名 */
  frontName?: string
  /** 主图 URL */
  firstImg?: string
  /** 图片标记 */
  img?: string
  /** 是否推荐 */
  isRecommend?: 0 | 1 | number
  
  // === 分类 ===
  /** 分类 ID */
  cateId?: string
  /** 分类名称 */
  cateName?: string
  
  // === 属性状态 ===
  /** 商品类型 */
  type?: number
  productType?: number
  /** 是否预售 */
  isPres?: 0 | 1 | number
  /** 是否虚拟商品 */
  isVirtual?: 0 | 1 | number
  
  // === SKU 规格 ===
  appletProductSpecDTOList?: ProductSpecItem[]
  
  // === 推荐卡片配置 ===
  /** 卡片位置 0=左侧 1=右侧 */
  productPosition?: 0 | 1 | number
  /** 卡片显示时长(秒)，<=0 表示常驻 */
  productShowTime?: number
  
  // === 上下架提示 ===
  shelfDownTipType?: 0 | 1 | number
  shelfDownTipWord?: string
  shelfTipType?: 0 | 1 | number
  shelfTipWord?: string
  
  // === IM 原始数据 ===
  /** JSON 字符串，包含完整商品信息 */
  comment?: string
  /** 消息内容 */
  contentType?: string
  imageUrl?: string
  
  // === 排序与时间 ===
  sort?: number
  status?: number
  createTime?: string
  updateTime?: string
  
  [key: string]: unknown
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
  /** 售罄状态：0=售罄，1=未售罄 */
  isSoldOut?: 0 | 1 | number | string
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
  return JRequest.get<QueryLiveGoodsListResponse>({
    url: sPlatformUrl(ProductApi.list),
    params: {
      courseId: params.courseTplId,
      current: params.current || 1,
      size: params.size || 50,
    },
    requestConfig: {
      isQueryParams: true,
    },
  })
}

export interface SoldOutStatusParams {
  /** 课程库ID（沿用列表接口惯例，传 courseTplId） */
  courseId: string | number
  /** 商城商品ID */
  productId: string | number
}

/** 商品售罄/上下架状态（getSoldOutStatus 返回体） */
export interface SoldOutStatusVO {
  /** 是否售罄：0=售罄，1=未售罄 */
  isSoldOut: number
  /** 上下架状态：0=下架，1=上架 */
  status: number
}

/**
 * 查询商品售罄/上下架状态
 * @returns data: SoldOutStatusVO
 *   - isSoldOut: 0=售罄，1=未售罄
 *   - status:    0=下架，1=上架
 */
export function getSoldOutStatus(params: SoldOutStatusParams) {
  return JRequest.get<SoldOutStatusVO>({
    url: sPlatformUrl(ProductApi.soldOutStatus),
    params: {
      courseId: params.courseId,
      productId: params.productId,
    },
    requestConfig: {
      isQueryParams: true,
    },
  })
}

/**
 * 统一判断商品是否售罄
 * - isSoldOut === 0 视为售罄；字段缺失或非 0 视为未售罄（兜底不阻塞购买）
 */
export function isGoodsSoldOut(goods?: Partial<LiveGoodsItem> | Record<string, any> | null): boolean {
  if (!goods) {
    return false
  }
  return Number((goods as Record<string, any>).isSoldOut) === 0
}

