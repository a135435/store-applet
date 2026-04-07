/**
 * 图片工具函数
 * 用于统一管理静态图片资源的 URL 生成
 */

/** 静态图片路径前缀 */
const STATIC_IMAGE_PREFIX = '/static/images'

/**
 * 获取静态图片 URL
 * @param path 相对于 /static/images/ 的路径（不需要前导斜杠）
 * @returns 完整的图片 URL
 *
 * @example
 * // 开发环境（未配置 CDN）
 * getStaticImageUrl('home/banner.png')
 * // 返回: /static/images/home/banner.png
 *
 * @example
 * // 生产环境（配置了 CDN）
 * getStaticImageUrl('home/banner.png')
 * // 返回: https://paint.olynez.cn/static/images/home/banner.png
 */
export function getStaticImageUrl(path: string): string {
  // 参数校验
  if (!path) {
    console.warn('[imageUtils] 图片路径不能为空')
    return ''
  }

  // 移除前导斜杠（如果有）
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path

  // 获取 CDN 基础地址
  const baseUrl = import.meta.env.VITE_CDN_URL || ''

  // 拼接完整 URL
  return `${baseUrl}${STATIC_IMAGE_PREFIX}/${normalizedPath}`
}

/**
 * 获取带版本号的静态图片 URL（用于缓存控制）
 * @param path 相对于 /static/images/ 的路径
 * @returns 带版本号参数的完整图片 URL
 *
 * @example
 * getStaticImageV2Url('home/banner.png')
 * // 返回: https://paint.olynez.cn/static/images/v2/home/banner.png?v=1.0.0
 */
export function getStaticImageV2Url(path: string): string {
  // 参数校验
  if (!path) {
    console.warn('[imageUtils] 图片路径不能为空')
    return ''
  }

  // 移除前导斜杠（如果有）
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path

  // 获取 CDN 基础地址和版本号
  const baseUrl = import.meta.env.VITE_CDN_URL || ''
  const version = import.meta.env.VITE_STATIC_VERSION || ''

  // 拼接完整 URL
  const url = `${baseUrl}${STATIC_IMAGE_PREFIX}/v2/${normalizedPath}`

  // 添加版本号参数（如果有）
  return version ? `${url}?v=${version}` : url
}

/**
 * 批量获取静态图片 URL
 * @param paths 图片路径数组
 * @returns 图片 URL 数组
 *
 * @example
 * const urls = getStaticImageUrls([
 *   'home/banner1.png',
 *   'home/banner2.png',
 *   'home/banner3.png'
 * ])
 */
export function getStaticImageUrls(paths: string[]): string[] {
  return paths.map(path => getStaticImageUrl(path))
}

/**
 * 检查是否为外部 URL（http/https）
 * @param url 图片 URL
 * @returns 是否为外部 URL
 */
export function isExternalUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://')
}

/**
 * 智能获取图片 URL（自动判断内部/外部路径）
 * @param path 图片路径（相对路径或完整 URL）
 * @returns 完整的图片 URL
 *
 * @example
 * // 内部路径
 * smartGetImageUrl('home/banner.png')
 * // 返回: https://paint.olynez.cn/static/images/home/banner.png
 *
 * @example
 * // 外部 URL
 * smartGetImageUrl('https://example.com/image.jpg')
 * // 返回: https://example.com/image.jpg
 */
export function smartGetImageUrl(path: string): string {
  // 如果是外部 URL，直接返回
  if (isExternalUrl(path)) {
    return path
  }

  // 否则使用静态图片处理
  return getStaticImageUrl(path)
}

/**
 * 获取占位图 URL
 * @param type 占位图类型
 * @returns 占位图 URL
 */
export function getPlaceholderUrl(type: 'loading' | 'error' | 'empty' = 'loading'): string {
  const placeholders = {
    loading: 'common/loading.png',
    error: 'common/error.png',
    empty: 'common/empty.png'
  }

  return getStaticImageUrl(placeholders[type])
}
