/**
 * @module core/utils/time
 * @description 时间格式化工具
 *
 * @description
 * 提供直播间内常用的时间文本格式化能力。
 */

/**
 * 将秒数格式化为“X分钟Y秒”。
 * - 小于 1 分钟时，仅显示“Y秒”
 * - 大于等于 1 分钟时，显示“X分钟Y秒”
 */
export function formatRemainingDuration(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainSeconds = safeSeconds % 60

  if (hours > 0) {
    if (remainSeconds > 0) {
      return `${hours}小时${minutes}分钟${remainSeconds}秒`
    }

    return `${hours}小时${minutes}分钟`
  }

  if (minutes <= 0) {
    return `${remainSeconds}秒`
  }

  if (remainSeconds <= 0) {
    return `${minutes}分钟`
  }

  return `${minutes}分钟${remainSeconds}秒`
}

function padTimeUnit(value: number) {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0')
}

/**
 * 将秒数格式化为倒计时弹窗使用的双段显示。
 * - 小于 1 小时：显示 MM:SS
 * - 大于等于 1 小时：显示 HH:MM，避免分钟位出现 3 位以上数字
 */
export function formatCountdownParts(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainSeconds = safeSeconds % 60

  if (hours > 0) {
    return {
      major: padTimeUnit(hours),
      minor: padTimeUnit(minutes),
      majorUnit: '时',
      minorUnit: '分',
    }
  }

  return {
    major: padTimeUnit(minutes),
    minor: padTimeUnit(remainSeconds),
    majorUnit: '分',
    minorUnit: '秒',
  }
}
