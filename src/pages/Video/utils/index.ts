/**
 * @description 根据输入的数字大小，决定是直接显示数字还是按 "w" 的单位显示，并且只保留小数点后1位
 */
export function formatNumber(num: number): string {
  if (num < 10000) {
    return num.toString(); // 小于 10000 时，直接返回数字
  } else {
    const result = (num / 10000).toFixed(1); // 将数字转换为 w 单位，保留小数点后一位
    return `${result}万`;
  }
}

/**
 * @description 节流函数
 * @param fn 要执行的函数
 * @param delay 延迟时间（毫秒）
 * @returns 节流后的函数
 */
export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (this: ThisParameterType<T>, ...args: Parameters<T>) => void {
  let lastTime = 0;
  return function (this: ThisParameterType<T>, ...args: Parameters<T>) {
    const now = Date.now();
    if (now - lastTime >= delay) {
      lastTime = now;
      fn.apply(this, args);
    }
  };
}
