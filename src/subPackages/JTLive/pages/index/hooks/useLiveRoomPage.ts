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

import { computed, nextTick, onScopeDispose, ref, watch } from 'vue'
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

  // ✅ Recovery 模式状态（播放器非致命错误恢复中）
  // 当 IGNORE/RETRY 策略的错误发生时，进入 recovery 模式：
  // - 显示 loading 等待播放器自恢复
  // - 恢复后自动隐藏 loading
  // - 超时未恢复则升级为错误弹窗
  const isRecovering = ref(false)
  let recoveryTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null
  const RECOVERY_TIMEOUT_MS = 5000 // 5 秒未恢复则升级为错误弹窗（失败更快反馈）
  const RETRY_PLAYBACK_VALIDATE_TIMEOUT_MS = 4000 // 手动重试后，4 秒未成功播放则判定失败
  const IGNORE_STALL_GRACE_MS = 3000 // IGNORE 错误观察窗口：3 秒仍无播放信号则升级为恢复流程
  // ✅ 新增：IGNORE 错误持续无进展超时（从错误发生时起持续无进展超过此值则升级）
  const IGNORE_STALL_TIMEOUT_MS = 5000 // 5秒持续无进展则升级为 recovery

  let ignoreStallRecheckTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null
  // ✅ 新增：持续轮询检查定时器（用于 IGNORE 错误持续无进展检测）
  let stallCheckIntervalId: ReturnType<typeof globalTimerRegistry.setInterval> | null = null
  // ✅ 新增：错误发生时间锚点（用于判断"从错误发生时起持续无进展"）
  let errorOccurTime = 0

  // ✅ 干净源 URL（始终从课程详情获取，避免从 playerStore 获取已带参数的 URL）
  // 【问题修复】原 effectivePlaybackUrl 使用 playerStore.playbackUrl 作为源，
  // 刷新时会把带参数的 URL 写回 playerStore，下次重试时再追加参数导致重复
  //
  // 【优化】考虑回放地址优先：
  // - 直播回放已就绪（playType=1 && hasLivePlayback=1）时使用回放地址
  // - 其他场景使用 mediaSrc
  //
  // @see useLiveBootstrap.ts:824 - hasLivePlayback 由服务端返回计算
  // @see useLiveInit.ts:463 - 直播回放初始化判断 playType=1 && hasLivePlayback=1
  const rawSourceUrl = computed(() => {
    // 直播回放已就绪：服务端标记 hasLivePlayback=1 表示回放地址可用，优先使用回放源
    if (liveCourseDetailReactive.playType === 1
      && liveCourseDetailReactive.hasLivePlayback === 1
      && liveCourseDetailReactive.livePlaybackUrl) {
      return liveCourseDetailReactive.livePlaybackUrl
    }
    // 其他场景：使用 mediaSrc（直播流或录播地址）
    return liveCourseDetailReactive.mediaSrc || ''
  })

  // ✅ 带缓存清除参数的播放地址（改进版）
  // 仅在重试时（retryKey > 0）追加 `_t=${Date.now()}&_retry=N` 参数
  // 【修复】使用 rawSourceUrl 而非 playerStore.playbackUrl，确保每次都从干净源计算
  // 【优化】添加 FLV → M3U8 转换，确保传递给 BasePlayer 的地址格式正确
  const effectivePlaybackUrl = computed(() => {
    const rawUrl = rawSourceUrl.value // ← 使用干净源URL
    if (!rawUrl) return ''

    // FLV → M3U8 转换（小程序 video 组件不支持 FLV）
    const normalizedUrl = normalizePlaybackSrc(rawUrl)

    // 仅在重试时（retryKey > 0）追加缓存清除参数
    if (retryKey.value > 0) {
      const separator = normalizedUrl.includes('?') ? '&' : '?'
      // 使用时间戳确保每次重试都是唯一 URL，强制清除播放器缓存
      return `${normalizedUrl}${separator}_t=${Date.now()}&_retry=${retryKey.value}`
    }

    return normalizedUrl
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

  function clearIgnoreStallRecheckTimer(): void {
    if (!ignoreStallRecheckTimer) return
    globalTimerRegistry.clearTimeout(ignoreStallRecheckTimer)
    ignoreStallRecheckTimer = null
  }

  // ✅ 新增：清理持续轮询定时器
  function clearStallCheckInterval(): void {
    if (!stallCheckIntervalId) return
    globalTimerRegistry.clearInterval(stallCheckIntervalId)
    stallCheckIntervalId = null
  }

  /**
   * IGNORE 错误的持续轮询复检（改进版）
   *
   * @description
   * 【问题修复】原实现只检查一次，可能导致”永远不升级”：
   * - 原：setTimeout 3秒后检查一次 hasRecentPlaybackSignal(5秒窗口)
   * - 问题：若刚好 timeupdate 在复检前触发，会误判”有信号”跳过，之后不再检查
   *
   * 【改进方案】持续轮询 + 错误时间锚点判断：
   * - 记录 errorOccurTime（错误发生时间）
   * - 每 500ms 轮询检查”从错误发生时起持续无进展”
   * - 判断条件：errorOccurTime > 0 && lastActiveTime < errorOccurTime && elapsed >= IGNORE_STALL_TIMEOUT_MS
   * - 有进展（lastActiveTime > errorOccurTime）时立即退出轮询
   * - 超时后升级为 recovery 流程
   *
   * @example
   * ```
   * // 场景1：短暂抖动后恢复
   * errorOccurTime = T0
   * → 500ms: lastActiveTime > T0（有进展）→ 退出轮询，继续播放
   *
   * // 场景2：持续卡顿
   * errorOccurTime = T0
   * → 500ms, 1000ms, ... 5000ms: lastActiveTime < T0（无进展）
   * → 5000ms: elapsed >= IGNORE_STALL_TIMEOUT_MS → enterRecoveryMode()
   * ```
   */
  function scheduleIgnoreStallRecheck(): void {
    // 清理之前的定时器
    clearIgnoreStallRecheckTimer()
    clearStallCheckInterval()

    // 记录错误发生时间锚点
    errorOccurTime = Date.now()

    // 持续轮询检查（每500ms）
    stallCheckIntervalId = globalTimerRegistry.setInterval(
      TimerNamespace.PLAYER,
      () => {
        // 已显示错误弹窗或已在恢复模式，退出轮询
        if (hasErrorOverlayShown.value || isRecovering.value) {
          clearStallCheckInterval()
          errorOccurTime = 0
          return
        }

        const elapsedSinceError = Date.now() - errorOccurTime
        // 判断：从错误发生时起是否有进展（lastActiveTime > errorOccurTime）
        const hasProgressSinceError = lastActiveTime.value > errorOccurTime

        // 有进展：立即退出轮询，恢复正常
        if (hasProgressSinceError) {
          clearStallCheckInterval()
          errorOccurTime = 0
          return
        }

        // 持续无进展超过阈值：升级为 recovery 流程
        if (elapsedSinceError >= IGNORE_STALL_TIMEOUT_MS) {
          console.warn('[useLiveRoomPage] IGNORE 错误持续无进展', {
            elapsed: `${Math.floor(elapsedSinceError / 1000)}秒`,
            errorOccurTime,
            lastActiveTime: lastActiveTime.value,
          })
          clearStallCheckInterval()
          errorOccurTime = 0
          enterRecoveryMode()
        }
      },
      500, // 500ms 检查间隔
      'IgnoreStall-ContinuousCheck',
    )
  }

  /**
   * 进入恢复模式
   *
   * @description
   * 当播放器出现可恢复错误（RETRY）时，显示 loading 等待自动恢复：
   * - 显示 "正在恢复播放..." loading
   * - 启动超时定时器，超时后升级为错误弹窗
   * - 防重入：已在恢复模式时跳过
   * - 保护：若当前已在播放，则不进入恢复模式（避免误判）
   */
  function enterRecoveryMode(): void {
    if (isRecovering.value) return
    if (playerStore.playState === PlayerStatus.PLAYING) return

    isRecovering.value = true
    // 使用播放器级 overlay 标志，不调用 uni.showLoading（避免阻塞整个界面干扰播放器恢复）

    // 超时后升级为错误弹窗
    if (recoveryTimer) {
      globalTimerRegistry.clearTimeout(recoveryTimer)
    }
    recoveryTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      () => {
        if (!isRecovering.value) return
        // 兜底：超时触发前再次确认是否已恢复播放，避免“仍在播放却弹错”
        if (playerStore.playState === PlayerStatus.PLAYING || hasRecentPlaybackSignal()) {
          exitRecoveryMode()
          return
        }
        console.warn('[useLiveRoomPage] recovery 超时，升级为错误弹窗')
        exitRecoveryMode()
        showErrorOverlayAndPausePlayer()
      },
      RECOVERY_TIMEOUT_MS,
      'RecoveryMode-Timeout',
    )
  }

  /**
   * 退出恢复模式
   *
   * @description
   * 播放器恢复正常播放时调用：
   * - 隐藏 loading
   * - 清除超时定时器
   * - 重置恢复状态
   */
  function exitRecoveryMode(): void {
    if (!isRecovering.value) return

    isRecovering.value = false
    clearIgnoreStallRecheckTimer()
    // ✅ 新增：清理持续轮询定时器
    clearStallCheckInterval()
    // ✅ 新增：重置错误时间锚点
    errorOccurTime = 0

    if (recoveryTimer) {
      globalTimerRegistry.clearTimeout(recoveryTimer)
      recoveryTimer = null
    }
    // 不再调用 PlatformAdapter.hideLoading()，改由播放器级 overlay 自动响应 isRecovering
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


    // ⭐ 3. 仅在 PLAYING 状态下暂停播放器（停止播放，防止级联错误）
    if (shouldPause) {
      try {
        await playerBridge.pause()
      }
      catch (err) {
        // 捕获 AbortError（play 被中断），这是预期行为，不需要警告
        const errMsg = String(err)
        if (errMsg.includes('AbortError') || errMsg.includes('interrupted')) {
        }
        else {
          console.warn('[useLiveRoomPage] 暂停播放器失败:', err)
        }
        // 即使暂停失败，也继续显示错误弹层
      }
    }

    // ✅ 5. 停止观看计时（防止错误暂停时计时继续导致观看时长偏大）
    handlePlayerErrorForWatchSession({ code: 'FATAL', message: '播放器致命错误，显示错误弹窗' })

    // ⭐ 6. 显示错误弹层
    ui.showPlayerError()
  }

  // ✅ waitForPlayback 验证器（借鉴 livecore-lite + RoomPlayer）
  // 等待播放状态变为 PLAYING，验证播放是否真正成功
  // ⭐ 改进：双重验证（timeupdate + PLAYING）+ URL 加载验证 + 稳定期检查
  function waitForPlayback(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const startCheckTime = Date.now()
      const VALIDATOR_TIMEOUT = RETRY_PLAYBACK_VALIDATE_TIMEOUT_MS
      const isMpEnv = isMiniProgramEnv()

      // ⭐ 记录验证开始时的状态（借鉴 RoomPlayer）
      const initialRetryKey = retryKey.value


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
          // 【优化】只检查是否包含 _retry= 参数，不比较完整 URL（地址可能不同，如回放场景）
          const urlLoaded = retryKey.value > 0
            ? playerStore.playbackUrl.includes('_retry=')
            : true // 非重试时不验证 URL

          // ⭐ 综合判断：timeupdate + PLAYING 状态 + URL 正确加载
          if (hasTimeUpdate && isPlayingState && urlLoaded) {
            globalTimerRegistry.clearInterval(timer)
            resolve()
            return
          }

          // ⭐ PLAYING 但无 timeupdate：继续等待（可能正在缓冲）
          if (isPlayingState && !hasTimeUpdate) {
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
    clearIgnoreStallRecheckTimer()

    // 播放器恢复正常，退出 recovery 模式
    if (isRecovering.value) {
      exitRecoveryMode()
    }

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
    clearIgnoreStallRecheckTimer()
    // 播放器恢复正常，退出 recovery 模式
    if (isRecovering.value) {
      exitRecoveryMode()
    }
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
   *    - IGNORE：直接忽略（不进入 recovery，避免误判）
   *    - SHIELD：跳过处理（推流期间预期错误）
   *    - RETRY：进入恢复模式（显示 loading 等待恢复）
   *    - FORCE_RELOAD：显示错误弹层（用户手动刷新）
   *    - FATAL：显示错误弹层（不可恢复）
   *
   * @param error - 错误对象
   */
  function handleError(error: any) {
    lastPlaybackErrorAt.value = Date.now()

    // 1. 检查错误弹窗是否已显示（已显示则忽略后续错误，防止级联触发）
    if (hasErrorOverlayShown.value) {
      return
    }

    // 2. 检查播放器是否已因致命错误而停止
    if (playerRetry.fatalErrorTracker.getIsStopped()) {
      return
    }

    // 3. 使用错误去抖动器防止重复处理
    if (!playerRetry.errorDebouncer.shouldShowError(error)) {
      return
    }

    // 4. 通知观看时长系统播放器错误
    handlePlayerErrorForWatchSession(error)

    // 5. 使用 errorHandler 分类错误
    const result = errorHandler.handleError(error)

    // 6. IGNORE 策略：先忽略，但延迟复检“是否长时间卡顿”
    if (result.strategy === errorHandler.ErrorHandlingStrategy.IGNORE) {
      scheduleIgnoreStallRecheck()
      return
    }

    // 7. SHIELD 策略：确认期内屏蔽，跳过处理
    if (result.strategy === errorHandler.ErrorHandlingStrategy.SHIELD) {
      return
    }

    // 8. RETRY 策略：进入恢复模式（显示 loading 等待恢复）
    if (result.strategy === errorHandler.ErrorHandlingStrategy.RETRY) {
      enterRecoveryMode()
      return
    }

    // 9. FORCE_RELOAD 策略：显示错误弹层（用户手动刷新重建播放器）
    if (result.strategy === errorHandler.ErrorHandlingStrategy.FORCE_RELOAD) {
      console.warn('[useLiveRoomPage] 强制刷新错误（FORCE_RELOAD），显示错误弹层:', error.errMsg || error.message)
      exitRecoveryMode()
      showErrorOverlayAndPausePlayer()
      return
    }

    // 10. FATAL 策略：显示错误弹层（不可恢复）
    if (result.strategy === errorHandler.ErrorHandlingStrategy.FATAL) {
      console.warn('[useLiveRoomPage] 致命错误（FATAL），显示错误弹层:', result.userMessage)
      exitRecoveryMode()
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
    // 退出 recovery 模式（清除 recovery 的 loading 和定时器）
    exitRecoveryMode()
    PlatformAdapter.showLoading('', true)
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

    // ✅ 关键：重置 courseStatus 为 success，确保 BasePlayer 能渲染
    if (courseStatus.value !== CourseStatusEnum.success) {
      courseStatus.value = CourseStatusEnum.success
    }

    // 2. ⭐ 使用 effectivePlaybackUrl（已包含回放优先、FLV转换、缓存参数）
    // 【优化】effectivePlaybackUrl 现已考虑回放地址优先 + FLV转换，直接使用
    const urlWithCacheClear = effectivePlaybackUrl.value

    // 更新 playerStore 播放地址和状态
    playerStore.updatePlaybackUrl(urlWithCacheClear)
    playerStore.updatePlayState(PlayerStatus.LOADING)

    // 5. ⭐ 更新 playerKey，触发 BasePlayer 组件重新挂载
    playerKey.value += 1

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

      // ⭐ 通知观看时长系统恢复计时（确认状态 + 恢复 TRACKING）
      await handlePlayerRetrySuccessForWatchSession()

      hideLoading()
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
      // ✅ 统一入口：使用 showErrorOverlayAndPausePlayer 而非直接 ui.showPlayerError
      // 确保 hasErrorOverlayShown 标志位正确同步，后续错误被正确拦截
      showErrorOverlayAndPausePlayer()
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

  // ✅ 组件卸载时清理所有自身定时器（避免内存泄漏）
  onScopeDispose(() => {
    clearIgnoreStallRecheckTimer()
    clearStallCheckInterval()
    if (recoveryTimer) {
      globalTimerRegistry.clearTimeout(recoveryTimer)
      recoveryTimer = null
    }
    errorOccurTime = 0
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
    isRecovering, // ✅ 播放器恢复中状态（供 UI 层显示 player-level loading overlay）
    handleRefreshPlayer, // ✅ 刷新播放器（由 useLiveRoomPage 处理）
  }
}
