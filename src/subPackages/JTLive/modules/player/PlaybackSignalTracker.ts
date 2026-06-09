/**
 * @module modules/player/PlaybackSignalTracker
 * @description 播放信号时间戳追踪器
 * @date 2026-05-25
 *
 * 从 useLiveRoomPage 提取的信号追踪职责：
 * - 7 个 ref（lastActiveTime / lastStrongPlaybackSignalAt / ...）
 * - 10 个查询方法（hasRecent* / getTimeSince* / buildSnapshot / ...）
 *
 * 依赖注入：playerStore（只读 playState）、playbackStrategy（只读 kind）
 */

import { ref, type Ref } from 'vue'

export interface PlaybackSignalTrackerDeps {
  getPlayState: () => string
  getInitialized: () => boolean
  getConfirmedOnce: () => boolean
  getErrorOverlay: () => boolean
  getActiveInterruptionSources: () => Set<string>
  getIsTrueLiveFlow: () => boolean
  getIsM3u8Live: () => boolean
  getPlatform: () => string
  getPlayerKind: () => string
  getStreamFormat: () => string
  getIsLive: () => boolean
}

export class PlaybackSignalTracker {
  // 7 个信号 ref
  readonly lastActiveTime = ref(0)
  readonly lastStrongPlaybackSignalAt = ref(0)
  readonly lastPlayableSignalAt = ref(0)
  readonly lastProgressSignalAt = ref(0)
  readonly lastVideoCurrentTime = ref(0)
  readonly videoProgressStreak = ref(0)
  readonly lastVideoProgressAt = ref(0)

  constructor(private deps: PlaybackSignalTrackerDeps) {}

  // ============================================
  // 查询方法
  // ============================================

  hasRecentPlaybackSignal(windowMs = 5000): boolean {
    if (this.lastActiveTime.value <= 0) return false
    return Date.now() - this.lastActiveTime.value <= windowMs
  }

  hasRecentStrongPlaybackSignal(windowMs = 5000): boolean {
    if (this.lastStrongPlaybackSignalAt.value <= 0) return false
    return Date.now() - this.lastStrongPlaybackSignalAt.value <= windowMs
  }

  hasRecentPlayableSignal(windowMs = 5000): boolean {
    if (this.lastPlayableSignalAt.value <= 0) return false
    return Date.now() - this.lastPlayableSignalAt.value <= windowMs
  }

  hasRecentProgressSignal(windowMs = 5000): boolean {
    if (this.lastProgressSignalAt.value <= 0) return false
    return Date.now() - this.lastProgressSignalAt.value <= windowMs
  }

  hasRecentVideoProgress(windowMs = 5000): boolean {
    if (this.lastVideoProgressAt.value <= 0) return false
    return Date.now() - this.lastVideoProgressAt.value <= windowMs
  }

  getTimeSinceLatestPlaybackActivity(): number {
    const latestAt = Math.max(
      this.lastActiveTime.value || 0,
      this.lastStrongPlaybackSignalAt.value || 0,
      this.lastPlayableSignalAt.value || 0,
      this.lastProgressSignalAt.value || 0,
      this.lastVideoProgressAt.value || 0,
    )
    if (latestAt <= 0) return Number.POSITIVE_INFINITY
    return Math.max(Date.now() - latestAt, 0)
  }

  hasMeaningfulPlaybackSince(sinceAt: number, windowMs = 5000): boolean {
    if (this.deps.getIsTrueLiveFlow()) {
      return this.lastActiveTime.value > sinceAt || this.hasRecentPlaybackSignal(windowMs)
    }
    return this.lastVideoProgressAt.value > sinceAt || this.hasRecentVideoProgress(windowMs)
  }

  getSignalAge(signalAt: number): number {
    return signalAt > 0 ? Math.max(Date.now() - signalAt, 0) : Number.POSITIVE_INFINITY
  }

  buildPlaybackDebugSnapshot(extra?: Record<string, unknown>): Record<string, unknown> {
    return {
      playState: this.deps.getPlayState(),
      healthState: this.deps.getPlayState(),
      initialized: this.deps.getInitialized(),
      hasConfirmedPlaybackOnce: this.deps.getConfirmedOnce(),
      hasErrorOverlayShown: this.deps.getErrorOverlay(),
      activeInterruptionSources: Array.from(this.deps.getActiveInterruptionSources()),
      isTrueLivePlaybackFlow: this.deps.getIsTrueLiveFlow(),
      isM3u8Live: this.deps.getIsM3u8Live(),
      platform: this.deps.getPlatform(),
      playerKind: this.deps.getPlayerKind(),
      streamFormat: this.deps.getStreamFormat(),
      isLive: this.deps.getIsLive(),
      lastActiveSignalAge: this.getSignalAge(this.lastActiveTime.value),
      lastPlayableSignalAge: this.getSignalAge(this.lastPlayableSignalAt.value),
      lastProgressSignalAge: this.getSignalAge(this.lastProgressSignalAt.value),
      lastStrongSignalAge: this.getSignalAge(this.lastStrongPlaybackSignalAt.value),
      lastVideoProgressAge: this.getSignalAge(this.lastVideoProgressAt.value),
      videoProgressStreak: this.videoProgressStreak.value,
      timeSinceLastActivity: this.getTimeSinceLatestPlaybackActivity(),
      ...extra,
    }
  }

  reset(): void {
    this.lastActiveTime.value = 0
    this.lastStrongPlaybackSignalAt.value = 0
    this.lastPlayableSignalAt.value = 0
    this.lastProgressSignalAt.value = 0
    this.lastVideoCurrentTime.value = 0
    this.videoProgressStreak.value = 0
    this.lastVideoProgressAt.value = 0
  }
}
