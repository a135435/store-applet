/**
 * @module modules/player/checker/types
 * @description 统一恢复检查协议类型定义
 * @author JTLive Team
 * @date 2026-04-27
 * @version 1.0.0
 *
 * @description
 * 为播放恢复场景提供统一的检查协议，替代分散的字符串判断。
 * 参考 docs/13-watch-session-minimal-refactor-plan.md §7.2 设计。
 */

// ============================================
// 恢复检查场景
// ============================================

/**
 * 恢复检查场景类型
 *
 * @description
 * 标识本次恢复检查发生在什么场景下，用于日志聚合和差异化处理。
 */
export type ResumeCheckScene =
  | 'page-show'          // 页面恢复（onShow）
  | 'retry-success'      // 重试成功后恢复
  | 'health-recovered'   // HealthMonitor 状态恢复到 HEALTHY
  | 'network-up'         // 网络恢复
  | 'audio-end'          // 电话结束
  | 'playback-stable'    // 播放稳定检测（如首播确认）
  | 'timeupdate-stable'  // timeupdate 热路径稳定检测
  | 'probe-verified'     // probe 验证后恢复
  | 'init-confirmed'     // 初始化确认后恢复
  | 'force-activation'   // 强制激活（如回放切换）

// ============================================
// 恢复检查结果码
// ============================================

/**
 * 恢复检查结果码
 *
 * @description
 * 提供稳定分支依据，避免调用方依赖字符串 includes 判断。
 */
export type ResumeCheckCode =
  | 'ok'                      // 允许恢复
  | 'player-not-playing'      // 播放器未进入播放状态
  | 'player-retrying'         // 播放器正在重试中
  | 'player-error'            // 播放器错误状态
  | 'playback-not-stable'     // 播放尚未稳定（窗口未满足）
  | 'playback-not-confirmed'  // 播放未被确认（首播未完成）
  | 'signal-expired'          // 播放信号过期
  | 'probe-failed'            // probe 验证失败
  | 'course-ended'            // 课程已结束
  | 'generation-mismatch'     // generation 不匹配（页面切换）
  | 'engine-not-resumable'    // watch session engine 不可恢复
  | 'reward-disabled'         // 奖励活动未启用
  | 'unknown'                 // 未知原因

// ============================================
// 恢复检查结果
// ============================================

/**
 * 恢复检查结果
 *
 * @description
 * 统一的恢复检查返回值，包含：
 * - canResume: 是否允许恢复
 * - code: 稳定原因码（用于分支判断）
 * - scene: 检查场景（用于日志聚合）
 * - reason: 人类可读描述（用于调试日志）
 * - detail: 详细诊断信息（可选）
 */
export interface ResumeCheckResult {
  /** 是否允许恢复 */
  canResume: boolean

  /** 稳定原因码，供分支判断使用 */
  code: ResumeCheckCode

  /** 检查场景 */
  scene: ResumeCheckScene

  /** 日志/调试原因 */
  reason?: string

  /** 详细诊断信息 */
  detail?: ResumeCheckDetail
}

/**
 * 恢复检查详细信息
 *
 * @description
 * 用于日志聚合和问题排查。
 */
export interface ResumeCheckDetail {
  /** 播放器状态 */
  playState?: string

  /** 健康状态 */
  healthState?: string

  /** 播放策略类型 */
  strategy?: 'mp-live-m3u8' | 'mp-live-replay-mp4' | 'generic-video-playback'

  /** playableSignal 年龄（ms） */
  lastPlayableAge?: number

  /** strongSignal 年龄（ms） */
  lastStrongAge?: number

  /** probe 验证结果 */
  probeOk?: boolean

  /** 是否已确认首播 */
  hasConfirmedPlaybackOnce?: boolean

  /** 是否正在追踪 */
  isTracking?: boolean

  /** generation 值 */
  generation?: number

  /** 期望的 generation 值（用于检查） */
  expectedGeneration?: number

  /** 中断源数量 */
  activeInterruptionCount?: number

  /** 错误弹层是否显示 */
  hasErrorOverlayShown?: boolean

  /** 窗口参数 */
  windowMs?: number

  /** 信号窗口 */
  playableWindow?: number
}

// ============================================
// 恢复检查选项
// ============================================

/**
 * 恢复检查选项
 */
export interface ResumeCheckOptions {
  /** 检查窗口（ms） */
  windowMs?: number

  /** 是否检查 watch session engine */
  checkEngine?: boolean

  /** 是否检查奖励活动 */
  checkReward?: boolean

  /** 是否跳过 probe 验证 */
  skipProbe?: boolean

  /** 是否强制刷新（跳过缓存判断） */
  forceRefresh?: boolean

  /** 目标 generation（用于 generation 检查） */
  expectedGeneration?: number
}

// ============================================
// 恢复检查器接口
// ============================================

/**
 * 播放恢复检查器接口
 *
 * @description
 * 提供统一的恢复检查入口，策略感知，避免页面层硬编码分支。
 */
export interface PlaybackResumeChecker {
  /**
   * 同步检查（快速路径）
   *
   * @param scene - 检查场景
   * @param options - 检查选项
   * @returns 检查结果
   */
  check(scene: ResumeCheckScene, options?: ResumeCheckOptions): ResumeCheckResult

  /**
   * 异步检查（含 probe 验证）
   *
   * @param scene - 检查场景
   * @param options - 检查选项
   * @returns 检查结果
   */
  checkAsync(scene: ResumeCheckScene, options?: ResumeCheckOptions): Promise<ResumeCheckResult>
}

// ============================================
// 辅助函数类型
// ============================================

/**
 * 恢复检查器依赖的外部判断函数
 *
 * @description
 * 由 useLiveRoomPage 提供，避免 checker 直接依赖页面层状态。
 */
export interface ResumeCheckerDependencies {
  /** 获取播放策略类型 */
  getStrategyKind: () => 'mp-live-m3u8' | 'mp-live-replay-mp4' | 'generic-video-playback'

  /** 获取播放器状态 */
  getPlayState: () => string

  /** 获取健康状态 */
  getHealthState: () => string

  /** 判断播放器是否活跃 */
  isPlaybackActive: (windowMs: number) => boolean

  /** 判断播放器是否已确认 */
  isPlaybackConfirmed: (windowMs: number) => boolean

  /** 获取 playableSignal 年龄 */
  getLastPlayableAge: () => number

  /** 获取 strongSignal 年龄 */
  getLastStrongAge: () => number

  /** 获取放宽信号窗口 */
  getRelaxedPlayableSignalWindow: (options?: { forHealthMonitor?: boolean }) => number

  /** 检查是否为真机 m3u8 直播 */
  isRealDeviceM3u8Live: () => boolean

  /** 检查是否已确认首播 */
  hasConfirmedPlaybackOnce: () => boolean

  /** 检查是否正在追踪 */
  isTracking: () => boolean

  /** 获取 generation 值 */
  getGeneration: () => number

  /** 获取活跃中断源数量 */
  getActiveInterruptionCount: () => number

  /** 检查错误弹层是否显示 */
  hasErrorOverlayShown: () => boolean

  /** 执行 probe 验证 */
  probeSource?: () => Promise<boolean>

  /** 获取上次 probe 失败原因 */
  getLastProbeFailureMessage?: () => string

  /** 检查课程是否已结束 */
  isCourseEnded?: () => boolean

  /** 检查 watch session engine 是否可恢复 */
  isEngineResumable?: () => boolean

  /** 检查奖励活动是否启用 */
  isRewardEnabled?: () => boolean
}