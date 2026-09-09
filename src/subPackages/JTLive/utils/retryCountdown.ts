/**
 * 429 重试倒计时遮罩的全局状态单例。
 *
 * 为什么不用 uni.showLoading？
 * uni.showLoading 的 title 一旦弹出无法动态更新，做不出「预计还需 X 秒」
 * 的逐秒倒计时效果，因此改为自绘全屏遮罩组件，本模块负责状态与计时。
 *
 * 该遮罩是纯前端安抚展示：startRetryCountdown 后自动以 10s 为一轮循环倒数，
 * 数到 0 停留 1 秒（配合 UI 展示「正在为您自动重试」）再从头开始，循环往复，
 * 与内部 2~5s 一次的真实重试节拍相互独立，直到 stopRetryCountdown 关闭。
 */
import { reactive } from "vue";

/** 倒计时总时长默认值（秒） */
export const RETRY_COUNTDOWN_SECONDS = 10;

/** 遮罩主标题默认文案 */
export const RETRY_COUNTDOWN_TITLE = "人有点多，马上就好";

interface RetryCountdownState {
  /** 遮罩是否展示 */
  visible: boolean;
  /** 主标题文案 */
  title: string;
  /** 剩余秒数 */
  remainSeconds: number;
  /** 倒计时总秒数 */
  totalSeconds: number;
}

export const retryCountdownState = reactive<RetryCountdownState>({
  visible: false,
  title: RETRY_COUNTDOWN_TITLE,
  remainSeconds: 0,
  totalSeconds: 0,
});

let timer: ReturnType<typeof setInterval> | null = null;

function clearTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

/**
 * 开启倒计时遮罩：从 totalSeconds 逐秒递减至 0，0 停留 1 秒（供 UI 展示
 * 「正在自动重试」）后自动回到 totalSeconds 开启下一轮，循环直至
 * stopRetryCountdown 被调用（请求成功/失败/达上限）。
 */
export function startRetryCountdown(
  totalSeconds: number = RETRY_COUNTDOWN_SECONDS,
  title: string = RETRY_COUNTDOWN_TITLE
) {
  const total = Math.max(1, Math.round(totalSeconds));
  clearTimer();
  retryCountdownState.title = title;
  retryCountdownState.totalSeconds = total;
  retryCountdownState.remainSeconds = total;
  retryCountdownState.visible = true;
  timer = setInterval(() => {
    if (retryCountdownState.remainSeconds > 0) {
      retryCountdownState.remainSeconds -= 1;
    } else {
      // 0 展示 1 秒后自动开启下一轮循环
      retryCountdownState.remainSeconds = retryCountdownState.totalSeconds;
    }
  }, 1000);
}

/** 关闭倒计时遮罩并清空状态 */
export function stopRetryCountdown() {
  clearTimer();
  retryCountdownState.visible = false;
  retryCountdownState.remainSeconds = 0;
  retryCountdownState.totalSeconds = 0;
}
