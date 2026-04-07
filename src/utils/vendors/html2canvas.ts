import { createVendorLoader } from "./index";

// 定义模块的静态类型
// 仅导入类型，避免增加包体积
type Html2CanvasStatic = typeof import("html2canvas")["default"];

/**
 * 异步加载分包中的 Html2Canvas
 * 使用统一的 vendorLoader 工厂创建
 */
export const loadHtml2Canvas = createVendorLoader<Html2CanvasStatic>({
  name: 'Html2Canvas',
  // 微信小程序中的分包路径 (绝对路径)
  // 注意：此处必须使用绝对路径以确保在不同页面调用时路径解析正确
  mpPath: '/subPackages/S/static/html2canvas.js',
  fallback: () => {
    // #ifdef MP-WEIXIN
    return Promise.resolve({} as any)
    // #endif
    // #ifndef MP-WEIXIN
    return import("html2canvas")
    // #endif
  },
});
