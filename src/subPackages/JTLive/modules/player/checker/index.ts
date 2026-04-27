/**
 * @module modules/player/checker
 * @description 播放恢复检查器模块导出
 * @author JTLive Team
 * @date 2026-04-27
 * @version 1.0.0
 */

export { PlaybackResumeChecker, createPlaybackResumeChecker } from './PlaybackResumeChecker'

export type {
  ResumeCheckScene,
  ResumeCheckCode,
  ResumeCheckResult,
  ResumeCheckOptions,
  ResumeCheckDetail,
  ResumeCheckerDependencies,
} from './types'