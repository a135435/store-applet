/**
 * @module modules/player/usePlayer
 * @description 播放器控制 Hook
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 0.1.0
 *
 * @description
 * 完整的播放器控制逻辑，包括：
 * - 播放源选择（集成 selectPlaySource）
 * - 播放器生命周期管理
 * - 播放控制（播放、暂停、跳转、音量、截图）
 * - 错误处理和重试
 * - 自动降级
 * - 网络状态监听
 *
 * @features
 * - 初始化管理：initialize 方法支持自动播放、播放器类型选择
 * - 播放控制：play/pause/stop/seek 方法
 * - 音量/静音：setVolume/setMute 方法
 * - 全屏控制：requestFullScreen/exitFullScreen 方法
 * - 重试机制：retry/retryInitialize 方法支持失败重试
 * - 自动降级：attemptDowngrade 支持 live-player 降级到 video
 * - 网络监听：自动监听网络状态并在恢复时重连
 * - 快速切换：quickSwitch 方法支持快速切换播放源
 * - 动态切换：switchPlaybackSource/switchPlayerType 支持运行时切换播放器类型
 * - 上下文管理：getContextManager 获取 ContextManager 实例
 *
 * @config
 * - enableRetry: 是否启用重试（默认 true）
 * - enableAutoDowngrade: 是否启用自动降级（默认 true）
 * - enableNetworkWatch: 是否启用网络监听（默认 false）
 *
 * @returns UsePlayerReturn
 * - playerId: 播放器 ID
 * - playerType: 播放器类型
 * - playState: 播放状态
 * - isReady/isPlaying/isInitialized: 状态计算属性
 * - playMode/playbackUrl/error: 其他状态
 * - initialize/play/pause/stop/seek: 控制方法
 * - setPlayMode/setVolume/setMute: 设置方法
 * - requestFullScreen/exitFullScreen: 全屏方法
 * - retry/reset/destroy: 生命周期方法
 * - quickSwitch/switchPlaybackSource/switchPlayerType: 切换方法
 *
 * @remarks
 * **性能优化建议**：
 * - 此 Hook 返回所有播放器状态，但组件应按需使用
 * - 只解构实际需要的属性，避免不必要的响应式依赖
 */

import type { Ref } from 'vue'

import type { PlayerInitOptions } from './services/player-context-manager'
import type { BasePlayerHookReturn, PlayerError, PlayMode } from './types'
import { storeToRefs } from 'pinia'
import { isMiniProgramEnv } from '../../core/utils/env'
import { wrapAsync } from '../../core/utils/error'
import { PlayerNetworkMonitor } from './services/network-monitor'
import { PlayerContextManager } from './services/player-context-manager'
import { PlayerController } from './services/player-controller'
import { QualityManager } from './services/quality-manager'
import { decidePlayerType } from './services/source-selector'
import { usePlayerStore } from './store'
import { PlayerStatus, PlayerType } from './types'
import { usePlayerRetry } from './usePlayerRetry'

/**
 * 创建播放器错误对象
 */
function createPlayerError(
  err: unknown,
  code: string,
  context?: Record<string, any>,
): PlayerError {
  return {
    code,
    errMsg: err instanceof Error ? err.message : '操作失败',
    fatal: false,
    context,
  }
}

// ============================================
// 从 services/ 导入的工具函数
// ============================================
// - selectPlaySource: from './services/source-selector'
// - retryWithBackoff: 使用 PlayerRetryHandler.retry()
// - shouldAttemptDowngrade: 使用 PlayerRetryHandler.shouldAttemptDowngrade()

/**
 * usePlayer Hook 返回值
 *
 * @description
 * v0.2.0 更新：扩展 BasePlayerHookReturn，消除跨文件重复代码
 * v0.3.0 更新：移除播放器层时长统计，统一由页面观看进度链路负责
 * v3.0.0 更新：移除推流重试期相关属性，简化重试状态管理
 */
export interface UsePlayerReturn extends BasePlayerHookReturn {
  // ==================== 额外状态 ====================
  /** 播放模式 */
  playMode: Ref<PlayMode>
  /** 重试状态（供 UI 判断是否正在重试） */
  isRetrying: Ref<boolean>
  /** 重试处理器实例 */
  retryHandler: import('./services/retry-handler').PlayerRetryHandler

