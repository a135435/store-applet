/**
 * @module hooks/useLazyMount
 * @description 通用懒挂载 composable
 * @author JTLive Team
 * @date 2026-07-08
 *
 * @description
 * 返回一个只读 ComputedRef：当 trigger 首次变为 true 后永久保持 true。
 * 用于包裹重组件的 v-if，使其在"首次显示"后才挂载并常驻：
 * - 首帧不创建组件，消除聚合弹窗/详情页打开瞬间的实例化开销；
 * - 显示一次后常驻，保留 van-popup 等组件的关闭动画，并维持"二次打开流畅"的体感。
 */

import { computed, ref, watch, type Ref } from 'vue'

/**
 * 懒挂载：trigger 曾为 true 后永久返回 true。
 * @param trigger 触发信号（通常为弹窗 show 状态）
 * @returns 用于 v-if 的只读布尔 ComputedRef
 */
export function useLazyMount(trigger: Ref<boolean>) {
  const mounted = ref(false)

  watch(
    trigger,
    (value) => {
      if (value) {
        mounted.value = true
      }
    },
    { immediate: true },
  )

  return computed(() => mounted.value || trigger.value)
}
