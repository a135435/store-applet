/**
 * useLiveSystemMessage - 直播间系统消息管理 Hook
 *
 * @description
 * 管理直播间系统弹窗消息，包括公告通知和回放生成通知。
 * 实现弹窗队列机制，支持阻塞状态下消息排队显示。
 *
 * @features
 * - 弹窗队列管理：多个系统消息按顺序展示
 * - 阻塞控制：当有其他弹窗显示时，新消息进入队列等待
 * - 回放通知：直播回放生成后自动弹出通知
 * - 重复过滤：同一回放URL只通知一次
 *
 * @example
 * ```typescript
 * const { showSystemPopup, systemPopupTitle, systemPopupContent, closeSystemPopup } =
 *   useLiveSystemMessage({ blocked: ref(false) })
 * ```
 */
import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import { useEventBus } from '@/subPackages/JTLive/core/event/bus'
import { LiveEvents, RoomEvents } from '@/subPackages/JTLive/core/event/types'

/**
 * Hook 配置选项
 * @property blocked - 是否被阻塞（其他弹窗显示时为 true）
 */
interface UseLiveSystemMessageOptions {
  blocked: Ref<boolean>
}

/**
 * 系统弹窗内容项
 * @property title - 弹窗标题
 * @property content - 弹窗内容
 */
interface SystemPopupItem {
  title: string
  content: string
}

/**
 * 回放已生成通知模板
 * @description 当直播回放生成后显示的标准通知内容
 */
const PLAYBACK_READY_NOTICE: SystemPopupItem = {
  title: '回放已生成',
  content: '直播回放已生成，可继续观看回放。',
}

/**
 * 规范化弹窗内容项
 * @description 将部分字段转换为完整的弹窗项，过滤空内容
 * @param item - 原始弹窗数据（可能缺少字段）
 * @returns 规范化后的弹窗项，若内容为空则返回 null
 */
function normalizePopupItem(item: Partial<SystemPopupItem> | null | undefined): SystemPopupItem | null {
  const title = String(item?.title || '').trim()
  const content = String(item?.content || '').trim()

  // 无任何内容时返回 null
  if (!title && !content) {
    return null
  }

  return {
    title: title || '直播通知', // 默认标题
    content,
  }
}

/**
 * 直播间系统消息管理 Hook
 *
 * @param options - 配置选项
 * @returns 系统弹窗控制接口
 * @property showSystemPopup - 是否显示系统弹窗
 * @property systemPopupTitle - 当前弹窗标题
 * @property systemPopupContent - 当前弹窗内容
 * @property closeSystemPopup - 关闭当前弹窗
 * @property setSystemPopupVisible - 设置弹窗可见性
 */
export function useLiveSystemMessage(options: UseLiveSystemMessageOptions) {
  const { blocked } = options
  const eventBus = useEventBus()

  /** 是否显示系统弹窗 */
  const showSystemPopup = ref(false)
  /** 弹窗队列（FIFO） */
  const popupQueue = ref<SystemPopupItem[]>([])
  /** 上次回放URL（用于重复过滤） */
  const lastPlaybackUrl = ref('')

  /** 当前弹窗项（队列头部） */
  const currentSystemPopup = computed(() => popupQueue.value[0] || null)
  /** 当前弹窗标题 */
  const systemPopupTitle = computed(() => currentSystemPopup.value?.title || '')
  /** 当前弹窗内容 */
  const systemPopupContent = computed(() => currentSystemPopup.value?.content || '')

  /**
   * 尝试打开弹窗
   * @description 检查阻塞状态，无阻塞且有内容时显示弹窗
   */
  function tryOpenPopup() {
    // 阻塞状态、已显示弹窗或无内容时跳过
    if (blocked.value || showSystemPopup.value || !currentSystemPopup.value) {
      return
    }

    showSystemPopup.value = true
  }

  /**
   * 将弹窗加入队列
   * @description 规范化弹窗内容并加入队列，尝试立即显示
   * @param item - 弹窗内容项
   */
  function enqueuePopup(item: Partial<SystemPopupItem> | null | undefined) {
    const normalizedItem = normalizePopupItem(item)
    if (!normalizedItem) {
      return
    }

    // 加入队列尾部
    popupQueue.value = [...popupQueue.value, normalizedItem]
    tryOpenPopup()
  }

  /**
   * 关闭当前系统弹窗
   * @description 关闭弹窗并移除队列头部，尝试显示下一个
   */
  function closeSystemPopup() {
    showSystemPopup.value = false

    // 移除队列头部（已显示的项）
    if (popupQueue.value.length > 0) {
      popupQueue.value = popupQueue.value.slice(1)
    }

    // 尝试显示下一个弹窗
    tryOpenPopup()
  }

  /**
   * 设置系统弹窗可见性
   * @param value - 是否可见，false 时关闭弹窗
   */
  function setSystemPopupVisible(value: boolean) {
    if (!value) {
      closeSystemPopup()
      return
    }

    tryOpenPopup()
  }

  // ==================== 事件监听 ====================

  /**
   * 监听房间公告弹窗事件
   * @description 接收 ROOM_POPUP 事件并加入弹窗队列
   */
  eventBus.on(RoomEvents.ROOM_POPUP, (event) => {
    const popupEvent = event as { title?: string, content?: string } | undefined
    enqueuePopup({
      title: popupEvent?.title,
      content: popupEvent?.content,
    })
  })

  /**
   * 监听回放生成事件
   * @description 接收 PLAYBACK_READY 事件，过滤重复URL后加入队列
   */
  eventBus.on(LiveEvents.PLAYBACK_READY, (event) => {
    const playbackEvent = event as { playbackUrl?: string } | undefined
    const playbackUrl = String(playbackEvent?.playbackUrl || '').trim()

    // 过滤空URL和重复URL
    if (!playbackUrl || playbackUrl === lastPlaybackUrl.value) {
      return
    }

    // 记录URL避免重复通知
    lastPlaybackUrl.value = playbackUrl
    enqueuePopup(PLAYBACK_READY_NOTICE)
  })

  // ==================== 阻塞状态监听 ====================

  /**
   * 监听阻塞状态变化
   * @description 阻塞解除时尝试显示队列中的弹窗
   */
  watch(
    () => blocked.value,
    (value) => {
      if (!value) {
        tryOpenPopup()
      }
    },
    { immediate: true },
  )

  return {
    showSystemPopup,
    systemPopupTitle,
    systemPopupContent,
    closeSystemPopup,
    setSystemPopupVisible,
  }
}
