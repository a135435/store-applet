/**
 * uni-app 类型扩展
 * 用于修复 TypeScript 类型定义不完整的问题
 */

declare namespace UniApp {
  /**
   * 分包插件配置
   * 用于在分包中引入小程序插件
   */
  interface SubPackagePlugin {
    /** 插件版本号 */
    version: string
    /** 插件提供者 AppID */
    provider: string
  }

  /**
   * 分包配置（扩展）
   * 添加 plugins 支持
   */
  interface SubPackage {
    /** 分包插件配置 */
    plugins?: Record<string, SubPackagePlugin>
  }

  /**
   * 页面样式配置（扩展）
   * 添加平台特定配置支持
   */
  interface PageStyle {
    /** 微信小程序特定配置 */
    'mp-weixin'?: {
      /** 自定义组件配置 */
      usingComponents?: Record<string, string>
      /** 其他微信小程序特定配置 */
      [key: string]: any
    }

    /** 其他平台特定配置 */
    'mp-alipay'?: Record<string, any>
    'mp-baidu'?: Record<string, any>
    'mp-toutiao'?: Record<string, any>
    'mp-qq'?: Record<string, any>
    'mp-kuaishou'?: Record<string, any>
    'mp-jd'?: Record<string, any>
    'mp-lark'?: Record<string, any>
    'quickapp-webview'?: Record<string, any>
    'app-plus'?: Record<string, any>
    'h5'?: Record<string, any>
  }

  /**
   * 页面配置（扩展）
   * 添加更多配置选项
   */
  interface PagesConfig {
    /** 分包配置（扩展） */
    subPackages?: SubPackage[]
  }
}

/**
 * 扩展 @dcloudio/types 中的类型定义
 */
declare module '@dcloudio/types' {
  export interface SubPackage {
    plugins?: Record<string, {
      version: string
      provider: string
    }>
  }

  export interface PageStyle {
    'mp-weixin'?: {
      usingComponents?: Record<string, string>
      [key: string]: any
    }
  }
}
