/**
 * @module core/utils/env
 * @description 环境检测工具 - 检测当前运行环境（小程序、H5、APP）
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * 基于 uni-app 条件编译的环境检测工具，用于判断当前运行平台。
 * 支持检测小程序、H5、APP、微信小程序等环境，并获取当前平台类型。
 *
 * @features
 * - 条件编译：使用 #ifdef/#ifndef 编译时判断，无运行时开销
 * - 环境检测：isMiniProgramEnv/isH5Env/isAppEnv/isWechatMiniProgram
 * - 平台获取：getPlatform 返回具体平台类型
 * - 跨平台兼容：支持所有 uni-app 编译目标
 *
 * @function isMiniProgramEnv
 * @returns boolean - 是否为小程序环境（任何小程序）
 * @note 使用 #ifdef MP 条件编译
 *
 * @function isH5Env
 * @returns boolean - 是否为 H5 环境
 * @note 使用 #ifdef H5 条件编译
 *
 * @function isAppEnv
 * @returns boolean - 是否为 APP 环境
 * @note 使用 #ifdef APP-PLUS 条件编译
 *
 * @function isWechatMiniProgram
 * @returns boolean - 是否为微信小程序
 * @note 使用 #ifdef MP-WEIXIN 条件编译
 *
 * @function getPlatform
 * @returns 'mp-weixin' | 'h5' | 'app' | 'unknown' - 当前平台类型
 *
 * @example
 * ```ts
 * import { isMiniProgramEnv, getPlatform } from './env'
 *
 * // 判断是否为小程序环境
 * if (isMiniProgramEnv()) {
 *   console.log('当前运行在小程序环境')
 * }
 *
 * // 获取具体平台
 * const platform = getPlatform()
 * if (platform === 'mp-weixin') {
 *   // 微信小程序特定逻辑
 * }
 * ```
 */

/**
 * 是否为小程序环境
 */
export function isMiniProgramEnv(): boolean {
  // #ifdef MP
  return true
  // #endif

  // #ifndef MP
  return false
  // #endif
}

/**
 * 是否为 H5 环境
 */
export function isH5Env(): boolean {
  // #ifdef H5
  return true
  // #endif

  // #ifndef H5
  return false
  // #endif
}

/**
 * 是否为 APP 环境
 */
export function isAppEnv(): boolean {
  // #ifdef APP-PLUS
  return true
  // #endif

  // #ifndef APP-PLUS
  return false
  // #endif
}

/**
 * 是否为微信小程序
 */
export function isWechatMiniProgram(): boolean {
  // #ifdef MP-WEIXIN
  return true
  // #endif

  // #ifndef MP-WEIXIN
  return false
  // #endif
}

/**
 * 获取当前平台类型
 */
export function getPlatform(): 'mp-weixin' | 'h5' | 'app' | 'unknown' {
  // #ifdef MP-WEIXIN
  return 'mp-weixin'
  // #endif

  // #ifdef H5
  return 'h5'
  // #endif

  // #ifdef APP-PLUS
  return 'app'
  // #endif

  return 'unknown'
}
