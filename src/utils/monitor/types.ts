/**
 * Aegis 监控类型定义
 * @description 仅保留实际使用的核心类型
 */

/**
 * 平台类型
 */
export type PlatformType = 'mp' | 'h5' | 'app'

/**
 * Aegis 配置接口
 */
export interface AegisConfig {
  /** 是否上报 API 性能数据 */
  reportApiSpeed?: boolean
  /** 是否上报静态资源性能数据 */
  reportAssetSpeed?: boolean
  /** 是否为 SPA 应用 */
  spa?: boolean
  /** 上报前过滤或改写 */
  beforeRequest?: (data: { logs: any; logType: string }) => false | { logs: any; logType: string }
  /** API 配置 */
  api?: {
    /** 返回码处理函数 */
    retCodeHandler?: (res: any) => { isErr: boolean; code: string | number }
  }
}

/**
 * API 错误信息接口
 */
export interface ApiErrorInfo {
  url?: string
  method?: string
  params?: any
  response?: any
  code?: string | number
  message?: string
  token?: string
}

/**
 * 自定义事件扩展参数
 */
export interface ReportEventExt {
  productId?: string
  productName?: string
  skuId?: string
  count?: string | number
  ext1?: string
  ext2?: string
  ext3?: string
  trace?: string
}
