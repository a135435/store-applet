/**
 * 平台适配器 - 统一处理跨平台差异
 *
 * @description
 * 封装 uni-app 和微信小程序的 API 差异，提供统一的接口
 * 支持平台：微信小程序、Android APP、iOS APP
 *
 * @module core/adapters/platform-adapter
 * @author LiveCore Team
 * @created 2026-03-03
 */

export interface PlatformConfig {
  /** 是否为微信小程序 */
  isWechat: boolean
  /** 是否为 APP（包含 Android 和 iOS） */
  isAPP: boolean
  /** 是否为 iOS */
  isIOS: boolean
  /** 是否为 Android */
  isAndroid: boolean
  /** 是否为鸿蒙系统（HarmonyOS / OpenHarmony） */
  isHarmony: boolean
  /** 是否为真设备（iOS/Android/鸿蒙，排除开发工具与 H5） */
  isRealDevice: boolean
  /** 平台名称：ios、android、harmony、mp-weixin 等 */
  platform: string
}

/**
 * 平台适配器类
 *
 * @example
 * ```typescript
 * import { PlatformAdapter } from '@jiuwei/livecore-core'
 *
 * // 获取平台信息
 * const platform = PlatformAdapter.getPlatform()
 * if (platform.isIOS) {
 *   // iOS 特定逻辑
 * }
 *
 * // 使用统一 API
 * await PlatformAdapter.showLoading()
 * PlatformAdapter.previewImage(['url1', 'url2'])
 * ```
 */
export class PlatformAdapter {
  private static cachedPlatform: PlatformConfig | null = null

  private static isIgnorableHideLoadingError(error: unknown): boolean {
    const message = typeof error === 'string'
      ? error
      : (error as { errMsg?: string; message?: string } | null)?.errMsg
        || (error as { message?: string } | null)?.message
        || ''

    return message.includes('hideLoading:fail toast can\'t be found')
      || message.includes('toast can\'t be found')
  }

  /**
   * 获取平台信息
   *
   * @returns 平台配置对象
   */
  static getPlatform(): PlatformConfig {
    if (this.cachedPlatform) {
      return this.cachedPlatform
    }

    const systemInfo = uni.getSystemInfoSync()
    const platform = (systemInfo?.platform || 'unknown') as string
    const uniPlatform = (systemInfo?.uniPlatform || 'unknown') as string

    // 鸿蒙系统 platform 可能返回 'harmony' 或 'ohos'（OpenHarmony）
    const isIOS = platform === 'ios'
    const isAndroid = platform === 'android'
    const isHarmony = platform === 'harmony' || platform === 'ohos'

    this.cachedPlatform = {
      isWechat: uniPlatform === 'mp-weixin',
      isAPP: uniPlatform === 'app',
      isIOS,
      isAndroid,
      isHarmony,
      // 真设备 = iOS / Android / 鸿蒙，排除开发工具与 H5
      isRealDevice: isIOS || isAndroid || isHarmony,
      platform,
    }

    return this.cachedPlatform
  }

  /**
   * 重置平台缓存（用于测试）
   *
   * @internal
   */
  static resetCache() {
    this.cachedPlatform = null
  }

  /**
   * 获取系统信息
   *
   * @returns 系统信息对象
   */
  static getSystemInfo() {
    return uni.getSystemInfoSync()
  }

  /**
   * 获取网络类型
   *
   * @returns Promise 返回网络类型信息
   */
  static getNetworkType(): Promise<UniApp.GetNetworkTypeSuccess> {
    return new Promise((resolve, reject) => {
      uni.getNetworkType({
        success: resolve,
        fail: reject,
      })
    })
  }

  /**
   * 监听网络状态变化
   *
   * @param callback 网络状态变化回调
   */
  static onNetworkStatusChange(callback: (res: UniApp.OnNetworkStatusChangeSuccess) => void) {
    uni.onNetworkStatusChange(callback)
  }

  /**
   * 取消监听网络状态变化
   *
   * @param callback 可选，指定要取消的回调函数
   */
  static offNetworkStatusChange(callback?: (res: UniApp.OnNetworkStatusChangeSuccess) => void) {
    if (callback) {
      uni.offNetworkStatusChange(callback)
    }
  }

