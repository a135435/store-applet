/**
 * @module hooks/useRegisteredCountdown
 * @description useRegisteredCountdown 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useRegisteredCountdown 相关功能
 */

import { onUnmounted, ref } from 'vue'
import {
  globalTimerRegistry,
  type IntervalId,
  type TimerId,
  TimerNamespace,
} from '@/subPackages/JTLive/core/utils'

interface UseRegisteredCountdownOptions {
  namespace: TimerNamespace
  label: string
}

interface StartCountdownOptions {
  seconds: number
  onTick?: (remainingSeconds: number) => void
  onFinished?: () => void
}

interface StartTargetCountdownOptions {
  targetTimestamp: number
  getNow?: () => number
  onTick?: (remainingSeconds: number) => void
  onFinished?: () => void
}

const COUNTDOWN_TIMER_KEY = '__countdown__'

export function useRegisteredCountdown(options: UseRegisteredCountdownOptions) {
  const countdownRemainingSeconds = ref(0)
  const timeoutMap = new Map<string, TimerId>()
  const intervalMap = new Map<string, IntervalId>()

  function resolveDescription(key: string, description?: string) {
    return description || `${options.label}.${key}`
  }

  function clearRegisteredTimeout(key: string) {
    const timerId = timeoutMap.get(key)
    if (!timerId) {
      return
    }

    globalTimerRegistry.clearTimeout(timerId)
    timeoutMap.delete(key)
  }

  function clearRegisteredInterval(key: string) {
    const timerId = intervalMap.get(key)
    if (!timerId) {
      return
    }

    globalTimerRegistry.clearInterval(timerId)
    intervalMap.delete(key)
  }

  function setRegisteredTimeout(
    key: string,
    handler: () => void,
    delay: number,
    description?: string,
  ) {
    clearRegisteredTimeout(key)

    const timerId = globalTimerRegistry.setTimeout(
      options.namespace,
      () => {
        timeoutMap.delete(key)
        handler()
      },
      delay,
      resolveDescription(key, description),
    )

    timeoutMap.set(key, timerId)
    return timerId
  }

  function setRegisteredInterval(
    key: string,
    handler: () => void,
    interval: number,
    description?: string,
  ) {
    clearRegisteredInterval(key)

    const timerId = globalTimerRegistry.setInterval(
      options.namespace,
      handler,
      interval,
      resolveDescription(key, description),
    )

    intervalMap.set(key, timerId)
    return timerId
  }

  function updateCountdown(remainingSeconds: number, onTick?: (remainingSeconds: number) => void) {
    const nextSeconds = Math.max(0, Math.floor(remainingSeconds))
    countdownRemainingSeconds.value = nextSeconds
    onTick?.(nextSeconds)
  }

  function stopCountdown(reset = true) {
    // ✅ 同时清除 interval 和 timeout，确保倒计时完全停止
    clearRegisteredInterval(COUNTDOWN_TIMER_KEY)
    clearRegisteredTimeout(COUNTDOWN_TIMER_KEY)

    if (reset) {
      countdownRemainingSeconds.value = 0
    }
  }

  function startCountdown(options: StartCountdownOptions) {
    const normalizedSeconds = Math.max(0, Math.floor(options.seconds || 0))

    // ✅ 停止之前的倒计时
    clearRegisteredTimeout(COUNTDOWN_TIMER_KEY)
    clearRegisteredInterval(COUNTDOWN_TIMER_KEY)

    updateCountdown(normalizedSeconds, options.onTick)

    if (normalizedSeconds <= 0) {
      options.onFinished?.()
      return
    }

    // ✅ 使用 setTimeout 递归模式替代 setInterval，确保稳定的每秒更新
    let targetEndTime = Date.now() + normalizedSeconds * 1000

    function tick() {
      const now = Date.now()
      const remainingMs = Math.max(0, targetEndTime - now)
      const remainingSeconds = Math.ceil(remainingMs / 1000)

      updateCountdown(remainingSeconds, options.onTick)

      if (remainingSeconds <= 0) {
        clearRegisteredTimeout(COUNTDOWN_TIMER_KEY)
        options.onFinished?.()
        return
      }

      // ✅ 计算下一次执行的最佳延迟，确保在秒边界精确更新
      const msToNextSecondBoundary = remainingMs % 1000
      const optimalDelay = msToNextSecondBoundary > 0 ? msToNextSecondBoundary : 1000

      setRegisteredTimeout(
        COUNTDOWN_TIMER_KEY,
        tick,
        optimalDelay,
        'Countdown.tick',
      )
    }

    // ✅ 计算首次执行的延迟
    const remainingMs = targetEndTime - Date.now()
    const msToNextSecondBoundary = remainingMs % 1000
    const initialDelay = msToNextSecondBoundary > 0 ? msToNextSecondBoundary : 1000

    setRegisteredTimeout(
      COUNTDOWN_TIMER_KEY,
      tick,
      initialDelay,
      'Countdown.start',
    )
  }

  function startCountdownToTarget(options: StartTargetCountdownOptions) {
    const getNow = options.getNow || Date.now
    const resolveRemainingSeconds = () => {
      return Math.max(0, Math.ceil((options.targetTimestamp - getNow()) / 1000))
    }

    // ✅ 停止之前的倒计时（使用 setTimeout 递归模式替代 setInterval）
    clearRegisteredTimeout(COUNTDOWN_TIMER_KEY)

    const initialSeconds = resolveRemainingSeconds()
    updateCountdown(initialSeconds, options.onTick)

    if (initialSeconds <= 0) {
      options.onFinished?.()
      return
    }

    // ✅ 使用 setTimeout 递归模式，动态调整延迟时间确保精确的每秒更新
    // 优势：即使前一次执行延迟，下一次仍能在正确的时间点执行
    function tick() {
      const now = getNow()
      const remainingMs = Math.max(0, options.targetTimestamp - now)
      const remainingSeconds = Math.ceil(remainingMs / 1000)

      updateCountdown(remainingSeconds, options.onTick)

      if (remainingSeconds <= 0) {
        clearRegisteredTimeout(COUNTDOWN_TIMER_KEY)
        options.onFinished?.()
        return
      }

      // ✅ 计算下一次执行的最佳延迟：
      // 如果当前时间距离下一个秒边界还有 X ms，就延迟 X ms
      // 这样即使前一次执行延迟了，下一次仍能精确在秒边界更新
      const msToNextSecondBoundary = remainingMs % 1000
      const optimalDelay = msToNextSecondBoundary > 0 ? msToNextSecondBoundary : 1000

      setRegisteredTimeout(
        COUNTDOWN_TIMER_KEY,
        tick,
        optimalDelay,
        `${options.label || 'Countdown'}.tick`,
      )
    }

    // ✅ 计算首次执行的延迟，确保在下一个秒边界精确更新
    const msToNextSecondBoundary = (options.targetTimestamp - getNow()) % 1000
    const initialDelay = msToNextSecondBoundary > 0 ? msToNextSecondBoundary : 1000

    setRegisteredTimeout(
      COUNTDOWN_TIMER_KEY,
      tick,
      initialDelay,
      `${options.label || 'Countdown'}.start`,
    )
  }

  function clearAllRegisteredTimers() {
    stopCountdown()

    timeoutMap.forEach((_, key) => {
      clearRegisteredTimeout(key)
    })

    intervalMap.forEach((_, key) => {
      clearRegisteredInterval(key)
    })
  }

  onUnmounted(() => {
    clearAllRegisteredTimers()
  })

  return {
    countdownRemainingSeconds,
    setRegisteredTimeout,
    clearRegisteredTimeout,
    setRegisteredInterval,
    clearRegisteredInterval,
    startCountdown,
    startCountdownToTarget,
    stopCountdown,
    clearAllRegisteredTimers,
  }
}
