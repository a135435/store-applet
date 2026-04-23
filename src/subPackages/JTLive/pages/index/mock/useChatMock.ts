/**
 * @module pages/index/mock/useChatMock
 * @description 聊天 Mock 便捷 Hook
 * @author JTLive Team
 * @version 1.0.0
 *
 * @description
 * 封装 CommentMock 的生命周期管理，提供开箱即用的 Hook 接口。
 * 自动获取 CommentStore 实例，支持动态启停，组件卸载时自动清理。
 *
 * @example
 * ```typescript
 * // 在页面或组件中使用
 * const { start, stop, isRunning, getStats } = useChatMock({
 *   duration: 60,
 *   interval: 500,
 *   minMessages: 8,
 *   maxMessages: 15,
 * })
 *
 * // 手动启停
 * start()
 * stop()
 *
 * // 也可自动启动
 * const { start, stop } = useChatMock({ autoStart: true, duration: 120 })
 * ```
 */

import { onUnmounted, ref } from 'vue'
import { useCommentStore } from '@/subPackages/JTLive/modules/im/stores/comment'
import { CommentMock } from './comment-mock'
import type { MockConfig, MockStats } from './comment-mock'

/**
 * useChatMock 配置
 */
export interface UseChatMockOptions extends Partial<MockConfig> {
  /** 是否自动启动，默认 false */
  autoStart?: boolean
}

/**
 * useChatMock 返回值
 */
export interface UseChatMockReturn {
  /** 启动 Mock */
  start: (overrides?: Partial<MockConfig>) => void
  /** 停止 Mock */
  stop: () => void
  /** 是否正在运行 */
  isRunning: () => boolean
  /** 获取统计信息 */
  getStats: () => MockStats | null
}

/**
 * 聊天 Mock 便捷 Hook
 *
 * @param options Mock 配置
 * @returns 控制句柄
 *
 * @example
 * ```typescript
 * const chatMock = useChatMock({
 *   duration: 60,
 *   interval: 500,
 *   minMessages: 8,
 *   maxMessages: 15,
 * })
 *
 * chatMock.start()
 * ```
 */
export function useChatMock(options?: UseChatMockOptions): UseChatMockReturn {
  const { autoStart = false, ...mockConfig } = options || {}

  // 获取 CommentStore 实例
  const commentStore = useCommentStore()

  // 创建 Mock 实例
  const mock = new CommentMock(commentStore, mockConfig)

  // 运行状态
  const running = ref(false)
  let _currentStopFn: (() => void) | null = null

  /**
   * 启动 Mock
   */
  function start(overrides?: Partial<MockConfig>): void {
    if (running.value) {
      console.warn('[useChatMock] Mock 已在运行中')
      return
    }
    _currentStopFn = mock.start(overrides)
    running.value = true
  }

  /**
   * 停止 Mock
   */
  function stop(): void {
    if (_currentStopFn) {
      _currentStopFn()
      _currentStopFn = null
    }
    mock.stop()
    running.value = false
  }

  /**
   * 检查是否正在运行
   */
  function checkRunning(): boolean {
    running.value = mock.isRunning()
    return running.value
  }

  /**
   * 获取统计信息
   */
  function getStats(): MockStats | null {
    if (!running.value) {
      return null
    }
    return mock.getStats()
  }

  // 组件卸载时自动清理
  onUnmounted(() => {
    stop()
    mock.dispose()
  })

  // 自动启动
  if (autoStart) {
    start()
  }

  return {
    start,
    stop,
    isRunning: checkRunning,
    getStats,
  }
}
