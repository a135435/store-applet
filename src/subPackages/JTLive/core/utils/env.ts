/**
 * 环境检测工具
 *
 * @description
 * 检测当前运行环境（小程序、H5、APP）
 *
 * @version 1.0.0
 * @date 2026-04-02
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
