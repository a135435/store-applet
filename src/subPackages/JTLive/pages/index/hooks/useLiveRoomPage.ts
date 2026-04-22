/**
 * @module pages/index/hooks/useLiveRoomPage
 * @description 直播页面级组合 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 页面级编排层，负责拼装三类页面级能力：
 * 1. 初始化总控（useLiveInit）：媒体源加载、IM 连接、观看进度
 * 2. 房间特性装配（useLiveRoomFeatures）：红包、优惠券、商品、完播奖励
 * 3. UI 状态管理（useLiveRoomUI）：播放器状态、评论输入、状态展示
 * 4. 错误辅助（usePlayerRetry）：错误去抖、致命错误追踪
 *
 * @features
 * - 播放进度恢复：录播课程自动跳转到上次观看位置
 * - 无感回放切换：直播流结束/断流时自动切换到回放源
 * - 错误兜底：播放器错误时尝试回放接管，避免停留在错误态
 * - 循环模式处理：直播循环模式下特殊处理进度计算
 * - 页面会话管理：页面隐藏/显示时的播放器暂停/恢复
 * - 错误去抖动：防止重复 Toast
 * - 致命错误追踪：连续致命错误自动停止播放器
 * - 播放器恢复依赖 BasePlayer 的 HLS/FLV 原生机制
 *
 * @example
 * ```typescript
 * const page = useLiveRoomPage()
 * provideLiveRoomPageContext(page)
 * ```
 */

import { computed, nextTick, ref, watch } from 'vue'
import { PlayerType } from '@/subPackages/JTLive/modules/player/types'
import { resolvePlayerType, isTrueLiveMode } from '@/subPackages/JTLive/modules/player/utils/resolvePlayerType'
import { usePlayerRetry } from '@/subPackages/JTLive/modules/player/usePlayerRetry'
import { usePlayerErrorHandler } from '@/subPackages/JTLive/modules/player/usePlayerErrorHandler'
import { isMiniProgramEnv } from '@/subPackages/JTLive/core/utils/env'
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import { useLiveInit } from './useLiveInit'
import { useLiveRoomFeatures } from './useLiveRoomFeatures'
import { useLiveRoomPageSession } from './useLiveRoomPageSession'
import { useLiveRoomUI } from './useLiveRoomUI'
import { usePlayerStore } from '@/subPackages/JTLive/modules/player/store'
import { PlayerStatus } from '@/subPackages/JTLive/modules/player/types'
import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry'
import { PlatformAdapter } from '@/subPackages/JTLive/core/adapters/platform-adapter'

/**
 * 播放地址转换：FLV → M3U8
 * @description 小程序 live-player 不支持 FLV，需转换为 M3U8
 */
