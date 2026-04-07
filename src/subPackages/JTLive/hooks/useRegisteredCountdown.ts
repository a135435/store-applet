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
    clearRegisteredInterval(COUNTDOWN_TIMER_KEY)

    if (reset) {
      countdownRemainingSeconds.value = 0
    }
  }

  function startCountdown(options: StartCountdownOptions) {
    const normalizedSeconds = Math.max(0, Math.floor(options.seconds || 0))

    stopCountdown(false)
    updateCountdown(normalizedSeconds, options.onTick)

    if (normalizedSeconds <= 0) {
      options.onFinished?.()
      return
    }

    setRegisteredInterval(
      COUNTDOWN_TIMER_KEY,
      () => {
        const nextSeconds = Math.max(0, countdownRemainingSeconds.value - 1)
        updateCountdown(nextSeconds, options.onTick)

        if (nextSeconds <= 0) {
          stopCountdown(false)
          options.onFinished?.()
        }
      },
      1000,
    )
  }

  function startCountdownToTarget(options: StartTargetCountdownOptions) {
    const getNow = options.getNow || Date.now
    const resolveRemainingSeconds = () => {
      return Math.max(0, Math.ceil((options.targetTimestamp - getNow()) / 1000))
    }

    stopCountdown(false)
    updateCountdown(resolveRemainingSeconds(), options.onTick)

    if (countdownRemainingSeconds.value <= 0) {
      options.onFinished?.()
      return
    }

    setRegisteredInterval(
      COUNTDOWN_TIMER_KEY,
      () => {
        const nextSeconds = resolveRemainingSeconds()
        updateCountdown(nextSeconds, options.onTick)

        if (nextSeconds <= 0) {
          stopCountdown(false)
          options.onFinished?.()
        }
      },
      1000,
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