  /**
   * 获取图片信息
   *
   * @param src 图片路径（本地路径、网络路径、base64）
   * @returns Promise 返回图片信息
   */
  static getImageInfo(src: string): Promise<UniApp.GetImageInfoSuccessData> {
    return new Promise((resolve, reject) => {
      uni.getImageInfo({
        src,
        success: resolve,
        fail: reject,
      })
    })
  }

  /**
   * 预览图片
   *
   * @param urls 图片链接列表
   * @param current 当前显示图片的链接/索引，默认为第一张
   */
  static previewImage(urls: string[], current?: string | number) {
    uni.previewImage({
      urls,
      current: current || 0,
    })
  }

  /**
   * 保存图片到相册
   *
   * @param filePath 图片文件路径
   * @returns Promise 返回保存结果
   */
  static saveImageToPhotosAlbum(filePath: string): Promise<any> {
    return new Promise((resolve, reject) => {
      uni.saveImageToPhotosAlbum({
        filePath,
        success: resolve,
        fail: reject,
      })
    })
  }

  /**
   * 显示加载提示
   *
   * @param title 提示文字
   * @param mask 是否显示透明蒙层，防止触摸穿透
   */
  static showLoading(title = '加载中...', mask = true) {
    uni.showLoading({ title, mask })
  }