  // ==================== 额外方法 ====================
  /** 设置播放模式（降级） */
  setPlayMode: (mode: PlayMode) => void
  /** 设置音量 */
  setVolume: (volume: number) => Promise<void>
  /** 设置静音 */
  setMute: (muted: boolean) => Promise<void>
  /** 全屏 */
  requestFullScreen: () => Promise<void>
  /** 退出全屏 */
  exitFullScreen: () => Promise<void>
  /** 重置 */
  reset: () => void

  // ==================== v2.0.0 新增方法 ====================
  /** 智能切换播放源（支持动态播放器类型切换） */
  switchPlaybackSource: (
    newUrl: string,
    options?: { autoPlay?: boolean },
  ) => Promise<{
    success: boolean
    playerTypeChanged: boolean
    oldType: 'live-player' | 'video'
    newType: 'live-player' | 'video'
  }>
  /** 强制切换播放器类型 */
  switchPlayerType: (targetType: PlayerType, url?: string) => Promise<void>
  /** 获取播放器上下文管理器 */
  getContextManager: () => PlayerContextManager

  // ==================== v3.0.0 新增方法 ====================
  /** 取消所有重试任务 */
  cancelAll: () => void
}

// ✅ 共享的 ContextManager 实例，确保 RoomPlayer 和 InternalLivePlayer 共享同一个播放器上下文
let sharedContextManager: PlayerContextManager | null = null

/**
 * usePlayer Hook
 *
 * @param options 配置选项
 * @returns UsePlayerReturn
 */
