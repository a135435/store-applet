/**
 * 本地时间校准 Hook
 *
 * @description
 * 用服务端返回的时间戳修正本地时间，避免用户设备时间不准导致：
 * - 课程结束判断偏差
 * - 链接有效期判断偏差
 * - 观看进度上报时间窗不准确
 */

/**
 * 服务端时间与本地时间的差值（毫秒）。
 * 正数表示服务端时间更快，负数表示本地时间更快。
 */
let diff = 0

export function useLocalTimeCalibration() {
  /**
   * 记录服务端与本地的时间偏差。
   * 服务端已返回毫秒时间戳时可直接传入。
   */
  function calcDiff(serverTimestamp: number) {
    const localTimestamp = Date.now()
    diff = Math.abs(serverTimestamp - localTimestamp) < 2000 ? 0 : serverTimestamp - localTimestamp
  }

  /**
   * 获取校准后的当前时间。
   */
  function getDateAfterCalibration() {
    return new Date(Date.now() + diff)
  }

  /**
   * 输出校准后的时间字符串，格式与后端进度上报接口保持一致。
   */
  function getDateAfterCalibrationFormat(date?: Date) {
    const target = date || getDateAfterCalibration()
    const offset = target.getTimezoneOffset() * 60000
    return new Date(target.getTime() - offset).toISOString().replace(/\.\d{3}Z$/, '')
  }

  return {
    calcDiff,
    getDateAfterCalibration,
    getDateAfterCalibrationFormat,
  }
}
