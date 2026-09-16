/**
 * HTTP 429（请求过于频繁）重试工具
 * @module subPackages/JTLive/utils/retryOn429
 */
import { randomSleep } from "@/utils/S/commonUtils";
import {
  startRetryCountdown,
  stopRetryCountdown,
  RETRY_COUNTDOWN_SECONDS,
  RETRY_COUNTDOWN_TITLE,
} from "@/utils/retryCountdown";

export { RETRY_COUNTDOWN_SECONDS };

/** 判断请求失败是否为 429 限流：HTTP 状态码 429 或响应体 code=429 均命中 */
function isHttp429(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as {
    statusCode?: number | string;
    code?: number | string;
    data?: { code?: number | string };
  };
  return (
    String(e.statusCode) === '429' ||
    String(e.code) === '429' ||
    String(e.data?.code) === '429'
  );
}

/**
 * 429 重试等待期间展示的默认 loading 文案。
 * 注意：
 * - loadingText 走 uni.showLoading，title 静态单行，无法实时倒数；
 * - 需要“预计还需 X 秒”动态倒计时请用 countdownSeconds（自绘遮罩）。
 */
export const RETRY_LOADING_TEXT = RETRY_COUNTDOWN_TITLE;

export interface Retry429Options {
  /** 429 最大重试次数（默认 200 次） */
  maxRetries?: number;
  /**
   * 429 重试等待期间展示的静态 loading 文案。
   * 传入则首次重试前弹 uni.showLoading（mask 遮罩），成功/失败时自动关闭；
   * 不传则静默重试，不打扰用户。
   */
  loadingText?: string;
  /**
   * 动态倒计时遮罩总时长（秒）。传入则 429 期间弹出自绘遮罩，
   * 实时展示「预计还需 X 秒」逐秒递减（默认 10s），取代静态 uni.showLoading。
   *
   * 说明：倒计时是纯前端安抚展示，10s 一轮循环（数到 0 短暂显示「正在自动
   * 重试」后自动从头倒数），内部真实重试按 2~5s 随机间隔并行进行；任一次
   * 重试成功/全部失败后自动关闭，不会残留。
   */
  countdownSeconds?: number;
  /** 倒计时遮罩主文案（默认「人有点多，马上就好」），仅配合 countdownSeconds 使用 */
  countdownTitle?: string;
}

/**
 * 请求遇 429 限流时，随机等待 2~5s 后重试；其它错误或重试耗尽后按原样抛出。
 * @param requestFn 发起请求的函数，如 () => nonPres(params)
 * @param options 重试配置；兼容数字形式（表示 maxRetries，默认 200 次）
 */
export async function retryOn429<T>(
  requestFn: () => Promise<T>,
  options: number | Retry429Options = 5
): Promise<T> {
  let maxRetries = 5;
  let loadingText = "";
  let countdownSeconds = 0;
  let countdownTitle = RETRY_COUNTDOWN_TITLE;
  if (typeof options === "number") {
    maxRetries = options;
  } else {
    maxRetries = options.maxRetries ?? 5;
    loadingText = options.loadingText ?? "";
    countdownSeconds = options.countdownSeconds ?? 0;
    countdownTitle = options.countdownTitle ?? RETRY_COUNTDOWN_TITLE;
  }
  const useCountdown = countdownSeconds > 0;
  let loadingShown = false;
  let countdownStarted = false;

  console.log(
    `[retryOn429] 429 重试参数: maxRetries=${maxRetries}, countdownSeconds=${countdownSeconds}, countdownTitle="${countdownTitle}", loadingText="${loadingText}"`
  );
  // 提取错误关键字段用于调试输出
  const describeErr = (err: unknown) => {
    const e = err as {
      statusCode?: number | string;
      code?: number | string;
      message?: string;
      data?: { code?: number | string; message?: string };
    };
    const data = e?.data;
    return [
      `statusCode=${e?.statusCode}`,
      `code=${e?.code}`,
      `data.code=${data?.code}`,
      `data.message=${data?.message}`,
      `message=${e?.message}`,
    ].join(" ");
  };

  for (let attempt = 0; ; attempt++) {
    console.log(`[retryOn429] 第 ${attempt + 1} 次发起请求`);
    try {
      const res = await requestFn();
      console.log(`[retryOn429] 第 ${attempt + 1} 次请求成功`, res);
      stopFeedback();
      return res;
    } catch (err) {
      console.log(`[retryOn429] err`,err);
      const is429 = isHttp429(err);
      const shouldRetry = is429 && attempt < maxRetries;
      console.log(
        `[retryOn429] 第 ${attempt + 1} 次请求失败: is429=${is429}, attempt=${attempt}, maxRetries=${maxRetries}, 是否继续重试=${shouldRetry}`,
        `原始错误: ${describeErr(err)}`,
        err
      );
      if (!shouldRetry) {
        console.log(`[retryOn429] 非429错误或已到达重试上限, 直接抛出`);
        stopFeedback();
        throw err;
      }
      if (useCountdown && !countdownStarted) {
        // 遮罩为前端安抚展示，模块内部以 10s 一轮自动循环，与真实重试节拍独立
        console.log(`[retryOn429] 启动循环倒计时遮罩: totalSeconds=${countdownSeconds}, title="${countdownTitle}"`);
        startRetryCountdown(countdownSeconds, countdownTitle);
        countdownStarted = true;
      } else if (!useCountdown && loadingText && !loadingShown) {
        console.log(`[retryOn429] 启动 uni.showLoading: "${loadingText}"`);
        uni.showLoading({ title: loadingText, mask: true });
        loadingShown = true;
      }
      console.log(`[retryOn429] 随机等待 2000~5000ms 后发起第 ${attempt + 2} 次重试`);
      await randomSleep(2000, 5000);
    }
  }

  function stopFeedback() {
    if (useCountdown) {
      stopRetryCountdown();
    } else if (loadingShown) {
      uni.hideLoading();
    }
  }
}
