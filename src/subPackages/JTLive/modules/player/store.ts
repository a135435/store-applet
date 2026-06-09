/**
 * @module modules/player/store
 * @description 播放器状态管理 Store
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 2.0.0
 *
 * @description
 * 管理播放器状态，包括播放状态、播放模式、播放地址、错误信息等。
 * 使用 Pinia defineStore 组合式 API 定义。
 *
 * @features
 * - 播放状态：idle/loading/playing/paused/error 状态管理
 * - 播放模式：rtc/live/record 模式管理
 * - 播放器类型：live-player/video 类型管理（根据环境自动判断）
 * - 播放地址：playbackUrl 管理
 * - 错误处理：PlayerError 对象管理
 * - 初始化状态：initialized 标记
 * - 播放器 ID：playerId 管理
 * - 状态计算：isPlaying/isPaused/isLoading/hasError getters
 *
 * @state
 * - playState: 播放状态（PlayState）
 * - playMode: 播放模式（PlayMode）
 * - playbackUrl: 播放地址
 * - initialized: 是否已初始化
 * - error: 错误信息（PlayerError | null）
 * - playerId: 播放器 ID
 * - playerType: 播放器类型（PlayerType）
 *
 * @actions
 * - updatePlayState: 更新播放状态
 * - updatePlayMode: 更新播放模式
 * - updatePlaybackUrl: 更新播放地址
 * - setError: 设置错误信息
 * - setPlayerId: 设置播放器 ID
 * - setInitialized: 设置初始化状态
 * - setPlayerType: 设置播放器类型
 * - reset: 重置所有状态
 */

import type { PlayerError, PlayMode, PlayState } from './types'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { isMiniProgramEnv } from '../../core/utils/env'
import { isPlaybackNormalState, PlayerStatus, PlayerType } from './types'
import { reportPlaybackStateTransition } from './liveMonitor'

/**
 * 播放器 Store
 */
export const usePlayerStore = defineStore('livecore-player', () => {
  // ============================================
  // 状态
  // ============================================

  const playState = ref<PlayState>(PlayerStatus.IDLE)
  const playMode = ref<PlayMode>('rtc')
  const playbackUrl = ref('')
  const initialized = ref(false)
  const error = ref<PlayerError | null>(null)
  const playerId = ref('')

  // ✅ 统一播放状态：替代 healthState + runtimeState
  const retryCount = ref(0)
  const lastStateTransitionAt = ref(0)

  // ✅ 优化：根据环境初始化默认播放器类型
  // 只有小程序支持 live-player，H5/App 统一默认为 video
  const getDefaultPlayerType = () => {
    // ✅ 使用统一的环境检测方法（基于条件编译）
    const isMiniProgram = isMiniProgramEnv()
    if (!isMiniProgram) {
      return PlayerType.VIDEO
    }
    return PlayerType.LIVE_PLAYER
  }

  const playerType = ref<PlayerType>(getDefaultPlayerType())

  // ============================================
  // Getters
  // ============================================

  /** 是否播放中 */
  const isPlaying = computed(() => playState.value === 'playing')

  /** 是否暂停 */
  const isPaused = computed(() => playState.value === 'paused')

  /** 是否加载中 */
  const isLoading = computed(() => playState.value === 'loading')

  /** 是否有错误 */
  const hasError = computed(() => playState.value === 'error' || error.value !== null)

  /** 是否处于正常播放状态（playing / buffering） */
  const isPlaybackNormal = computed(() => isPlaybackNormalState(playState.value))

  /** 是否正在重试 */
  const isRetrying = computed(() => playState.value === PlayerStatus.RETRYING)

  /** 是否已失败 */
  const isFailed = computed(() => playState.value === PlayerStatus.ERROR)

  // ============================================
  // Actions
  // ============================================

  /**
   * 更新播放状态
   */
  function updatePlayState(state: PlayState) {
    if (playState.value === state) return
    playState.value = state
    lastStateTransitionAt.value = Date.now()
  }

  /**
   * 带日志和跟踪的状态迁移（替代 healthState/runtimeState 的所有状态变更）
   */
  function transitionTo(state: PlayState, reason?: string) {
    const old = playState.value
    if (old === state) return
    console.log(`[PlayerStore] ${old} → ${state}${reason ? ` (${reason})` : ''}`)
    playState.value = state
    lastStateTransitionAt.value = Date.now()
    try {
      reportPlaybackStateTransition({
        fromState: old,
        toState: state,
        reason,
        retryCount: retryCount.value,
        playerKind: playerType.value,
      })
    }
    catch (_e) {
      // 监控失败不影响播放状态迁移
    }
  }

  /** 重置重试计数 */
  function resetRetryCount() {
    retryCount.value = 0
  }

  /** 递增重试计数 */
  function incrementRetryCount() {
    retryCount.value++
  }

  /**
   * 更新播放模式
   */
  function updatePlayMode(mode: PlayMode) {
    playMode.value = mode
  }

  /**
   * 更新播放地址
   */
  function updatePlaybackUrl(url: string) {
    playbackUrl.value = url
  }

  /**
   * 设置错误信息
   */
  function setError(errorObj: PlayerError | null) {
    error.value = errorObj
    if (errorObj) {
      playState.value = PlayerStatus.ERROR
    }
  }

  /**
   * 设置播放器 ID
   */
  function setPlayerId(id: string) {
    playerId.value = id
  }

  /**
   * 设置初始化状态
   */
  function setInitialized(value: boolean) {
    initialized.value = value
  }

  /**
   * 设置播放器类型
   */
  function setPlayerType(type: PlayerType) {
    playerType.value = type
  }

  /**
   * 重置状态
   */
  function reset() {
    playState.value = PlayerStatus.IDLE
    playMode.value = 'rtc'
    playbackUrl.value = ''
    initialized.value = false
    error.value = null
    playerId.value = ''
    playerType.value = getDefaultPlayerType()
    retryCount.value = 0
    lastStateTransitionAt.value = 0
  }

  // ============================================
  // 返回
  // ============================================

  return {
    // 状态
    playState,
    playMode,
    playbackUrl,
    initialized,
    error,
    playerId,
    playerType,
    retryCount,
    lastStateTransitionAt,

    // Getters
    isPlaying,
    isPaused,
    isLoading,
    hasError,
    isPlaybackNormal,
    isRetrying,
    isFailed,

    // Actions
    updatePlayState,
    transitionTo,
    resetRetryCount,
    incrementRetryCount,
    updatePlayMode,
    updatePlaybackUrl,
    setError,
    setPlayerId,
    setInitialized,
    setPlayerType,
    reset,
  }
})
