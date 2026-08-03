/**
 * @module hooks/useStreamLineSwitch
 * @description 直播线路切换 Hook
 *
 * 管理多线路数据获取、当前线路状态、切源逻辑。
 * 仅在直播模式且有多线路数据时激活。
 *
 * 切源通过外部注入的 doSwitch 回调执行（由 useLiveRoomPage 注入 playerBridge.quickSwitch），
 * 确保 stop → URL 更新 → play 的显式控制链路。
 *
 * 切换成功后同步更新 mediaSrc，确保重试/恢复/刷新等后续流程使用新线路地址。
 */

import { computed, ref, shallowRef } from 'vue'
import type { StreamLine } from '@/subPackages/JTLive/services/api/streamLine'
import { fetchStreamLines } from '@/subPackages/JTLive/services/api/streamLine'
import { reportLineSwitch } from '@/subPackages/JTLive/modules/player/liveMonitor'
import { PlayerConfig } from '@/subPackages/JTLive/hooks/config'

export interface StreamLineSwitchOptions {
  /** 切源回调，由外部注入 playerBridge.quickSwitch */
  doSwitch: (url: string) => Promise<void>
  /** 同步更新 mediaSrc，使 rawSourceUrl/effectivePlaybackUrl 链路读到新地址 */
  updateMediaSrc: (url: string) => void
}

export function useStreamLineSwitch(options: StreamLineSwitchOptions) {
  /** 线路列表 */
  const streamLines = shallowRef<StreamLine[]>([])
  /** 当前选中线路索引 */
  const currentLineIndex = ref(0)
  /** 是否已初始化 */
  const initialized = ref(false)
  /** 切换中守卫，防止并发切换导致索引/播放地址不一致 */
  const switching = ref(false)

  /** 是否存在多条线路 */
  const hasMultipleLines = computed(() => streamLines.value.length > 1)

  /** 当前线路信息 */
  const currentLine = computed(() => streamLines.value[currentLineIndex.value] ?? null)

  /**
   * 初始化线路数据。
   * 仅在真直播模式下调用，回放不触发。
   *
   * 获取成功且有默认线路 → 通过 doSwitch 切换到默认线路地址，
   * 保持与手动切换一致的 stop → play 显式控制链路。
   * 获取失败或无数据 → 保持原始 mediaSrc 不变，播放器照常使用详情地址。
   */
  async function init(courseTplId: string): Promise<void> {
    if (initialized.value || !courseTplId) return

    /** 功能开关：未启用则跳过接口调用 */
    if (!PlayerConfig.ENABLE_STREAM_LINE_SWITCH) {
      reportLineSwitch({
        action: 'init',
        result: 'skip',
        courseTplId,
        failReason: 'feature_disabled',
      })
      return
    }

    try {
      const lines = await fetchStreamLines(courseTplId)
      if (lines.length === 0) {
        reportLineSwitch({
          action: 'init',
          result: 'skip',
          courseTplId,
          failReason: 'empty_lines',
        })
        return
      }

      streamLines.value = lines
      const defaultIdx = lines.findIndex(l => l.isDefault)
      currentLineIndex.value = defaultIdx >= 0 ? defaultIdx : 0
      initialized.value = true

      // 通过 doSwitch 切换到默认线路，保持统一的 stop → play 控制链路
      const defaultUrl = lines[currentLineIndex.value].url
      if (defaultUrl) {
        await options.doSwitch(defaultUrl)
        options.updateMediaSrc(defaultUrl)
        reportLineSwitch({
          action: 'init',
          result: 'success',
          courseTplId,
          toLineIndex: currentLineIndex.value,
          toLineId: lines[currentLineIndex.value].lineId,
          toLineLabel: lines[currentLineIndex.value].label,
        })
      }
    }
    catch (e) {
      console.warn('[useStreamLineSwitch] 获取线路数据失败，保持原始播放地址:', e)
      reportLineSwitch({
        action: 'init',
        result: 'fail',
        courseTplId,
        failReason: e instanceof Error ? e.message : String(e),
      })
      // 不写入任何数据，mediaSrc 保持 answerDetail 返回的原始地址
    }
  }

  /**
   * 切换到指定线路。
   * 通过注入的 doSwitch（quickSwitch）执行 stop → URL 更新 → play 控制链路。
   * 成功后同步更新 mediaSrc，确保重试/恢复/刷新等后续流程使用新线路地址。
   * 使用 switching 守卫防止并发切换。
   */
  async function switchLine(index: number): Promise<void> {
    const lines = streamLines.value
    if (switching.value || index < 0 || index >= lines.length || index === currentLineIndex.value) return

    switching.value = true
    const targetLine = lines[index]
    const prevIndex = currentLineIndex.value
    const prevLine = lines[prevIndex]
    currentLineIndex.value = index

    try {
      await options.doSwitch(targetLine.url)
      options.updateMediaSrc(targetLine.url)
      console.log(`[useStreamLineSwitch] 切换到 ${targetLine.label}`, targetLine.url)
      reportLineSwitch({
        action: 'switch',
        result: 'success',
        fromLineIndex: prevIndex,
        toLineIndex: index,
        fromLineId: prevLine?.lineId,
        toLineId: targetLine.lineId,
        fromLineLabel: prevLine?.label,
        toLineLabel: targetLine.label,
      })
    }
    catch (e) {
      // 切源失败，回滚索引以保持 UI 与实际播放一致
      currentLineIndex.value = prevIndex
      console.error('[useStreamLineSwitch] 切换线路失败:', e)
      reportLineSwitch({
        action: 'switch',
        result: 'fail',
        fromLineIndex: prevIndex,
        toLineIndex: index,
        fromLineId: prevLine?.lineId,
        toLineId: targetLine.lineId,
        fromLineLabel: prevLine?.label,
        toLineLabel: targetLine.label,
        failReason: e instanceof Error ? e.message : String(e),
      })
    }
    finally {
      switching.value = false
    }
  }

  /**
   * 将 mediaSrc 恢复为当前线路地址。
   * 用于外部流程（如 refreshCourseStatus）用原始详情地址覆盖 mediaSrc 后，
   * 将其修正回多线路中当前使用的线路地址。
   * 未初始化或无线路数据时不做任何操作。
   */
  function restoreCurrentLineUrl(): void {
    if (!initialized.value || streamLines.value.length === 0) return
    const currentUrl = streamLines.value[currentLineIndex.value]?.url
    if (currentUrl) {
      options.updateMediaSrc(currentUrl)
    }
  }

  /** 重置状态（页面离开时调用） */
  function reset(): void {
    streamLines.value = []
    currentLineIndex.value = 0
    initialized.value = false
    switching.value = false
  }

  return {
    streamLines,
    currentLineIndex,
    currentLine,
    hasMultipleLines,
    initialized,
    switching,
    init,
    switchLine,
    restoreCurrentLineUrl,
    reset,
  }
}
