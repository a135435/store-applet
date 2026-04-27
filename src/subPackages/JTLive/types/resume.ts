/**
 * @module types/resume
 * @description 恢复场景与中断源统一类型定义
 * @author JTLive Team
 * @date 2026-04-27
 *
 * @description
 * 将分散在各处的字符串类型统一为枚举，提供：
 * 1. IDE 自动补全支持
 * 2. 类型安全检查
 * 3. 运行时仍是字符串，兼容现有代码
 */

// ==================== 中断源枚举 ====================

/**
 * 页面级中断源类型
 *
 * @description
 * 用于追踪所有活跃的中断源，确保：
 * - 暂停操作仅在首个源触发时执行一次（幂等）
 * - 恢复操作仅在所有源清除后执行（避免部分恢复）
 */
export enum InterruptionSource {
  /** 页面隐藏（切后台/跳转其他页面） */
  PageHide = 'page-hide',
  /** 音频打断（接听电话/闹钟/其他音频抢占） */
  AudioInterruption = 'audio-interruption',
  /** 网络断开 */
  NetworkDown = 'network-down',
  /** 播放器错误 */
  PlayerError = 'player-error',
}

/** 管理播放暂停的中断源列表 */
export const MANAGED_PLAYBACK_PAUSE_INTERRUPTTION_SOURCES: InterruptionSource[] = [
  InterruptionSource.PageHide,
  InterruptionSource.AudioInterruption,
  InterruptionSource.NetworkDown,
];

// ==================== 策略感知暂停常量 ====================

/**
 * mp4 回放策略需要暂停播放器的中断源列表
 *
 * @description
 * mp4 回放策略下，这些中断源应触发 player.pause()：
 * - 页面隐藏：后台播放浪费资源，恢复时从暂停位置继续
 * - 网络断开：防止网络恢复后跳帧
 * - 音频打断：音频中断期间应停止播放
 *
 * 注意：PlayerError 由 HealthMonitor 统一管理，不在此列表中
 */
export const MP4_PAUSE_INTERRUPTION_SOURCES: InterruptionSource[] = [
  InterruptionSource.PageHide,
  InterruptionSource.NetworkDown,
  InterruptionSource.AudioInterruption,
];

/**
 * m3u8 真直播策略应跳过暂停的中断源列表
 *
 * @description
 * m3u8 真直播策略下，这些中断源不应触发 player.pause()：
 * - 页面隐藏：推流仍在进行，暂停可能导致断流，恢复延迟高
 * - 音频打断：小程序可能自动恢复，暂停可能导致推流断开
 *
 * 网络断开时：依赖 M3u8ActiveProbeRecovery 自动恢复，不主动暂停
 */
export const M3U8_SKIP_PAUSE_INTERRUPTION_SOURCES: InterruptionSource[] = [
  InterruptionSource.PageHide,
  InterruptionSource.AudioInterruption,
];

// ==================== 恢复原因枚举 ====================

/**
 * 页面级恢复原因
 *
 * @description
 * 与 InterruptionSource 对应，用于清除中断源并触发恢复
 */
export enum ResumeReason {
  /** 页面显示（从后台返回） */
  PageShow = 'page-show',
  /** 音频打断结束 */
  AudioEnd = 'audio-end',
  /** 网络恢复 */
  NetworkUp = 'network-up',
  /** 错误已清除 */
  ErrorCleared = 'error-cleared',
}

/** 恢复原因 → 对应的暂停源映射 */
export const RESUME_TO_PAUSE_SOURCE_MAP: Record<ResumeReason, InterruptionSource> = {
  [ResumeReason.PageShow]: InterruptionSource.PageHide,
  [ResumeReason.AudioEnd]: InterruptionSource.AudioInterruption,
  [ResumeReason.NetworkUp]: InterruptionSource.NetworkDown,
  [ResumeReason.ErrorCleared]: InterruptionSource.PlayerError,
};

// ==================== 恢复场景枚举 ====================

/**
 * 统一恢复场景（扩展 ResumeCheckScene）
 *
 * @description
 * 涵盖所有恢复播放相关业务活动的场景，供：
 * - resumePlaybackRelatedActivities
 * - features.resumeRewardActivities
 * - 红包/完播奖励 resumeActivity
 */
export enum ResumeScene {
  // ===== 页面生命周期 =====
  /** 页面显示恢复 */
  PageShow = 'page-show',
  /** 音频打断结束恢复 */
  AudioEnd = 'audio-end',
  /** 网络恢复 */
  NetworkUp = 'network-up',

  // ===== 播放重试恢复 =====
  /** 重试成功 */
  RetrySuccess = 'retry-success',
  /** 轻量重试成功（不重建播放器） */
  RetrySoftSuccess = 'retry-soft-success',
  /** 快速路径重试成功 */
  RetryFastPath = 'retry-fast-path',
  /** 重建重试成功 */
  RetryReloadSuccess = 'retry-reload-success',

  // ===== 健康监视恢复 =====
  /** 健康恢复 */
  HealthRecovered = 'health-recovered',
  /** 延迟健康恢复 */
  HealthRecoveredDelayed = 'health-recovered-delayed',
  /** 流等待恢复 */
  StreamPendingRecovered = 'stream-pending-recovered',

  // ===== 初始化阶段 =====
  /** 初始化确认 */
  InitConfirmed = 'init-confirmed',
  /** timeupdate 稳定 */
  TimeupdateStable = 'timeupdate-stable',
  /** 视频进度推进 */
  VideoProgress = 'video-progress',

  // ===== 其他 =====
  /** 播放稳定 */
  PlaybackStable = 'playback-stable',
}

/**
 * 红包轻量恢复场景列表
 *
 * @description
 * 这些场景下红包已激活，无需强制刷新，仅重启倒计时
 */
export const RED_PACKET_LIGHTWEIGHT_RESUME_SCENES: ResumeScene[] = [
  ResumeScene.InitConfirmed,
  ResumeScene.TimeupdateStable,
];

/**
 * 判断是否为红包轻量恢复场景
 */
export function isRedPacketLightweightResume(reason: string): boolean {
  return RED_PACKET_LIGHTWEIGHT_RESUME_SCENES.includes(reason as ResumeScene);
}

// ==================== 播放守护场景枚举 ====================

/**
 * 播放守护判定场景
 *
 * @description
 * 用于 getPlaybackDecision / getPlaybackGuardResult
 */
export enum PlaybackGuardScene {
  /** 默认会话场景 */
  Session = 'session',
  /** 重试场景 */
  Retry = 'retry',
  /** 错误场景 */
  Error = 'error',
  /** 弹层显示 */
  OverlayShow = 'overlay-show',
  /** 弹层隐藏 */
  OverlayHide = 'overlay-hide',
  /** 等待中 */
  Waiting = 'waiting',
  /** 刷新 */
  Refresh = 'refresh',
}

// ==================== Watch Session 暂停语义枚举 ====================

/**
 * Watch Session 暂停语义
 *
 * @description
 * 区分不同暂停场景对 Watch Session 的影响
 */
export enum WatchSessionPauseSemantic {
  /** 页面隐藏：清理所有恢复/重试状态 */
  PageHide = 'page-hide',
  /** 播放中断：仅暂停计时，保留恢复编排 */
  PlaybackInterruption = 'playback-interruption',
  /** 不暂停：仅暂停奖励活动 */
  None = 'none',
}