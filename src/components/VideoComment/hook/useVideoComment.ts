import dayjs from "dayjs";

/**
 * 格式化时间展示
 * @param {string} timeStr 时间字符串，格式为"YYYY-MM-DD HH:mm:ss"
 * @returns {string} 格式化后的时间展示
 */
function commentTimeTransition(timeStr) {
  const now = dayjs(); // 当前时间
  const targetTime = dayjs(timeStr, 'YYYY-MM-DD HH:mm:ss'); // 传入的时间
  const diffInMinutes = now.diff(targetTime, 'minute'); // 时间差（分钟）

  if (diffInMinutes < 5) {
    return '刚刚';
  } else if (diffInMinutes < 60) {
    return `${diffInMinutes}分钟前`;
  } else {
    const diffInHours = now.diff(targetTime, 'hour');
    if (diffInHours < 24) {
      return `${diffInHours}小时前`;
    } else {
      return targetTime.format('YYYY/MM/DD');
    }
  }
}

export function useVideoComment(){
    return {
      commentTimeTransition
    }
}