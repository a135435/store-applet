/**
 * @module pages/index/hooks/usePlayerControl
 * @description 播放器控制 Hook - 页面级轻量播放器状态桥接层
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 页面级轻量播放器状态桥接层。
 * 不直接操作底层播放器 SDK，只负责把页面输入和组件事件同步到 Player Store，
 * 让页面壳层、播放器组件、播放状态提示共用一份状态源。
 *
 * @features
 * - 状态桥接：同步播放状态到 Player Store
 * - 事件处理：handlePlay/handlePause/handleError
 * - 播放控制：play/pause/stop/reset
 * - 初始化：initPlayer 设置播放地址
 * - 状态计算：playbackUrl/playState/isPlaying/isLoading/hasError
 *
 * @returns
 * - playerId: 播放器节点 ID Ref
 * - playbackUrl: 当前播放地址 Computed
 * - playState: 当前播放状态 Computed
 * - isPlaying/isLoading/hasError: 状态布尔值 Computed
 * - initPlayer/play/pause/stop/reset: 控制方法
 * - handlePlay/handlePause/handleError: 事件处理
 *
 * @example
 * ```ts
 * import { usePlayerControl } from '@/subPackages/JTLive/pages/index/hooks/usePlayerControl'
 *
 * const player = usePlayerControl()
 *
 * // 初始化播放器
 * player.initPlayer('https://example.com/live.flv')
 *
 * // 处理播放器事件
 * onPlay(() => player.handlePlay())
 * onPause(() => player.handlePause())
 * onError((e) => player.handleError(e))
 *
 * // 重置播放器
 * player.reset()
 * ```
 */

import { ref, computed } from 'vue'
import { usePlayer } from '@/subPackages/JTLive/modules/player/usePlayer'
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store'
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types'
import { reportPlayerError } from '@/subPackages/JTLive/modules/player/liveMonitor'

/**
 * 播放器控制 Hook
 */
export function usePlayerControl() {
  const playerStore = usePlayerStore()
  const playerBridge = usePlayer()

  /** 页面里绑定的播放器节点 ID */
  const playerId = ref('live-player')

  /** 当前播放地址 */
  const playbackUrl = computed(() => playerStore.playbackUrl)

  /** 当前播放状态 */
  const playState = computed(() => playerStore.playState)

  /** 是否正在播放 */
  const isPlaying = computed(() => playerStore.isPlaying)

  /** 是否处于加载中 */
  const isLoading = computed(() => playerStore.isLoading)

  /** 是否有错误 */
  const hasError = computed(() => playerStore.hasError)

  /**
   * 设置播放地址并切换到加载态。
   *
   * @description
   * 页面完成初始化后会先把云直播地址写入 Store，
   * 真正的播放动作仍由播放器组件基于这些状态自行触发。
   */
  function initPlayer(url: string): void {
    try {
      playerStore.updatePlaybackUrl(url)
      playerStore.updatePlayState(PlayerStatus.LOADING)
    }
    catch (error) {
      console.error('[usePlayerControl] 播放器初始化失败:', error)
      playerStore.setError({
        code: 'INIT_ERROR',
        message: error instanceof Error ? error.message : '播放器初始化失败',
      })
    }
  }

  /**
   * 同步播放状态为播放中。
   */
  function play(): void {
    playerStore.updatePlayState(PlayerStatus.PLAYING)
  }

  /**
   * 同步播放状态为暂停。
   */
  function pause(): void {
    playerStore.updatePlayState(PlayerStatus.PAUSED)
  }

  /**
   * 同步播放状态为空闲。
   */
  function stop(): void {
    playerStore.updatePlayState(PlayerStatus.IDLE)
  }

  /**
   * 重置播放器相关状态。
   * 常用于页面离开、切源或初始化失败后的重试。
   */
  function reset(): void {
    playerBridge.destroy()
    playerStore.reset()
  }

  /**
   * 处理播放器 `play` 事件。
   *
   * @note 当前模板链路通过 useLiveRoomUI.handlePlay → transitionTo 管理，
   * 本方法仅作为 hook 接口保留。使用 transitionTo 保证状态转换一致性。
   */
  function handlePlay(): void {
    playerStore.transitionTo(PlayerStatus.PLAYING, 'usePlayerControl:handlePlay')
  }

  /**
   * 处理播放器 `pause` 事件。
   *
   * @note 同 handlePlay，当前模板链路未使用本方法。
   */
  function handlePause(): void {
    playerStore.transitionTo(PlayerStatus.PAUSED, 'usePlayerControl:handlePause')
  }

  /**
   * 处理播放器原始错误并转成 Store 错误对象。
   *
   * @note 当前模板链路通过 useLiveRoomPage.handleError 统一处理错误，
   * 本方法仅作为 hook 接口保留。
   */
  function handleError(error: any): void {
    console.error('[usePlayerControl] 播放器错误:', error)
    playerStore.setError({
      code: error.code || 'UNKNOWN',
      message: error.message || '播放器错误',
      details: error?.errMsg || error?.message || String(error),
    })

    try {
      reportPlayerError(error, 'page-level', { source: 'usePlayerControl' })
    }
    catch (_e) { /* 上报失败不影响主流程 */ }
  }

  return {
    // 状态
    playerId,
    playbackUrl,
    playState,
    isPlaying,
    isLoading,
    hasError,
    playerBridge,

    // 方法
    initPlayer,
    play,
    pause,
    stop,
    reset,

    // 事件处理
    handlePlay,
    handlePause,
    handleError,
  }
}