  /**
   * 隐藏加载提示
   */
  static hideLoading() {
    try {
      const result = (uni.hideLoading as unknown as () => unknown)()
      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        void Promise.resolve(result).catch((error) => {
          if (!this.isIgnorableHideLoadingError(error)) {
            console.warn('[PlatformAdapter] hideLoading 失败:', error)
          }
        })
      }
    } catch (error) {
      if (!this.isIgnorableHideLoadingError(error)) {
        console.warn('[PlatformAdapter] hideLoading 失败:', error)
      }
    }
  }

  /**
   * 显示提示消息
   *
   * @param title 提示文字
   * @param icon 图标类型
   * @param duration 持续时间（毫秒）
   */
  static showToast(
    title: string,
    icon: 'success' | 'error' | 'fail' | 'none' = 'none',
    duration = 2000,
  ) {
    uni.showToast({ title, icon, duration })
  }

  /**
   * 显示模态对话框
   *
   * @param options 对话框配置
   * @returns Promise 返回用户选择结果
   */
  static showModal(options: {
    title?: string
    content: string
    showCancel?: boolean
    confirmText?: string
    cancelText?: string
  }): Promise<UniApp.ShowModalRes> {
    return new Promise((resolve) => {
      uni.showModal({
        ...options,
        success: res => resolve(res),
        fail: () => resolve({ confirm: false, cancel: true }),
      })
    })
  }

  /**
   * 设置导航栏标题
   *
   * @param title 标题文字
   */
  static setNavigationBarTitle(title: string) {
    uni.setNavigationBarTitle({ title })
  }

  /**
   * 页面跳转（保留当前页面）
   *
   * @param url 目标页面路径
   */
  static navigateTo(url: string) {
    uni.navigateTo({ url })
  }

  /**
   * 页面返回
   *
   * @param delta 返回的页面数，默认为 1
   */
  static navigateBack(delta = 1) {
    uni.navigateBack({ delta })
  }

  /**
   * 重定向页面（关闭当前页面）
   *
   * @param url 目标页面路径
   */
  static redirectTo(url: string) {
    uni.redirectTo({ url })
  }

  /**
   * 切换 Tab 页面
   *
   * @param url 目标 Tab 页面路径
   */
  static switchTab(url: string) {
    uni.switchTab({ url })
  }

  /**
   * 本地存储 - 同步设置
   *
   * @param key 键名
   * @param data 键值（支持对象、数组等任意可序列化数据）
   */
  static setStorage(key: string, data: any) {
    uni.setStorageSync(key, data)
  }

  /**
   * 本地存储 - 同步获取
   *
   * @param key 键名
   * @returns 键值，不存在时返回空字符串
   */
  static getStorage(key: string) {
    return uni.getStorageSync(key)
  }

  /**
   * 本地存储 - 同步删除
   *
   * @param key 键名
   */
  static removeStorage(key: string) {
    uni.removeStorageSync(key)
  }

  /**
   * 本地存储 - 同步清空
   */
  static clearStorage() {
    uni.clearStorageSync()
  }

  /**
   * 上传文件
   *
   * @param url 开发者服务器 URL
   * @param filePath 要上传文件资源的路径
   * @param name 文件对应的 key
   * @param formData HTTP 请求中其他额外的 form data
   * @returns Promise 返回上传结果
   */
  static uploadFile(
    url: string,
    filePath: string,
    name: string,
    formData?: Record<string, any>,
  ): Promise<UniApp.UploadFileSuccessCallbackResult> {
    return new Promise((resolve, reject) => {
      uni.uploadFile({
        url,
        filePath,
        name,
        formData,
        success: resolve,
        fail: reject,
      })
    })
  }

  /**
   * 下载文件
   *
   * @param url 下载资源的 URL
   * @returns Promise 返回下载结果
   */
  static downloadFile(url: string): Promise<UniApp.DownloadSuccessData> {
    return new Promise((resolve, reject) => {
      uni.downloadFile({
        url,
        success: res => resolve(res as any),
        fail: reject,
      })
    })
  }

  /**
   * 设置系统剪贴板内容
   *
   * @param data 剪贴板内容
   * @returns Promise 返回设置结果
   */
  static setClipboardData(data: string): Promise<void> {
    return new Promise((resolve, reject) => {
      uni.setClipboardData({
        data,
        success: () => resolve(),
        fail: reject,
      })
    })
  }

  /**
   * 获取系统剪贴板内容
   *
   * @returns Promise 返回剪贴板内容
   */
  static getClipboardData(): Promise<string> {
    return new Promise((resolve, reject) => {
      uni.getClipboardData({
        success: res => resolve(res.data),
        fail: reject,
      })
    })
  }

  /**
   * 扫码
   *
   * @returns Promise 返回扫码结果
   */
  static scanCode(): Promise<UniApp.ScanCodeSuccessRes> {
    return new Promise((resolve, reject) => {
      uni.scanCode({
        success: resolve,
        fail: reject,
      })
    })
  }

  /**
   * 短震动
   */
  static vibrateShort() {
    uni.vibrateShort()
  }

  /**
   * 长震动
   */
  static vibrateLong() {
    uni.vibrateLong()
  }

  /**
   * 选择图片
   *
   * @param options 选择选项
   * @returns Promise 返回选择结果
   */
  static chooseImage(options?: {
    count?: number
    sizeType?: Array<'original' | 'compressed'>
    sourceType?: Array<'album' | 'camera'>
    extension?: string[]
  }): Promise<UniApp.ChooseImageSuccessCallbackResult> {
    return new Promise((resolve, reject) => {
      uni.chooseImage({
        ...options,
        success: resolve,
        fail: reject,
      })
    })
  }

  /**
   * 选择视频
   *
   * @param options 选择选项
   * @returns Promise 返回选择结果
   */
  static chooseVideo(options?: {
    sourceType?: Array<'album' | 'camera'>
    compressed?: boolean
    maxDuration?: number
    camera?: 'back' | 'front'
  }): Promise<UniApp.ChooseVideoSuccess> {
    return new Promise((resolve, reject) => {
      uni.chooseVideo({
        ...options,
        success: resolve,
        fail: reject,
      })
    })
  }

  /**
   * 收起键盘
   */
  static hideKeyboard() {
    uni.hideKeyboard()
  }

  /**
   * 获取播放器配置（平台适配）
   *
   * @description
   * 不同平台对播放器自动播放、静音等配置有不同的限制
   * - iOS: 自动播放需要用户交互，建议默认静音
   * - Android: 部分设备需要特殊处理
   * - 微信小程序: 无特殊限制
   *
   * @param baseConfig 基础播放器配置
   * @returns 适配后的播放器配置
   */
  static getPlayerConfig<T extends Record<string, any>>(baseConfig: T): T {
    const platform = this.getPlatform()
    const config = { ...baseConfig } as T

    // iOS 自动播放需要用户交互
    if (platform.isIOS) {
      if ('autoplay' in config && config.autoplay === true) {
        // iOS 不支持非静音自动播放，需要设置为 false 或配合 muted 使用
        (config as any).autoplay = false
      }
      if ('muted' in config && config.muted === undefined) {
        (config as any).muted = true
      }
    }

    // 保持其他配置不变
    return config
  }

  /**
   * 获取安全区域 insets
   *
   * @description
   * 返回屏幕安全区域的边距，用于适配刘海屏、底部指示条等
   *
   * @returns 安全区域边距（单位：px）
   */
  static getSafeArea(): { top: number, bottom: number, left: number, right: number } {
    const systemInfo = this.getSystemInfo()
    return {
      top: systemInfo.safeAreaInsets?.top || 0,
      bottom: systemInfo.safeAreaInsets?.bottom || 0,
      left: systemInfo.safeAreaInsets?.left || 0,
      right: systemInfo.safeAreaInsets?.right || 0,
    }
  }

  /**
   * 判断是否支持 WebP
   *
   * @returns true 表示支持 WebP 格式
   */
  static supportWebP(): boolean {
    const platform = this.getPlatform()
    // Android 4.0+ 支持，iOS 不支持
    return platform.isAndroid || platform.isWechat
  }

  /**
   * 获取图片加载模式
   *
   * @description
   * APP 端可能不支持 lazy-load，返回建议的加载模式
   *
   * @returns 图片加载模式建议
   */
  static getImageLoadMode(): 'lazy' | 'eager' {
    const platform = this.getPlatform()
    // APP 端可能不支持 lazy-load
    return platform.isAPP ? 'eager' : 'lazy'
  }

  /**
   * 获取默认超时时间（毫秒）
   *
   * @description
   * 不同平台对超时时间有不同的最小值限制
   * - iOS: 最小 60 秒
   * - Android: 最小 30 秒
   * - 微信小程序: 无限制
   *
   * @param requestedTimeout 请求的超时时间
   * @returns 实际可用的超时时间
   */
  static getTimeout(requestedTimeout?: number): number {
    const platform = this.getPlatform()
    const timeout = requestedTimeout || 30000 // 默认 30 秒

    if (platform.isIOS) {
      return Math.max(timeout, 60000) // iOS 最小 60 秒
    }
    else if (platform.isAndroid) {
      return Math.max(timeout, 30000) // Android 最小 30 秒
    }

    return timeout
  }

  /**
   * 获取状态栏高度
   *
   * @returns 状态栏高度（单位：px）
   */
  static getStatusBarHeight(): number {
    const systemInfo = this.getSystemInfo()
    return systemInfo.statusBarHeight || 0
  }

  /**
   * 获取屏幕宽度
   *
   * @returns 屏幕宽度（单位：px）
   */
  static getScreenWidth(): number {
    const systemInfo = this.getSystemInfo()
    return systemInfo.screenWidth || 0
  }

  /**
   * 获取屏幕高度
   *
   * @returns 屏幕高度（单位：px）
   */
  static getScreenHeight(): number {
    const systemInfo = this.getSystemInfo()
    return systemInfo.screenHeight || 0
  }

  /**
   * 获取设备像素比
   *
   * @returns 设备像素比
   */
  static getPixelRatio(): number {
    const systemInfo = this.getSystemInfo()
    return systemInfo.pixelRatio || 1
  }
}

/**
 * 平台运行时常量（便捷访问）
 *
 * @description
 * 与 @/constants/platform 中的 PLATFORM 不同，这是运行时动态获取的
 * 适合需要在运行时判断平台的场景
 *
 * @example
 * ```typescript
 * import { PLATFORM_RUNTIME } from '@jiuwei/livecore-core'
 *
 * if (PLATFORM_RUNTIME.isIOS) {
 *   // iOS 特定逻辑
 * }
 * ```
 */
export const PLATFORM_RUNTIME = {
  get isWechat() {
    return PlatformAdapter.getPlatform().isWechat
  },
  get isAPP() {
    return PlatformAdapter.getPlatform().isAPP
  },
  get isIOS() {
    return PlatformAdapter.getPlatform().isIOS
  },
  get isAndroid() {
    return PlatformAdapter.getPlatform().isAndroid
  },
  get platform() {
    return PlatformAdapter.getPlatform().platform
  },
}

/**
 * 导出默认实例
 */
export default PlatformAdapter