function normalizePlaybackSrc(src: string): string {
  if (!src) return src
  return src.replace(/\.flv(?=([?#]|$))/i, '.m3u8')
}

export function useLiveRoomPage() {
  // ✅ 时间校准工具（用于录播/伪直播进度同步和直播时间校准）
  const { getDateAfterCalibration } = useLocalTimeCalibration()

  const {
    initStatus,
    errorMessage,
    liveInfo,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    courseStatus,
    businessMessage,
    isCourseEnded,
    switchToLivePlayback,
    initialize,
    cleanup,
    sendComment,
    onlineCount,
    watchedSeconds,
    isMediaCompleted,
    flushWatchSession,
    playerBridge,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    markCourseEnded,
    handlePlayerTimeUpdate,
    pauseForPageHide,
    resumeForPageShow,
    handlePlayerErrorForWatchSession,
    handlePlayerRetrySuccessForWatchSession,
  } = useLiveInit()

  const features = useLiveRoomFeatures({
    courseStatus,
    isCourseEnded,
    watchedSeconds,
    isMediaCompleted,
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    flushWatchProgress: flushWatchSession,
    sendComment,
  })

  // ============================================
  // ✅ UI 状态管理（需要先初始化，供 errorHandler 使用）
  // ============================================

  const ui = useLiveRoomUI({
    courseStatus,
    isCourseEnded,
    businessMessage,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    sendComment,
    handlePlayerPlay,
    handlePlayerPause,
    handlePlayerEnded,
    handlePlayerTimeUpdate,
  })

  // ============================================
  // ✅ 播放器错误辅助（手动重试改进）
  // ============================================

  // ✅ 播放器 Store（用于刷新时更新播放地址）
  const playerStore = usePlayerStore()

  // ✅ 播放器错误辅助 Hook
  // - ErrorDebouncer：错误去抖（3秒内相同错误不重复显示）
  // - FatalErrorTracker：连续致命错误追踪
  // 注意：scheduleRetry 功能未使用，仅保留去抖和追踪功能
  const playerRetry = usePlayerRetry()

  // ✅ 错误处理器
  const errorHandler = usePlayerErrorHandler({
    isInConfirmPeriod: computed(() => false), // 当前项目未使用推流结束确认期
    // 注意：onShowError 已移除，由 handleError 根据策略自行处理 UI
  })

  // ✅ 播放器组件重建 key（刷新按钮点击时更新，触发 BasePlayer 组件重新挂载）
  const playerKey = ref(0)

  // ✅ 重试计数器（用于 URL 缓存清除，借鉴 RoomPlayer）
  // 每次手动刷新时增加，生成带唯一时间戳的 URL 强制清除播放器缓存
  const retryKey = ref(0)

  // ✅ 带缓存清除参数的播放地址（借鉴 RoomPlayer）
  // 仅在重试时（retryKey > 0）追加 `_t=${Date.now()}&_retry=N` 参数
  const effectivePlaybackUrl = computed(() => {
    // 优先使用 playerStore 中的地址（刷新时已更新），其次使用课程详情中的原始地址
    const rawUrl = playerStore.playbackUrl || liveCourseDetailReactive.mediaSrc || ''
    if (!rawUrl) return ''

    // 仅在重试时（retryKey > 0）追加缓存清除参数
    if (retryKey.value > 0) {
      const separator = rawUrl.includes('?') ? '&' : '?'
      // 使用时间戳确保每次重试都是唯一 URL，强制清除播放器缓存
      return `${rawUrl}${separator}_t=${Date.now()}&_retry=${retryKey.value}`
    }

    return rawUrl
  })

  // ✅ 最后一次播放活跃时间（用于验证播放状态）- 借鉴 livecore-lite
  const lastActiveTime = ref(0)

  // ✅ 播放器刷新状态（防止重复点击）
  const isRefreshingPlayer = ref(false)
  // ✅ 最近一次播放器错误时间（用于判断刷新后是否有新错误）
  const lastPlaybackErrorAt = ref(0)
  // ✅ 错误弹窗已显示标志（显示后忽略后续错误，避免级联触发）
  const hasErrorOverlayShown = ref(false)

  function hasRecentPlaybackSignal(windowMs = 5000): boolean {
    if (lastActiveTime.value <= 0) {
      return false
    }
    return Date.now() - lastActiveTime.value <= windowMs
  }

  function hideLoading(): void {
    PlatformAdapter.hideLoading()
  }

  /**
   * 显示错误弹层并暂停播放器
   *
   * @description
   * 核心修复：显示错误弹窗时，同时暂停播放器，防止播放器继续运行并触发级联错误。
   *
   * 流程：
   * 1. 设置错误弹窗已显示标志（忽略后续错误）
   * 2. 检查播放器状态（避免 play/pause 冲突）
   * 3. 仅在 PLAYING 状态下暂停播放器
   * 4. 显示错误弹层
   */
  async function showErrorOverlayAndPausePlayer(): Promise<void> {
    // ⭐ 1. 设置错误弹窗已显示标志（后续错误将被忽略）
    hasErrorOverlayShown.value = true

    // ⭐ 2. 检查播放器状态（避免 play/pause 冲突）
    // 仅在 PLAYING 状态下暂停，LOADING/IDLE/ERROR/PAUSED 状态无需暂停
    const currentPlayState = playerStore.playState
    const shouldPause = currentPlayState === PlayerStatus.PLAYING

    console.debug('[useLiveRoomPage] 显示错误弹层前检查播放器状态:', {
      playState: currentPlayState,
      shouldPause,
    })

    // ⭐ 3. 仅在 PLAYING 状态下暂停播放器（停止播放，防止级联错误）
    if (shouldPause) {
      try {
        await playerBridge.pause()
        console.debug('[useLiveRoomPage] 播放器已暂停（错误弹层显示前）')
      }
      catch (err) {
        // 捕获 AbortError（play 被中断），这是预期行为，不需要警告
        const errMsg = String(err)
        if (errMsg.includes('AbortError') || errMsg.includes('interrupted')) {
          console.debug('[useLiveRoomPage] play 被中断，忽略:', errMsg)
        }
        else {
          console.warn('[useLiveRoomPage] 暂停播放器失败:', err)
        }
        // 即使暂停失败，也继续显示错误弹层
      }
    }

    // ⭐ 4. 显示错误弹层
    ui.showPlayerError()
  }

  // ✅ waitForPlayback 验证器（借鉴 livecore-lite + RoomPlayer）
  // 等待播放状态变为 PLAYING，验证播放是否真正成功
  // ⭐ 改进：双重验证（timeupdate + PLAYING）+ URL 加载验证 + 稳定期检查
  function waitForPlayback(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const startCheckTime = Date.now()
      const VALIDATOR_TIMEOUT = 8000 // ⭐ 8秒超时
      const isMpEnv = isMiniProgramEnv()

      // ⭐ 记录验证开始时的状态（借鉴 RoomPlayer）
      const initialRetryKey = retryKey.value

      console.debug('[useLiveRoomPage] 开始验证播放状态...', {
        retryKey: initialRetryKey,
        effectiveUrlPreview: effectivePlaybackUrl.value?.substring(0, 50),
      })

      // 使用全局定时器注册表
      const timer = globalTimerRegistry.setInterval(
        TimerNamespace.PLAYER,
        () => {
          const now = Date.now()
          const elapsed = now - startCheckTime

          // ⭐ 借鉴 RoomPlayer：双重验证条件
          // 1. 检查 timeupdate（播放时间更新）
          const hasTimeUpdate = lastActiveTime.value > startCheckTime

          // 2. 检查播放状态是否为 PLAYING
          const isPlayingState = playerStore.playState === PlayerStatus.PLAYING

          // ⭐ 检查 URL 是否正确加载（带缓存参数，仅在重试时验证）
          const urlLoaded = retryKey.value > 0
            ? playerStore.playbackUrl === effectivePlaybackUrl.value || playerStore.playbackUrl.includes('_retry=')
            : true // 非重试时不验证 URL

          // ⭐ 综合判断：timeupdate + PLAYING 状态 + URL 正确加载
          if (hasTimeUpdate && isPlayingState && urlLoaded) {
            console.debug('[useLiveRoomPage] ✅ 验证成功（双重验证通过）:', {
              reason: 'timeupdate + PLAYING + urlLoaded',
              hasTimeUpdate,
              isPlayingState,
              urlLoaded,
              playState: playerStore.playState,
              elapsed: `${Math.floor(elapsed / 1000)}秒`,
            })
            globalTimerRegistry.clearInterval(timer)
            resolve()
            return
          }

          // ⭐ PLAYING 但无 timeupdate：继续等待（可能正在缓冲）
          if (isPlayingState && !hasTimeUpdate) {
            console.debug('[useLiveRoomPage] waitForPlayback: PLAYING without timeupdate, keep waiting', {
              elapsed: `${Math.floor(elapsed / 1000)}秒`,
              playState: playerStore.playState,
            })
          }

          // ⭐ 超时处理
          if (elapsed > VALIDATOR_TIMEOUT) {
            const hasNewErrorInWindow = lastPlaybackErrorAt.value > startCheckTime

            // 小程序兜底：PLAYING 且本轮刷新后未出现新错误，判定成功
            if (isMpEnv && isPlayingState && !hasNewErrorInWindow) {
              globalTimerRegistry.clearInterval(timer)
              console.warn('[useLiveRoomPage] waitForPlayback timeout fallback: MP PLAYING without new errors')
              resolve()
              return
            }

            globalTimerRegistry.clearInterval(timer)
            console.warn('[useLiveRoomPage] ❌ 验证超时:', {
              hasTimeUpdate,
              isPlayingState,
              urlLoaded,
              hasNewErrorInWindow,
              elapsed: `${Math.floor(elapsed / 1000)}秒`,
            })
            reject(new Error('播放验证超时'))
          }
        },
        200, // 200ms 检查间隔
        'waitForPlayback',
      )
    })
  }

  const pendingResumeSeekSeconds = ref(0)
  const appliedResumeSeekKey = ref('')

  // ============================================
  // ✅ 循环模式进度同步逻辑（录播/伪直播 + 直播回放循环播放）
  // ============================================

  /**
   * 辅助函数：将日期字符串转换为时间戳（兼容多种格式）
   */
  function toTimestamp(dateTimeString: string): number {
    if (!dateTimeString) return 0
    // 尝试 ISO 格式解析
    let isoString = dateTimeString.replace(' ', 'T')
    if (!isoString.includes('.') && !isoString.includes('Z') && !isoString.includes('+')) {
      isoString += '.000+08:00'
    }
    const timestamp = new Date(isoString).getTime()
    // 如果解析失败，尝试直接解析
    if (Number.isNaN(timestamp)) {
      return new Date(dateTimeString).getTime() || 0
    }
    return timestamp
  }

  /**
   * 判断当前时间是否在第一段播放周期
   *
   * @description
   * - 第一段：当前时间 < (课程开始时间 + 视频时长)
   * - 后续段：当前时间 >= (课程开始时间 + 视频时长)
   *
   * @returns true = 第一段（按时间同步），false = 后续段（从进度恢复）
   */
  function isInFirstChunk(): boolean {
    if (!liveRoomConfigReactive.isStreamCycleMode) {
      return true // 非循环模式，始终视为第一段
    }

    const playStartTime = liveCourseDetailReactive.playStartTime
    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))

    if (!playStartTime || duration <= 0) {
      return true
    }

    const nowTimestamp = getDateAfterCalibration().getTime()
    const startTimestamp = toTimestamp(playStartTime)
    const firstChunkEndTime = startTimestamp + (duration * 1000)

    return nowTimestamp < firstChunkEndTime
  }

  /**
   * 根据时间同步播放进度（页面恢复专用）
   *
   * @description
   * 此函数主要用于 iOS Safari 场景下的进度同步：
   * - iOS Safari 在页面切换时会自动暂停视频
   * - 返回页面时需要重新同步进度到当前时间点
   *
   * @remarks
   * - 初始化时的进度恢复由 resolvePlayerResumeSeconds 统一处理
   * - 此函数仅在页面恢复等特殊场景下调用
   * - 仅处理第一段（时间同步），后续段已在初始化时处理
   */
  async function syncProgressByDate(): Promise<void> {
    if (!liveRoomConfigReactive.isStreamCycleMode) {
      return // 非循环模式，不处理
    }

    if (!isInFirstChunk()) {
      // 后续段：进度恢复已在初始化时处理
      return
    }

    // 第一段：按时间同步进度
    const playStartTime = liveCourseDetailReactive.playStartTime
    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))

    if (!playStartTime || duration <= 0) {
      return
    }

    const nowTimestamp = getDateAfterCalibration().getTime()
    const startTimestamp = toTimestamp(playStartTime)
    const progressSeconds = Math.floor((nowTimestamp - startTimestamp) / 1000)

    // 边界检查
    if (progressSeconds < 0 || progressSeconds >= duration) {
      return
    }

    console.debug('[useLiveRoomPage] 页面恢复进度同步:', {
      progressSeconds,
      duration,
      timeSinceStart: `${Math.floor((nowTimestamp - startTimestamp) / 1000)}s`,
    })

    try {
      await playerBridge.seek(progressSeconds)
    } catch (error) {
      console.warn('[useLiveRoomPage] 进度同步失败:', error)
    }
  }

  /**
   * 计算录播课程的续播起始秒数
   *
   * @description
   * - 第一段（isInFirstChunk）：从课程开始时间计算进度
   * - 后续段：
   *   - 循环模式：使用 watchSec % duration
   *   - 普通模式：使用 lastPosition 或 watchSec
   * - 避免跳转到视频末尾（距离结束 1 秒内时回退）
   */
  function resolvePlayerResumeSeconds() {
    if (liveCourseDetailReactive.playType !== 0) {
      return 0
    }

    const duration = Math.max(0, Number(liveCourseDetailReactive.duration || 0))
    const playStartTime = liveCourseDetailReactive.playStartTime

    // ✅ 循环模式第一段：从课程开始时间计算进度（录播/伪直播专属，直播回放 playType=1 不走此分支）
    if (liveRoomConfigReactive.isStreamCycleMode && isInFirstChunk() && playStartTime && duration > 0) {
      const nowTimestamp = getDateAfterCalibration().getTime()
      const startTimestamp = toTimestamp(playStartTime)
      const progressSeconds = Math.floor((nowTimestamp - startTimestamp) / 1000)

      // 边界检查：进度在有效范围内
      if (progressSeconds > 0 && progressSeconds < duration) {
        // 避免跳转到视频末尾
        if (duration - progressSeconds <= 1) {
          return Math.max(duration - 1, 0)
        }
        return Math.min(progressSeconds, duration - 1)
      }
    }

    // ✅ 后续段或非循环模式：从上次观看进度恢复
    const lastPosition = Math.max(0, Math.floor(Number(liveCourseDetailReactive.lastPosition || 0)))
    const watchSec = Math.max(0, Math.floor(Number(liveCourseDetailReactive.watchSec || 0)))

    let resumeSeconds = lastPosition

    if (duration > 0 && watchSec > 0) {
      const progressFromWatchSec = watchSec % duration
      resumeSeconds = liveRoomConfigReactive.isStreamCycleMode
        ? progressFromWatchSec
        : Math.max(lastPosition, progressFromWatchSec)
    }

    if (duration > 0) {
      if (duration - resumeSeconds <= 1) {
        return Math.max(duration - 1, 0)
      }

      return Math.min(resumeSeconds, duration - 1)
    }

    return resumeSeconds
  }

  const playerSourceKey = computed(() => {
    return [
      liveCourseDetailReactive.mediaSrc,
      liveCourseDetailReactive.videoCode,
      liveCourseDetailReactive.playType,
      liveRoomConfigReactive.isStreamCycleMode, // ✅ 新增：包含循环模式状态
    ].join('::')
  })

  /**
   * 播放器类型（使用共享判断函数）
   *
   * @description
   * 统一使用 resolvePlayerType 共享函数判断播放器类型。
   * 所有场景都使用 VIDEO 组件，因为 BasePlayer 会将 FLV 转换为 M3U8。
   *
   * @see resolvePlayerType
   */
  const resolvedPlayerType = computed(() => {
    return resolvePlayerType({
      mediaSrc: liveCourseDetailReactive.mediaSrc,
      playType: liveCourseDetailReactive.playType,
      isStreamCycleMode: liveRoomConfigReactive.isStreamCycleMode,
    })
  })

  /**
   * 是否为真直播模式（使用共享判断函数）
   *
   * @description
   * 真直播模式下：
   * - 进度由 tick() 主定时器驱动
   * - handleTimeUpdate 跳过处理
   * - 播放器强制自动播放
   *
   * @see isTrueLiveMode
   */
  const isLiveMode = computed(() => {
    return isTrueLiveMode(liveCourseDetailReactive.playType, liveRoomConfigReactive.isStreamCycleMode)
  })

  const enableProgressGesture = computed(() => {
    return liveCourseDetailReactive.hasLivePlayback !== 1 && !liveRoomConfigReactive.isStreamCycleMode
  })

  const playerInitialTime = computed(() => pendingResumeSeekSeconds.value)

  // ✅ 循环播放配置（录播/伪直播、直播回放均使用 isStreamCycleMode）
  const playerLoop = computed(() => liveRoomConfigReactive.isStreamCycleMode)

  watch(
    playerSourceKey,
    () => {
      pendingResumeSeekSeconds.value = resolvePlayerResumeSeconds()
      appliedResumeSeekKey.value = ''
    },
    { immediate: true },
  )

  /**
   * 尝试应用续播跳转
   * - 仅在 loadedMetadata/canPlay 时触发
   * - 使用 sourceKey + resumeSeconds 双重校验避免重复跳转
   */
  function tryApplyResumeSeek() {
    const resumeSeconds = pendingResumeSeekSeconds.value
    if (resumeSeconds <= 0) {
      return
    }

    const resumeKey = `${playerSourceKey.value}::${resumeSeconds}`
    if (appliedResumeSeekKey.value === resumeKey) {
      return
    }

    playerBridge.seek(resumeSeconds)
      .then(() => {
        appliedResumeSeekKey.value = resumeKey
      })
      .catch((error) => {
        console.warn('[useLiveRoomPage] 恢复播放进度失败:', error)
      })
  }

  /**
   * 播放结束事件处理
   * - 直播流结束时优先尝试无感切到回放
   * - 回放接管失败时才进入页面结束态
   */
  function handleEnded() {
    // 直播流自然结束时，优先尝试无感切到回放，其次才进入页面结束态。
    if (switchToLivePlayback()) {
      return
    }

    ui.handleEnded()
    features.handleAnswerPlaybackEnded()
  }

  /**
   * 播放器状态变化事件处理
   * - 状态码 2004（直播结束/断流）优先尝试回放接管
   */
  function handleStateChange(event: any) {
    const code = event?.detail?.code

    // 2004（直播结束）和 2006（连接断开）都是直播断流信号，优先尝试无感切到回放。
    if ((code === 2004 || code === 2006) && switchToLivePlayback()) {
      return
    }

    ui.handleStateChange(event)

    // 2007/2008 表示播放恢复，无需特殊处理

    if (code === 2004) {
      features.handleAnswerPlaybackEnded()
    }
  }

  function handleTimeUpdate(event: any) {
    // 记录最后一次活跃时间，用于验证播放状态
    lastActiveTime.value = Date.now()

    // ✅ 真直播模式跳过后续 timeupdate 事件处理（由 tick() 主定时器驱动）
    // 避免 250ms 高频调用对性能的影响
    if (isLiveMode.value) {
      return
    }

    ui.handleTimeUpdate(event)
    const currentTime = Number(event?.detail?.currentTime || event?.currentTime || 0)
    features.handlePlaybackWarmup(currentTime)
  }

  function handlePlay() {
    // 记录真实播放信号：video 的 play 或 live-player 2007/2008 桥接都会走到这里
    lastActiveTime.value = Date.now()
    ui.handlePlay()
  }

  function handleLoadedMetadata() {
    tryApplyResumeSeek()
  }

  function handleCanPlay() {
    tryApplyResumeSeek()
    // ✅ 进度恢复逻辑已在 resolvePlayerResumeSeconds 中统一处理
  }

  /**
   * 播放器错误处理（统一入口）
   *
   * @description
   * 错误处理流程：
   * 1. 检查错误弹窗是否已显示（防止级联触发）
   * 2. 检查播放器是否已因致命错误而停止
   * 3. 使用 errorDebouncer 去抖（防止重复处理）
   * 4. 使用 errorHandler 分类错误
   * 5. 根据分类结果执行相应处理：
   *    - IGNORE：跳过处理（播放器自动恢复）
   *    - SHIELD：跳过处理（推流期间预期错误）
   *    - RETRY：跳过处理（等待播放器原生恢复）
   *    - FORCE_RELOAD：显示错误弹层（用户手动刷新）
   *    - FATAL：显示错误弹层（不可恢复）
   *
   * @param error - 错误对象
   */
  function handleError(error: any) {
    lastPlaybackErrorAt.value = Date.now()

    // 1. 检查错误弹窗是否已显示（已显示则忽略后续错误，防止级联触发）
    if (hasErrorOverlayShown.value) {
      console.debug('[useLiveRoomPage] 错误弹窗已显示，忽略后续错误:', error.errMsg || error.message)
      return
    }

    // 2. 检查播放器是否已因致命错误而停止
    if (playerRetry.fatalErrorTracker.getIsStopped()) {
      console.debug('[useLiveRoomPage] 播放器已停止，忽略错误事件')
      return
    }

    // 3. 使用错误去抖动器防止重复处理
    if (!playerRetry.errorDebouncer.shouldShowError(error)) {
      console.debug('[useLiveRoomPage] 错误已去抖，跳过处理')
      return
    }

    // 4. 通知观看时长系统播放器错误
    handlePlayerErrorForWatchSession(error)

    // 5. 使用 errorHandler 分类错误
    const result = errorHandler.handleError(error)

    // 6. IGNORE 策略：跳过处理（播放器会自动恢复）
    if (result.strategy === errorHandler.ErrorHandlingStrategy.IGNORE) {
      console.debug('[useLiveRoomPage] 正常错误（IGNORE），跳过处理:', error.errMsg || error.message)
      return
    }

    // 7. SHIELD 策略：确认期内屏蔽，跳过处理
    if (result.strategy === errorHandler.ErrorHandlingStrategy.SHIELD) {
      console.debug('[useLiveRoomPage] 确认期屏蔽错误（SHIELD），跳过处理:', error.errMsg || error.message)
      return
    }

    // 8. RETRY 策略：等待播放器原生恢复，不显示任何 UI
    if (result.strategy === errorHandler.ErrorHandlingStrategy.RETRY) {
      console.debug('[useLiveRoomPage] 可重试错误（RETRY），等待原生恢复:', error.errMsg || error.message)
      return
    }

    // 9. FORCE_RELOAD 策略：显示错误弹层（用户手动刷新重建播放器）
    if (result.strategy === errorHandler.ErrorHandlingStrategy.FORCE_RELOAD) {
      console.warn('[useLiveRoomPage] 强制刷新错误（FORCE_RELOAD），显示错误弹层:', error.errMsg || error.message)
      showErrorOverlayAndPausePlayer()
      return
    }

    // 10. FATAL 策略：显示错误弹层（不可恢复）
    if (result.strategy === errorHandler.ErrorHandlingStrategy.FATAL) {
      console.warn('[useLiveRoomPage] 致命错误（FATAL），显示错误弹层:', result.userMessage)
      showErrorOverlayAndPausePlayer()
      return
    }
  }

  /**
   * 刷新播放器（错误 UI 刷新按钮回调）
   *
   * @description
   * 借鉴 livecore-lite 的 handleRetryPlay 设计：
   * 1. 隐藏错误 UI
   * 2. 重置所有状态
   * 3. 恢复播放地址（回放优先）
   * 4. 更新 playerKey 触发组件重建
   * 5. ⭐ 等待播放器初始化完成（轮询检查）
   * 6. ⭐ 显式调用 play() 开始播放
   */
  async function handleRefreshPlayer() {
    if (isRefreshingPlayer.value) {
      console.warn('[useLiveRoomPage] 刷新播放正在进行中，忽略重复点击')
      return
    }

    isRefreshingPlayer.value = true
    console.log('[useLiveRoomPage] 用户点击刷新按钮，重建播放器组件')
    PlatformAdapter.showLoading('正在重试...', true)
    const refreshStartAt = Date.now()

    // 1. 隐藏错误 UI（同时重置 playState 为 IDLE）
    ui.hidePlayerError()

    // ⭐ 重置所有状态
    playerRetry.resetAll()
    lastActiveTime.value = 0
    // 重置错误弹窗已显示标志（允许后续错误正常处理）
    hasErrorOverlayShown.value = false

    // 更新 retryKey，触发 URL 缓存清除
    retryKey.value += 1
    console.log('[useLiveRoomPage] retryKey 已更新:', retryKey.value, '，将生成带缓存清除参数的 URL')

    // ✅ 关键：重置 courseStatus 为 success，确保 BasePlayer 能渲染
    if (courseStatus.value !== CourseStatusEnum.success) {
      console.log('[useLiveRoomPage] courseStatus 当前:', courseStatus.value, '，重置为 success')
      courseStatus.value = CourseStatusEnum.success
    }

    // 2. 选择正确的播放地址（回放优先）
    let rawUrl = liveCourseDetailReactive.mediaSrc || ''
    if (liveCourseDetailReactive.playType === 1 && liveCourseDetailReactive.livePlaybackUrl) {
      rawUrl = liveCourseDetailReactive.livePlaybackUrl
      console.log('[useLiveRoomPage] 使用回放地址:', rawUrl)
    } else {
      console.log('[useLiveRoomPage] 使用直播地址:', rawUrl)
    }

    // 3. 转换 FLV 到 M3U8
    const normalizedUrl = normalizePlaybackSrc(rawUrl)

    // 4. ⭐ 使用 effectivePlaybackUrl（带缓存清除参数）
    // 注意：effectivePlaybackUrl 会自动在 URL 后追加 `_t=${Date.now()}&_retry=${retryKey.value}`
    const urlWithCacheClear = effectivePlaybackUrl.value || normalizedUrl
    console.log('[useLiveRoomPage] 播放地址（带缓存清除）:', urlWithCacheClear.substring(0, 80))

    // 更新 playerStore 播放地址和状态
    playerStore.updatePlaybackUrl(urlWithCacheClear)
    playerStore.updatePlayState(PlayerStatus.LOADING)

    // 5. ⭐ 更新 playerKey，触发 BasePlayer 组件重新挂载
    playerKey.value += 1
    console.log('[useLiveRoomPage] playerKey 已更新:', playerKey.value)

    // ⭐ 借鉴 livecore-lite：等待组件重新挂载
    await nextTick()
    await new Promise(resolve => setTimeout(resolve, 100))

    try {
      let attempt = 0
      // 注意：playerBridge 可能没有 isInitialized 属性，使用 playerStore 代替
      while (!playerStore.initialized && attempt < 10) {
        console.warn(`[useLiveRoomPage] 播放器未初始化，等待 (${attempt + 1}/10)...`)
        await new Promise(resolve => setTimeout(resolve, 200))
        attempt++
      }

      if (!playerStore.initialized) {
        console.error('[useLiveRoomPage] 播放器初始化超时')
        // ⭐ 初始化超时，尝试直接 play
      }

      // 6. ⭐ 显式调用 play() 开始播放
      await playerBridge.play()
      await waitForPlayback()

      // ⭐ 验证成功：重置 retryKey（下次重试重新计数）
      retryKey.value = 0
      console.log('[useLiveRoomPage] retryKey 已重置为 0')

      // ⭐ 通知观看时长系统恢复计时（确认状态 + 恢复 TRACKING）
      await handlePlayerRetrySuccessForWatchSession()

      hideLoading()
      console.log('[useLiveRoomPage] ✅ 刷新播放成功')
    }
    catch (err) {
      // 二次兜底：超时但收到过真实播放信号时，判定为恢复成功
      if (hasRecentPlaybackSignal()) {
        retryKey.value = 0 // 兜底成功也重置
        await handlePlayerRetrySuccessForWatchSession().catch(() => {})
        hideLoading()
        console.warn('[useLiveRoomPage] refresh timeout fallback: detected playback signal, treat as success')
        return
      }
      // 小程序兜底：PLAYING 且本轮刷新后未出现新错误，判定成功
      if (isMiniProgramEnv()
        && playerStore.playState === PlayerStatus.PLAYING
        && lastPlaybackErrorAt.value <= refreshStartAt) {
        retryKey.value = 0 // 兜底成功也重置
        await handlePlayerRetrySuccessForWatchSession().catch(() => {})
        hideLoading()
        console.warn('[useLiveRoomPage] refresh timeout fallback: MP PLAYING without new errors, treat as success')
        return
      }

      hideLoading()
      console.error('[useLiveRoomPage] 刷新播放失败:', err)
      ui.showPlayerError()
      // 如果播放失败，错误会在 handleError 中处理
    }
    finally {
      isRefreshingPlayer.value = false
    }
  }

  const pageSession = useLiveRoomPageSession({
    liveInfo,
    initialize,
    cleanup,
    onPageHide: () => {
      // ✅ 统一暂停所有活动倒计时（红包、完播奖励等）
      features.pauseAllCountdowns()
      // 暂停观看进度计时、记录暂离时间戳
      pauseForPageHide()
    },
    onPageShow: async () => {
      // 恢复观看进度、刷新课程状态、重启课程结束定时器、重连 IM
      await resumeForPageShow()
      // ✅ 恢复所有活动倒计时（基于最新 watchedSeconds 重建目标时间戳）
      await features.restoreAllActivities()
    },
  })

  return {
    initStatus,
    errorMessage,
    liveInfo,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    watchedSeconds,
    businessMessage,
    onlineCount,
    courseStatus,
    isCourseEnded,
    playerBridge,
    playerId: ui.playerId,
    playerKey, // ✅ 播放器组件重建 key（刷新按钮触发更新）
    effectivePlaybackUrl, // ⭐ 新增：带缓存清除参数的播放地址（借鉴 RoomPlayer）
    retryKey, // ⭐ 新增：重试计数器（供调试和 URL 缓存清除）
    playbackUrl: ui.playbackUrl,
    playerInitialTime,
    playerLoop,
    playerType: resolvedPlayerType, // ✅ 动态播放器类型（使用共享函数）
    isLiveMode, // ✅ 真直播模式判断（供外部使用）
    enableProgressGesture,
    // ✅ 循环模式进度同步相关方法（录播/伪直播进度恢复、页面恢复等场景）
    isInFirstChunk,
    syncProgressByDate,
    commentInput: ui.commentInput,
    showStatusView: ui.showStatusView,
    statusTitle: ui.statusTitle,
    showCommentPanel: ui.showCommentPanel,
    showMoreEntry: ui.showMoreEntry,
    showShareEntry: ui.showShareEntry,
    showDescEntry: ui.showDescEntry,
    descLabel: computed(() => liveCourseDetailReactive.shareName || '课程介绍'),
    descContent: computed(() => liveCourseDetailReactive.shareDesc || ''),
    commentMaxLength: ui.commentMaxLength,
    ...features,
    commentPlaceholder: ui.commentPlaceholder,
    commentDisabled: ui.commentDisabled,
    sendDisabled: ui.sendDisabled,
    updateCommentInput: ui.updateCommentInput,
    handleSendComment: ui.handleSendComment,
    handleRetry: pageSession.handleRetry,
    handlePlay,
    handlePause: ui.handlePause,
    handleWaiting: ui.handleWaiting,
    handleEnded,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleCanPlay,
    handleError,
    handleStateChange,
    // ✅ 播放器错误 UI 状态
    showPlayerErrorOverlay: ui.showPlayerErrorOverlay,
    playerErrorMessage: ui.playerErrorMessage,
    handleRefreshPlayer, // ✅ 刷新播放器（由 useLiveRoomPage 处理）
  }
}
