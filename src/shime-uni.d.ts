export {}

declare module "vue" {
  type Hooks = App.AppInstance & Page.PageInstance;
  interface ComponentCustomOptions extends Hooks {}
}

// 扩展 uni-app pages.json 类型定义
declare global {
  namespace UniApp {
    // 扩展 subPackage 类型，支持 plugins 配置
    interface SubPackage {
      plugins?: Record<string, {
        version: string
        provider: string
      }>
    }
    // 扩展 PageStyle 类型，支持 mp-weixin 平台特定配置
    interface PageStyle {
      'mp-weixin'?: {
        usingComponents?: Record<string, string>
      }
    }
  }
}