/**
 * @module hooks/useVirtualNumber
 * @description 虚拟人数 Hook - 在配置范围内随机波动展示在线人数
 * @author JTLive Team
 * @date 2026-04-23
 *
 * @description
 * 根据课程详情中的 minVirtualNum / maxVirtualNum 配置，
 * 每 3 秒在范围内随机波动，模拟真实在线人数效果。
 *
 * @features
 * - 仅当 minVirtualNum > 0 && maxVirtualNum > 0 时启用
 * - 首次在 [min, max) 范围取随机值
 * - 后续在当前值附近波动，不超过 max
 * - 调用方负责在组件卸载时调用 stop() 清理定时器
 *
 * @example
 * ```ts
 * const { randomUserCount, start, stop, shouldShow } = useVirtualNumber(
 *   () => liveCourseDetailReactive.minVirtualNum,
 *   () => liveCourseDetailReactive.maxVirtualNum,
 * )
 * ```
 */

import { computed, ref } from 'vue'
import { getRandomValByRange } from '@/utils/S/commonUtils'

export function useVirtualNumber(
  getMin: () => number,
  getMax: () => number,
) {
  const randomUserCount = ref(0)
  let timer: ReturnType<typeof setInterval> | null = null

  const shouldShow = computed(() => {
    return getMin() > 0 && getMax() > 0
  })

  function stop() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function start() {
    stop()
    const min = getMin()
    const max = getMax()
    if (min <= 0 || max <= 0) return

    timer = setInterval(() => {
      const currentMin = getMin()
      const currentMax = getMax()
      if (currentMin <= 0 || currentMax <= 0) {
        stop()
        return
      }

      if (randomUserCount.value === 0) {
        // 首次：直接在 [min, max) 范围取随机值
        randomUserCount.value = getRandomValByRange(currentMin, currentMax)
      }
      else {
        // 非首次：在当前值附近波动
        const fluctuationMin = Math.abs(randomUserCount.value - getRandomValByRange(0, 100))
        randomUserCount.value = getRandomValByRange(
          fluctuationMin >= currentMax ? currentMax : fluctuationMin,
          currentMax,
        )
      }
    }, 3000)
  }

  return {
    randomUserCount,
    shouldShow,
    start,
    stop,
  }
}
