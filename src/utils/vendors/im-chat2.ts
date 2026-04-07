import { createVendorLoader } from './index';

// 定义模块的静态类型
// 仅导入类型，避免增加包体积
type TencentCloudChatStatic = typeof import('@tencentcloud/lite-chat')['default'];

/**
 * 判断是否在 S 分包环境
 * 用于决定是否尝试同步加载
 */
const isInSSubPackage = () => {
  // #ifdef MP-WEIXIN
  try {
    // @ts-ignore
    const pages = getCurrentPages();
    const currentPage = pages[pages.length - 1];
    return currentPage?.route?.includes('subPackages/JTLive/');
  } catch (e) {
    return false;
  }
  // #endif
  return false;
};

/**
 * 异步加载分包中的 IM SDK
 * 使用统一的 vendorLoader 工厂创建
 */
export const loadIMSDK = createVendorLoader<TencentCloudChatStatic>({
  name: 'TencentCloudChat',
  // 微信小程序中的分包路径 (绝对路径)
  // 注意：此处必须使用绝对路径以确保在不同页面调用时路径解析正确
  mpPath: '/subPackages/JTLive/static/lite-chat.js',
  
  // 自定义小程序加载函数
  // 解决构建工具无法正确处理 require(variable) 的问题
  mpLoader: (resolve, reject) => {
    // #ifdef MP-WEIXIN
    try {
      // 在主包中通过相对路径访问分包资源，需要准确回溯到根目录
      // 经过验证，编译后的 vendor.js 位于 common/ 目录深层，需要回溯两级
      // 路径: ../../subPackages/JTLive/static/lite-chat.js
      // @ts-ignore
      require('../../subPackages/JTLive/static/lite-chat.js', (module) => {
        resolve(module);
      }, (err) => {
        // 降级尝试：如果目录结构发生变化，尝试一层回溯
        // @ts-ignore
        require('../subPackages/JTLive/static/lite-chat.js', (module) => {
           resolve(module);
        }, (err2) => {
           console.error('[VendorLoader] Async require failed:', err, err2);
           reject(err);
        });
      });
    } catch (e) {
      reject(e);
    }
    // #endif
  },

  // S 分包场景下的同步加载逻辑
  syncLoader: () => {
    // #ifdef MP-WEIXIN
    if (isInSSubPackage()) {
      try {
        // 优先使用验证成功的路径
        // @ts-ignore
        return require('../../subPackages/JTLive/static/lite-chat.js');
      } catch (e) {
        try {
            // 备用路径
            // @ts-ignore
            return require('../subPackages/JTLive/static/lite-chat.js');
        } catch (e2) {
             console.warn('[loadIMSDK] Sync require failed in S package context:', e, e2);
             return null;
        }
      }
    }
    // #endif
    return null;
  },

  // 非小程序环境的回退加载 (H5/App)
  // #ifndef MP-WEIXIN
  fallback: () => import("@tencentcloud/lite-chat"),
  // #endif
  // #ifdef MP-WEIXIN
  fallback: () => Promise.resolve({} as any),
  // #endif
});