export function usePlayer(options?: {
  /** 是否启用重试 */
  enableRetry?: boolean
  /** 是否启用自动降级 */
  enableAutoDowngrade?: boolean
  /** 是否启用网络监听 */
  enableNetworkWatch?: boolean
}): UsePlayerReturn {
  // 🔧 防重复销毁标志位
  let isDestroyed = false
  const playerStore = usePlayerStore()

  // 优化：只对外部暴露的状态使用 storeToRefs
  // 内部使用直接访问 store，减少响应式依赖
  const {
    playerId,
    playerType,
    playState,
    isPlaying,
    playMode,
    playbackUrl,
    error,
    initialized: isInitialized,
  } = storeToRefs(playerStore)
  const isReady = isInitialized

  // 配置选项
  const enableRetry = options?.enableRetry !== false
  const enableAutoDowngrade = options?.enableAutoDowngrade !== false
  const enableNetworkWatch = options?.enableNetworkWatch !== false

  // ✅ v3.0.0：使用 usePlayerRetry hook（集成 loading 管理，移除推流重试期）
  const {
    retryHandler,
    isRetrying,
    resetAll: resetRetryAll,
    cancelAll: cancelRetryAll,
  } = usePlayerRetry()

  // ✅ 修复：使用共享的 ContextManager 实例
  // 如果实例不存在，则创建一个新的（通常是第一次调用时）
  if (!sharedContextManager) {
    sharedContextManager = new PlayerContextManager(playerStore as any)
  }
  const contextManager = sharedContextManager

  const networkMonitor = new PlayerNetworkMonitor()

  // 优化：直接使用 store.error，避免创建额外的响应式引用
  const controller = new PlayerController(
    contextManager.playerContext,
    playerStore,
    error,
  )

  const qualityManager = new QualityManager({
    playerStore,
    playerContext: contextManager.playerContext,
    pause: () => controller.pause(),
    play: () => controller.play(),
    seek: (time: number) => controller.seek(time),
  })

  // 从 contextManager 获取响应式状态
  const playerContext = contextManager.playerContext

  // ============================================================================
  // 网络监听与自动重连（使用 PlayerNetworkMonitor）
  // ============================================================================

  /**
   * 启动网络监听
   *
   * 优化：直接使用已解构的 isPlaying ref，避免创建新的 computed
   */
  function startNetworkWatch() {
    if (!enableNetworkWatch || networkMonitor.monitoring)
      return

    networkMonitor.start({
      isPlaying, // 直接使用已解构的 ref
      isInitialized,
      onPlay: () => controller.play().catch(err => console.warn('[usePlayer] 自动播放失败:', err)),
      onPause: () => controller.pause(),
      debug: false,
    })
  }

  /**
   * 停止网络监听
   */
  function stopNetworkWatch() {
    networkMonitor.stop()
  }

  /**
   * 初始化播放器
   */
  async function initialize(initOptions: PlayerInitOptions): Promise<void> {
    error.value = null

    try {
      await wrapAsync(
        async () => {
          // ✅ 预先确定播放器类型，避免初始化过程中类型变化导致组件重建
          // 规则：
          // - 小程序环境：根据 URL 格式判断 (live-player 或 video)
          // - 其他环境（H5/APP）：强制使用 video

          let finalPlayerType: PlayerType

          // ✅ 使用统一的环境检测方法（基于条件编译）
          const isMiniProgram = isMiniProgramEnv()

          if (isMiniProgram) {
            // 小程序环境：根据 URL 和配置判断
            finalPlayerType = decidePlayerType(
              initOptions.url,
              initOptions.mode || 'live',
              initOptions.enableLivePlayer !== false,
            )
            console.debug('[usePlayer] 小程序环境，使用判断结果:', finalPlayerType)
          }
          else {
            // H5 和 APP 环境：强制使用 video
            finalPlayerType = PlayerType.VIDEO
            console.debug('[usePlayer] 非小程序环境（H5/APP），强制使用 video 播放器')
          }

          // 强制指定最终类型，防止 contextManager 重新检测
          initOptions.playerType = finalPlayerType

          // 同步更新 store，确保类型一致性
          playerStore.setPlayerType(finalPlayerType)

          console.debug('[usePlayer] 播放器类型已确定:', {
            url: initOptions.url,
            playerType: finalPlayerType,
            mode: initOptions.mode,
            platform: isMiniProgram ? 'mini-program' : 'other',
          })

          // 1. 使用 ContextManager 初始化
          await contextManager.initialize(initOptions)
          playerStore.setInitialized(true)

          // Sync playerId to store
          playerStore.playerId = contextManager.playerId.value

          // 2. 启动网络监听
          startNetworkWatch()

          // 3. 自动播放（如果需要）
          console.log('[usePlayer] autoPlay 检查:', {
            autoPlay: initOptions.autoPlay,
            isInitialized: contextManager.isInitialized.value,
          })
          if (initOptions.autoPlay) {
            // ✅ 修复：在播放前检查初始化状态，防止组件已销毁导致"播放器未初始化"错误
            if (!contextManager.isInitialized.value) {
              console.warn('[usePlayer] 播放器已销毁或未初始化，跳过自动播放')
              return
            }
            console.log('[usePlayer] 开始自动播放...')
            await controller.play()
            console.log('[usePlayer] 自动播放完成')
          }
          else {
            playerStore.updatePlayState(PlayerStatus.PAUSED)
            console.log('[usePlayer] autoPlay=false，状态设置为 PAUSED')
          }
        },
        {
          module: 'usePlayer',
          method: 'initialize',
          code: 'INIT_FAILED',
          data: { url: initOptions.url, autoPlay: initOptions.autoPlay },
        },
      )
    }
    catch (err: unknown) {
      const playerError = createPlayerError(err, 'INIT_FAILED', {
        playerId: contextManager.playerId.value,
        playerType: playerStore.playerType || 'live-player',
      })

      error.value = playerError
      playerStore.setError(playerError)

      // 尝试重试
      if (enableRetry) {
        await retryInitialize(initOptions)
      }
      else {
        throw err
      }
    }
  }

  /**
   * 重试初始化
   */
  async function retryInitialize(initOptions: PlayerInitOptions): Promise<void> {
    try {
      await wrapAsync(
        async () => {
          await retryHandler.retry(async () => {
            if (!playerContext.value) {
              await contextManager.initialize(initOptions)
            }
            playerStore.updatePlayState(PlayerStatus.LOADING)

            if (initOptions.autoPlay) {
              await controller.play()
            }
          })
        },
        {
          module: 'usePlayer',
          method: 'retryInitialize',
          code: 'RETRY_INIT_FAILED',
        },
      )
    }
    catch (err) {
      // 尝试降级
      if (enableAutoDowngrade) {
        await attemptDowngrade(initOptions.url)
      }
      else {
        throw err
      }
    }
  }

  /**
   * 尝试降级到 Video
   */
  async function attemptDowngrade(playSrc: string): Promise<void> {
    const downgradeResult = retryHandler.shouldAttemptDowngrade({
      playSrc,
      error: {
        code: -1,
        message: error.value?.errMsg || '播放失败',
      },
      currentPlayerType: playerStore.playerType,
    })

    if (downgradeResult.shouldDowngrade && downgradeResult.newPlayerType) {
      console.debug('[usePlayer] 执行降级:', downgradeResult.reason)

      // 更新播放器类型
      playerStore.setPlayerType(downgradeResult.newPlayerType as PlayerType)

      // 使用 contextManager 更新上下文
      contextManager.updatePlayerContext(downgradeResult.newPlayerType as PlayerType)
      playerStore.updatePlayState(PlayerStatus.PAUSED)

      // 尝试播放
      try {
        await controller.play()
      }
      catch (err) {
        console.error('[usePlayer] 降级后播放仍然失败:', err)
        throw err
      }
    }
  }

  /**
   * 播放
   */
  async function play(): Promise<void> {
    return controller.play()
  }

  /**
   * 暂停
   */
  const pause = (): void => {
    controller.pause()
  }

  /**
   * 停止
   */
  const stop = (): void => {
    controller.stop()
  }

  /**
   * 跳转
   */
  async function seek(time: number): Promise<void> {
    return controller.seek(time)
  }

  /**
   * 设置播放模式（降级）
   */
  function setPlayMode(mode: PlayMode): void {
    playerStore.updatePlayMode(mode)
  }

  /**
   * 设置音量
   */
  async function setVolume(volume: number): Promise<void> {
    return controller.setVolume(volume)
  }

  /**
   * 设置静音
   */
  async function setMute(muted: boolean): Promise<void> {
    return controller.setMute(muted)
  }

  /**
   * 全屏
   */
  async function requestFullScreen(): Promise<void> {
    return controller.requestFullScreen()
  }

  /**
   * 退出全屏
   */
  async function exitFullScreen(): Promise<void> {
    return controller.exitFullScreen()
  }

  /**
   * 重置
   */
  const reset = (): void => {
    stopNetworkWatch()

    controller.exitFullScreen().catch((err) => {
      console.debug('[usePlayer] 退出全屏失败（已忽略）:', err)
    })

    contextManager.reset()
    error.value = null
    console.debug('[usePlayer] 播放器已重置')
  }

  /**
   * 销毁播放器
   */
  const destroy = (): void => {
    // 🔧 防止重复销毁
    if (isDestroyed) {
      console.debug('[usePlayer] 播放器已销毁，跳过')
      return
    }

    isDestroyed = true
    stopNetworkWatch()

    if (playerContext.value) {
      controller.exitFullScreen().catch((err) => {
        console.debug('[usePlayer] 销毁前退出全屏失败（已忽略）:', err)
      })
      // 停止播放（使用安全执行，避免抛出错误）
      stop()
    }

    contextManager.destroy()
    console.debug('[usePlayer] 播放器已销毁')
  }

  /**
   * 重试播放
   */
  async function retry(): Promise<void> {
    if (!playerContext.value) {
      console.warn('[usePlayer] 播放器未初始化，无法重试')
      return
    }

    console.debug('[usePlayer] 重试播放')
    error.value = null

    try {
      await play()
    }
    catch (err) {
      console.error('[usePlayer] 重试失败:', err)
      throw err
    }
  }

  // ========================================================================
  // ✨ 优化: 播放器快速切换机制
  // ========================================================================

  /**
   * 快速切换播放源
   *
   * @description
   * 复用已预热的播放器实例，直接更新播放地址并开始播放，
   * 避免销毁重建的开销。如果播放器未预热，降级到普通初始化。
   *
   * @version 0.2.0
   * @date 2026-03-03
   *
   * @param url 新的播放地址
   * @param autoPlay 是否自动播放，默认 true
   *
   * @example
   * ```ts
   * // 切换房间时使用
   * await player.quickSwitch(newRoomUrl)
   * ```
   */
  async function quickSwitch(url: string, autoPlay = true): Promise<void> {
    // 如果播放器未预热或未初始化，降级到普通初始化
    if (!playerContext.value) {
      console.debug('[usePlayer] 播放器未预热，降级到普通初始化')
      return initialize({
        id: `stream-${Date.now()}`,
        url,
        autoPlay,
      })
    }

    try {
      // 1. 停止当前播放
      await controller.stop()

      // 2. 更新播放地址
      playerStore.updatePlaybackUrl(url)

      // 3. 等待 DOM 更新
      await new Promise(resolve => setTimeout(resolve, 50))

      // 4. 开始播放
      if (autoPlay) {
        await controller.play()
      }

      console.debug('[usePlayer] 快速切换完成')
    }
    catch (err) {
      console.error('[usePlayer] 快速切换失败，降级到重建:', err)
      // 降级到完整重建
      return initialize({
        id: `stream-${Date.now()}`,
        url,
        autoPlay,
      })
    }
  }

  // ========================================================================
  // ✨ v2.0.0: 运行时动态切换播放器类型
  // ========================================================================

  /**
   * 切换播放源（支持动态播放器类型切换）
   *
   * @description
   * v2.0.0 增强：自动检测新 URL 格式，必要时切换播放器类型
   *
   * @param newUrl 新的播放地址
   * @param options 切换选项
   * @returns 切换结果
   *
   * @example
   * ```ts
   * // 切换到 HLS 清晰度
   * const result = await player.switchPlaybackSource('https://example.com/live.m3u8')
   * if (result.playerTypeChanged) {
   *   console.log('播放器类型已切换:', result.oldType, '->', result.newType)
   * }
   * ```
   */
  async function switchPlaybackSource(
    newUrl: string,
  ): Promise<{
    success: boolean
    playerTypeChanged: boolean
    oldType: 'live-player' | 'video'
    newType: 'live-player' | 'video'
  }> {
    try {
      const oldType = playerType.value

      // 1. 检测是否需要切换播放器类型
      const needsSwitch = contextManager.shouldSwitchPlayerType(newUrl)

      if (needsSwitch) {
        // 2. 切换播放器类型
        const newType = await contextManager.switchPlayerType(newUrl)

        console.debug('[usePlayer] 播放器类型已切换:', {
          oldType,
          newType,
          url: newUrl,
        })

        // 3. 播放器组件会自动重建（通过 playerKey 变化）
        // 外部（RoomPlayer）会监听 playerType 变化并重建组件

        return {
          success: true,
          playerTypeChanged: true,
          oldType,
          newType,
        }
      }
      else {
        // 4. 仅更新播放地址
        playerStore.updatePlaybackUrl(newUrl)

        console.debug('[usePlayer] 播放地址已更新（播放器类型不变）:', {
          playerType: oldType,
          url: newUrl,
        })

        return {
          success: true,
          playerTypeChanged: false,
          oldType,
          newType: oldType,
        }
      }
    }
    catch (err: unknown) {
      console.error('[usePlayer] 切换播放源失败:', err)

      return {
        success: false,
        playerTypeChanged: false,
        oldType: playerType.value,
        newType: playerType.value,
      }
    }
  }

  /**
   * 切换到指定播放器类型（强制切换）
   *
   * @description
   * 用于外部强制切换播放器类型（如降级场景）
   *
   * @param targetType 播放器类型
   * @param url 新的播放地址（可选，默认使用当前地址）
   *
   * @example
   * ```ts
   * // 强制切换到 video 播放器
   * await player.switchPlayerType(PlayerType.VIDEO)
   *
   * // 切换并更新播放地址
   * await player.switchPlayerType(PlayerType.LIVE_PLAYER, 'https://example.com/live.flv')
   * ```
   */
  async function switchPlayerType(
    targetType: PlayerType,
    url?: string,
  ): Promise<void> {
    const targetUrl = url || playbackUrl.value

    if (!targetUrl) {
      throw new Error('[usePlayer] 切换播放器类型失败：未提供播放地址')
    }

    // 强制切换到指定类型
    contextManager.playerType.value = targetType as 'live-player' | 'video'
    playerStore.setPlayerType(targetType)

    // 更新播放地址
    if (url) {
      playerStore.updatePlaybackUrl(url)
    }

    // 重建播放器上下文
    contextManager.updatePlayerContext(targetType)

    console.debug('[usePlayer] 播放器类型已强制切换:', {
      playerType: targetType,
      url: targetUrl,
    })
  }

  /**
   * 获取播放器上下文管理器
   *
   * @description
   * 用于外部访问 ContextManager 实例
   */
  function getContextManager(): PlayerContextManager {
    return contextManager
  }

  return {
    // 状态
    playerId,
    playerType,
    playState,
    isReady,
    isPlaying,
    isInitialized,
    playMode,
    playbackUrl,
    error,
    // ✅ v3.0.0：重试状态（移除推流重试期）
    isRetrying,
    retryHandler,

    // 方法
    initialize,
    play,
    pause,
    stop,
    seek,
    setPlayMode,
    setVolume,
    setMute,
    requestFullScreen,
    exitFullScreen,
    retry,
    reset,
    destroy,
    quickSwitch, // ✨ 新增: 快速切换方法
    switchPlaybackSource, // ✨ v2.0.0: 智能切换播放源（支持动态播放器类型）
    switchPlayerType, // ✨ v2.0.0: 强制切换播放器类型
    getContextManager, // ✨ v2.0.0: 获取 ContextManager 实例
    // ✅ v3.0.0：取消所有重试
    cancelAll: cancelRetryAll,
  }
}
