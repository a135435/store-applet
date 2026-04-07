/**
 * 厂商依赖加载器工厂 (Vendor Loader Factory)
 *
 * 用于生成符合小程序分包异步加载规范的通用加载函数。
 * 屏蔽了微信小程序 require(path, cb) 与标准 import() 的差异。
 */

// 声明微信小程序特有的 require 语法
declare const require: any;

export interface CreateVendorLoaderOptions {
  /**
   * 模块名称 (用于日志和错误提示)
   */
  name: string;

  /**
   * 小程序分包内的静态资源路径 (绝对路径)
   * 例如: '/subPackages/Lib/static/lite-chat.js'
   */
  mpPath: string;

  /**
   * 自定义小程序加载函数 (可选)
   * 用于解决 require 路径上下文问题，允许调用方在自身文件上下文中执行 require
   */
  mpLoader?: (resolve: (module: any) => void, reject: (err: any) => void) => void;

  /**
   * 自定义同步加载函数 (可选)
   * 用于在特定场景下（如代码运行在分包内且资源已存在）尝试同步获取模块
   * 如果返回非空值，则直接使用该值作为模块实例
   */
  syncLoader?: () => any;

  /**
   * 非小程序环境下的回退加载函数
   * 通常使用 import() 动态导入
   */
  fallback?: () => Promise<any>;
}

/**
 * 创建一个单例模式的异步加载器
 * @template T 模块类型
 * @param options 配置项 
 * @returns 加载函数，返回 Promise<T>
 */
export function createVendorLoader<T>(options: CreateVendorLoaderOptions): (path?: string) => Promise<T> {
  // 闭包缓存单例，确保只加载一次
  let cache: T | null = null;

  return (path?: string): Promise<T> => {
    return new Promise((resolve, reject) => {
      // 1. 优先返回缓存
      if (cache) {
        resolve(cache);
        return;
      }

      // 2. 尝试同步加载 (如果提供了 syncLoader)
      if (options.syncLoader) {
        try {
          const syncModule = options.syncLoader();
          if (syncModule) {
            const instance = syncModule.default || syncModule;
            cache = instance;
            resolve(instance);
            return;
          }
        } catch (err) {
          console.warn(`[VendorLoader] Sync load failed for ${options.name}, falling back to async`, err);
          // 同步加载失败，继续执行异步加载逻辑
        }
      }

      // #ifdef MP-WEIXIN
      try {
        // 如果提供了自定义加载器，优先使用 (解决路径上下文问题)
        if (options.mpLoader) {
          options.mpLoader((module: any) => {
            const instance = module.default || module;
            cache = instance;
            resolve(instance);
          }, (err: any) => {
             const error = new Error(
              `[VendorLoader] Failed to load ${options.name} using custom loader: ${err?.errMsg || err?.message || 'unknown error'}`
            );
            console.error(error);
            reject(error);
          });
          return;
        }

        // 微信小程序环境：使用 require 异步加载分包资源
        //
        // 关于同步 vs 异步加载的说明：
        // 虽然在同一分包内可以使用同步 require，但由于本加载器工厂位于主包 (src/utils)，
        // 主包代码无法同步 require 分包资源。因此，统一使用异步回调模式是唯一可行的通用方案。
        const targetPath = path || options.mpPath;

        require(targetPath, (module: any) => {
          // 兼容 CommonJS 和 ES Module 导出
          const instance = module.default || module;
          cache = instance;
          resolve(instance);
        }, (err: any) => {
          const error = new Error(
            `[VendorLoader] Failed to load ${options.name} from ${targetPath}: ${err?.errMsg || 'unknown error'}`
          );
          console.error(error);
          reject(error);
        });
      } catch (e) {
        reject(e);
      }
      // #endif

      // #ifndef MP-WEIXIN
      // 其他环境 (H5/App)：使用标准的动态 import
      if (options.fallback) {
        options
          .fallback()
          .then((module: any) => {
            const instance = module.default || module;
            cache = instance;
            resolve(instance);
          })
          .catch((err: any) => {
            console.error(`[VendorLoader] Failed to load ${options.name} in non-mp env`, err);
            reject(err);
          });
      } else {
        reject(new Error(`[VendorLoader] No fallback provided for ${options.name}`));
      }
      // #endif
    });
  };
}
