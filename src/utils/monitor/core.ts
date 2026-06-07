/**
 * Aegis 监控核心类
 * @description 单例模式管理 Aegis SDK，支持小程序/H5 环境适配
 */

import type { AegisConfig, ApiErrorInfo, ReportEventExt } from './types'
import * as packageJson from '../../../package.json'

// #ifdef MP-WEIXIN
import AegisSDK from 'aegis-mp-sdk'
// #endif

class AegisMonitor {
  private static instance: AegisMonitor
  private aegis: any | null = null
  private isInitialized = false
  private userId: string | null = null

  private constructor() {}

  static getInstance(): AegisMonitor {
    if (!AegisMonitor.instance) {
      AegisMonitor.instance = new AegisMonitor()
    }
    return AegisMonitor.instance
  }

  private getAegisId(): string | null {
    const id = import.meta.env.VITE_AEGIS_ID
    return id && id !== 'YOUR_AEGIS_ID_HERE' ? id : null
  }

  private getVersion(): string {
    return packageJson.version || '1.0.0'
  }

  private getEnv() {
    let e: any = 'prod'
    // #ifdef MP-WEIXIN
    e = import.meta.env.DEV
      ? (AegisSDK as any).environment?.development
      : (AegisSDK as any).environment?.[(import.meta.env.VITE_APP_ENV as string)] || 'prod'
    // #endif
    return e
  }

  private logDev(message: string, data?: any): void {
    if (import.meta.env.DEV) {
      console.log(`[Aegis] ${message}`, data)
    }
  }

  private retCodeHandler(res: any): { isErr: boolean, code: string | number } {
    try {
      let data = res
      if (typeof res === 'string') {
        if (res.trim().startsWith('<')) {
          return { isErr: true, code: 'HTML_RESPONSE' }
        }
        try {
          data = JSON.parse(res)
        }
        catch {
          return { isErr: true, code: 'JSON_PARSE_ERROR' }
        }
      }

      if (data) {
        const isErr = !(
          data.code === '200'
          || data.code === 200
          || data.result === 'ok'
        )
        return { isErr, code: data?.code }
      }
    }
    catch (e) {
      console.error('[Aegis] retCodeHandler 异常', e)
    }
    return { isErr: true, code: 'UNKNOWN_ERROR' }
  }

  private beforeRequest(data: { logs: any; logType: string }) {
    if (['pv', 'customPV', 'performance'].includes(data.logType)) {
      return false
    }
    return data
  }

  init(config?: AegisConfig): void {
    if (this.isInitialized) {
      console.warn('[Aegis] 已初始化，请勿重复调用')
      return
    }

    const aegisId = this.getAegisId()
    if (!aegisId) {
      this.logDev('未配置 VITE_AEGIS_ID，跳过初始化')
      return
    }

    try {
      const sdkConfig: any = {
        id: aegisId,
        version: this.getVersion(),
        env: this.getEnv(),
        reportApiSpeed: false,
        reportAssetSpeed: false,
        spa: false,
        beforeRequest: config?.beforeRequest || this.beforeRequest.bind(this),
        api: { ...config?.api, retCodeHandler: this.retCodeHandler.bind(this) },
        hostUrl: 'https://rumt-zh.com',
        uin: this.userId || undefined,
        pagePerformance: false,
        delay: 5000,
        setDataReportConfig: {
          disabled: true,
          withDataPaths: false,
        },
      }

      // #ifdef MP-WEIXIN
      this.aegis = new AegisSDK(sdkConfig)
      this.isInitialized = true
      // #endif

      this.logDev('初始化成功', { id: sdkConfig.id, version: sdkConfig.version })
    }
    catch (error) {
      console.error('[Aegis] 初始化失败', error)
      this.isInitialized = false
    }
  }

  setUserId(userId: string): void {
    if (!userId) return

    if (this.userId === userId) {
      this.logDev('用户 ID 未变化，跳过设置')
      return
    }

    this.userId = userId
    this.setConfig({ uin: userId })
  }

  setConfig(config: object): void {
    if (!this.isReady()) return
    try {
      this.aegis?.setConfig(config)
    }
    catch (e) {
      console.error('[Aegis] setConfig 失败', e)
    }
  }

  reportError(error: Error | string, msg?: string): void {
    if (!this.isReady()) return
    try {
      if (error instanceof Error) {
        this.aegis?.error(error)
        if (msg) this.aegis?.info(`[Error Context] ${msg}`)
      }
      else {
        this.aegis?.error({ msg: `${error} ${msg || ''}` })
      }
      this.logDev('错误已上报')
    }
    catch (e) {
      console.error('[Aegis] 上报错误失败', e)
    }
  }

  reportApiError(params: ApiErrorInfo): void {
    if (!this.isReady()) return
    // #ifdef MP-WEIXIN
    try {
      this.aegis?.report({
        msg: `[API Error] ${params.message || 'unknown'}`,
        level: (AegisSDK as any).logType?.AJAX_ERROR || '4',
        ext1: params.url || '',
        ext2: params.method || '',
        ext3: String(params.code || ''),
        trace: JSON.stringify({
          params: params.params,
          response: params.response,
          token: params.token,
        }),
      })
      this.logDev('API 错误已上报', params)
    }
    catch (e) {
      console.error('[Aegis] 上报 API 错误失败', e)
    }
    // #endif
  }

  reportEvent(name: string, ext?: ReportEventExt): void {
    if (!this.isReady()) return
    try {
      this.aegis?.reportEvent({ name, ...ext })
      this.logDev('事件已上报', { name, ext })
    }
    catch (e) {
      console.error('[Aegis] 上报事件失败', e)
    }
  }

  isReady(): boolean {
    return this.isInitialized && this.aegis !== null
  }
}

export default AegisMonitor
