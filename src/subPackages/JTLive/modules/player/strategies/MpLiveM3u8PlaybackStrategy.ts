/**
 * @module modules/player/strategies/MpLiveM3u8PlaybackStrategy
 * @description 小程序直播 m3u8 播放策略
 * @author JTLive Team
 * @date 2026-04-26
 * @version 2.0.0
 *
 * @description
 * 基于真机验证 Demo (M3u8PlayerDemo/index.vue) 的结论：
 *
 * 【真机可靠事件】仅依赖这些事件驱动状态：
 * - play：播放开始
 * - pause：播放暂停（进入 buffering）
 * - waiting：播放卡顿（进入 buffering）
 * - ended：播放结束/推流断开
 * - error：播放错误
 *
 * 【真机不可靠事件】仅做日志，不参与状态判断：
 * - timeupdate：可能不触发，不能作为恢复依据
 * - progress：可能不触发，不能作为活跃信号
 * - loadedmetadata：可能缺失或时机漂移
 * - canplay：仅表示”可尝试播”，不等于真正播起
 *
 * 【核心原则】
 * 不依赖 currentTime 推进判定播放正常
 * 不依赖 buffered 数据判定活跃状态
 * 卡顿恢复走”短观察窗 → probe → play → 恢复确认”链路
 *
 * @changes v2.0.0
 *   - ✅ 使用常量对象 Values 替代硬编码字符串
 */

import type { PlaybackSignalContext, PlaybackSignalDecision, PlaybackStrategy } from './types';
import {
  PlaybackStrategyKindValues,
  PlaybackRecoveryActionValues,
  PlaybackSignalTypeValues,
  StreamFormatValues,
} from './types';

const WEAK_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: true,
  markStrong: false,
  syncHealthMonitor: false,
};

const IGNORE_SIGNAL_DECISION: PlaybackSignalDecision = {
  markPlayable: false,
  markStrong: false,
  syncHealthMonitor: false,
};

export const MpLiveM3u8PlaybackStrategy: PlaybackStrategy = {
  kind: PlaybackStrategyKindValues.MP_LIVE_M3U8,
  label: '小程序直播 m3u8',
  isLiveLike: true,
  streamFormat: StreamFormatValues.M3U8,
  preferReloadRetry: true,
  supportsPendingPolling: true,
  shouldClearWeakSignalsBeforeRetry: true,
  usesTimeupdateAsPrimaryEvidence: false,
  usesProgressAsLiveActiveSignal: false, // Demo 验证：progress 不可靠，仅日志
  usesWaitingAsCoreRiskSignal: true,
  resolveAutoRecoveryAction(context) {
    if (context.platform === 'app') {
      return PlaybackRecoveryActionValues.SOFT_RECOVER;
    }

    return PlaybackRecoveryActionValues.RELOAD;
  },
  resolveManualRefreshAction(context) {
    if (context.platform === 'app') {
      return PlaybackRecoveryActionValues.SOFT_RECOVER;
    }

    return PlaybackRecoveryActionValues.RELOAD;
  },
  resolveHealthErrorStrategy(context) {
    return context.errorStrategy;
  },
  getSignalDecision(signal) {
    switch (signal) {
      case PlaybackSignalTypeValues.TIMEUPDATE:
        // Demo 验证：timeupdate 在真机上可能不触发，仅日志，不参与状态判断
        return IGNORE_SIGNAL_DECISION;
      case PlaybackSignalTypeValues.PLAY:
        // play 是可靠事件，但仅表示”播放器尝试开始”
        // 实际是否稳定播放需等待后续 probe/play 确认
        return WEAK_SIGNAL_DECISION;
      case PlaybackSignalTypeValues.CANPLAY:
        // Demo 验证：canplay 仅表示”可尝试播”，不等于真正播起
        // 仅日志，不参与状态判断
        return IGNORE_SIGNAL_DECISION;
      case PlaybackSignalTypeValues.LOADEDMETADATA:
        // Demo 验证：loadedmetadata 可能缺失或时机漂移
        // 仅日志，不参与状态判断
        return IGNORE_SIGNAL_DECISION;
      default:
        return IGNORE_SIGNAL_DECISION;
    }
  },
  shouldAcceptProgressAsPlayableSignal(_context: PlaybackSignalContext): boolean {
    // Demo 验证：progress 不可靠，仅日志，不参与状态判断
    return false;
  },
  shouldSyncHealthMonitorFromProgress(_context: PlaybackSignalContext): boolean {
    // Demo 验证：progress 不可靠，不同步 HealthMonitor
    return false;
  },
  shouldTreatProgressAsActiveSignal(_context: PlaybackSignalContext): boolean {
    // Demo 验证：progress 不可靠，不作为活跃信号
    return false;
  },
  shouldTreatCurrentTimeAdvanceAsVideoProgress(): boolean {
    // 真直播不依赖 currentTime 推进判定播放正常。
    return false;
  },
  shouldEnterPendingPollingOnInitFailure(context): boolean {
    return (
      context.isStreamStartPhase
      || context.errorMessage.includes('timeout')
      || context.errorMessage.includes('network')
      || context.errorMessage.includes('request')
    );
  },
};
