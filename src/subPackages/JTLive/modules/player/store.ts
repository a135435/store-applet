/**
 * Player Store - 播放器状态管理
 *
 * @author LiveCore Team
 * @version 2.0.0
 */

import type { PlayerError, PlayMode, PlayState } from './types'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { isMiniProgramEnv } from '../../core/utils/env'
import { PlayerStatus, PlayerType } from './types'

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

  // ============================================
  // Actions
  // ============================================

  /**
   * 更新播放状态
   */
  function updatePlayState(state: PlayState) {
    playState.value = state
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

    // Getters
    isPlaying,
    isPaused,
    isLoading,
    hasError,

    // Actions
    updatePlayState,
    updatePlayMode,
    updatePlaybackUrl,
    setError,
    setPlayerId,
    setInitialized,
    setPlayerType,
    reset,
  }
})
