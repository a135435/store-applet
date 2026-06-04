/**
 * @module modules/player/services/M3u8ActiveProbeRecovery
 * @description 小程序直播 m3u8 主动探测恢复编排
 * @author JTLive Team
 * @date 2026-04-26
 * @version 2.0.0
 *
 * @description
 * 参考真机验证 Demo，把”短观察窗 -> probe -> play 恢复 -> 恢复超时升级”的链路
 * 从页面层抽出来，避免 waiting / pause / retry 前置探测逻辑继续膨胀在 useLiveRoomPage.ts 中。
 *
 * @changes v2.0.0
 *   - ✅ 将 type union 转换为 enum
 *   - ✅ 使用统一常量配置 playerConstants
 */

import { globalTimerRegistry, TimerNamespace } from '@/subPackages/JTLive/core/utils/timers/registry';
import { probeSource } from './sourceProbe';
import {
  M3U8_PROBE_TIMEOUT_MS,
  M3U8_OBSERVE_WINDOW_MS,
  M3U8_RECOVERY_CONFIRM_MS,
} from '../playerConstants';

// ============================================
// 主动探测触发类型常量
// ============================================

/**
 * 主动探测触发类型常量值
 */
export const ActiveProbeRecoveryTriggerValues = {
  WAITING: 'waiting',
  PAUSE: 'pause',
  INIT_SESSION_PREFLIGHT: 'init-session-preflight',
  RETRY_SESSION_PREFLIGHT: 'retry-session-preflight',
  AUTO_RETRY: 'auto-retry',
} as const

/**
 * 主动探测触发类型
 * 保持字符串 union 类型，确保向后兼容
 */
export type ActiveProbeRecoveryTrigger =
  | 'waiting'
  | 'pause'
  | 'init-session-preflight'
  | 'retry-session-preflight'
  | 'auto-retry'
  | string

// ============================================
// 升级模式常量
// ============================================

/**
 * 升级模式常量值
 */
export const ActiveProbeEscalateModeValues = {
  RETRY: 'retry',
  POLLING_RETRY: 'polling_retry',
} as const

/**
 * 升级模式
 * 保持字符串 union 类型，确保向后兼容
 */
export type ActiveProbeEscalateMode = 'retry' | 'polling_retry'

export interface M3u8ActiveProbeRecoveryOptions {
  getSourceUrl: () => string;
  isEnabled: () => boolean;
  isDisposed: () => boolean;
  isPlaybackHealthy: () => boolean;
  isStreamStartPhase: () => boolean;
  play: () => Promise<void>;
  onEscalate: (context: {
    mode: ActiveProbeEscalateMode;
    trigger: string;
    reason: string;
  }) => void;
  timeoutMs?: number;
  observeMs?: number;
  recoveryMs?: number;
  logPrefix?: string;
}

export class M3u8ActiveProbeRecovery {
  private readonly timeoutMs: number;
  private readonly observeMs: number;
  private readonly recoveryMs: number;
  private readonly logPrefix: string;
  private observeTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  private recoveryTimer: ReturnType<typeof globalTimerRegistry.setTimeout> | null = null;
  private sessionId = 0;
  private lastProbeAt = 0;
  private lastProbeSuccessAt = 0;
  private lastProbeFailureMessage = '';

  constructor(private readonly options: M3u8ActiveProbeRecoveryOptions) {
    this.timeoutMs = options.timeoutMs ?? M3U8_PROBE_TIMEOUT_MS;
    this.observeMs = options.observeMs ?? M3U8_OBSERVE_WINDOW_MS;
    this.recoveryMs = options.recoveryMs ?? M3U8_RECOVERY_CONFIRM_MS;
    this.logPrefix = options.logPrefix ?? '[M3u8ActiveProbeRecovery]';
  }

  /** 最近一次主动探测失败的原因，供页面层拼装错误上下文。 */
  getLastFailureMessage(): string {
    return this.lastProbeFailureMessage;
  }

  /**
   * 播放前置探测。
   *
   * @description
   * 适用于：
   * - init/retry 会话开始前
   * - 自动重试动作执行前
   *
   * 目的不是证明“已恢复播放”，而是拦截明显不适合继续 play/reload 的时刻。
   */
  async preflight(trigger: ActiveProbeRecoveryTrigger | string): Promise<boolean> {
    if (!this.options.isEnabled()) {
      return true;
    }

    const previousProbeAt = this.lastProbeAt;
    const previousSuccessAt = this.lastProbeSuccessAt;
    const probeUrl = String(this.options.getSourceUrl() || '').trim();
    if (!probeUrl) {
      this.lastProbeAt = Date.now();
      this.lastProbeFailureMessage = 'empty-url';
      console.warn(`${this.logPrefix} 主动探测跳过：播放源为空`, { trigger });
      return false;
    }

    const probeResult = await probeSource({
      url: probeUrl,
      timeoutMs: this.timeoutMs,
      method: 'HEAD'
    });

    this.lastProbeAt = probeResult.checkedAt;
    if (probeResult.ok) {
      this.lastProbeSuccessAt = probeResult.checkedAt;
      this.lastProbeFailureMessage = '';
      console.log(`${this.logPrefix} 主动探测成功`, {
        trigger,
        statusCode: probeResult.statusCode,
        url: probeUrl,
        timeSincePreviousProbe: previousProbeAt > 0 ? probeResult.checkedAt - previousProbeAt : null,
        timeSincePreviousSuccess: previousSuccessAt > 0 ? probeResult.checkedAt - previousSuccessAt : null
      });
      return true;
    }

    // 首次探测失败：等待 1s 后用 GET 重试 1 次，覆盖瞬态网络抖动和 CDN 不支持 HEAD 的场景
    if (this.options.isDisposed()) {
      this.lastProbeFailureMessage = probeResult.message;
      return false;
    }

    console.log(`${this.logPrefix} 首次探测失败，1s 后 GET 重试`, {
      trigger,
      firstMessage: probeResult.message,
    });
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (this.options.isDisposed()) return false;

    const retryResult = await probeSource({
      url: probeUrl,
      timeoutMs: this.timeoutMs,
      method: 'GET'
    });

    this.lastProbeAt = retryResult.checkedAt;
    if (retryResult.ok) {
      this.lastProbeSuccessAt = retryResult.checkedAt;
      this.lastProbeFailureMessage = '';
      console.log(`${this.logPrefix} GET 重试探测成功`, {
        trigger,
        statusCode: retryResult.statusCode,
        url: probeUrl,
      });
      return true;
    }

    this.lastProbeFailureMessage = retryResult.message;
    console.warn(`${this.logPrefix} GET 重试探测也失败`, {
      trigger,
      statusCode: retryResult.statusCode,
      message: retryResult.message,
      url: probeUrl,
    });
    return false;
  }

  /** 观察窗或恢复窗内拿到真实恢复信号后，终止本轮主动探测恢复流程。 */
  markRecovered(trigger: string): void {
    if (!this.observeTimer && !this.recoveryTimer) {
      return;
    }

    this.cancel(`recovered:${trigger}`);
  }

  /**
   * waiting / pause 后拉起”短观察窗 -> probe -> play -> 恢复超时升级”链路。
   *
   * @description
   * 同一时间仅保留一条恢复会话；重入时会先 cancel 旧会话，再启动新会话。
   */
  armRecovery(trigger: 'waiting' | 'pause'): void {
    if (!this.options.isEnabled()) {
      return;
    }

    this.cancel(`re-arm:${trigger}`);
    const currentSessionId = ++this.sessionId;

    this.observeTimer = globalTimerRegistry.setTimeout(
      TimerNamespace.PLAYER,
      async () => {
        this.observeTimer = null;
        if (this.options.isDisposed() || currentSessionId !== this.sessionId) {
          return;
        }

        if (this.options.isPlaybackHealthy()) {
          return;
        }

        const probeOk = await this.preflight(`${trigger}-observe`);
        if (this.options.isDisposed() || currentSessionId !== this.sessionId) {
          return;
        }

        if (!probeOk) {
          this.options.onEscalate({
            // 直播分包已弃用 STREAM_PENDING 轮询，统一升级到自动重试链路。
            mode: ActiveProbeEscalateModeValues.RETRY,
            trigger,
            reason: this.lastProbeFailureMessage || 'probe-failed'
          });
          return;
        }

        try {
          await this.options.play();
        } catch (error) {
          console.warn(`${this.logPrefix} 主动探测成功后调用 play() 失败，继续等待恢复确认`, {
            trigger,
            error: String(error)
          });
        }

        this.recoveryTimer = globalTimerRegistry.setTimeout(
          TimerNamespace.PLAYER,
          () => {
            this.recoveryTimer = null;
            if (this.options.isDisposed() || currentSessionId !== this.sessionId) {
              return;
            }

            if (this.options.isPlaybackHealthy()) {
              return;
            }

            this.options.onEscalate({
              // 直播分包已弃用 STREAM_PENDING 轮询，统一升级到自动重试链路。
              mode: ActiveProbeEscalateModeValues.RETRY,
              trigger,
              reason: 'probe-recovery-timeout'
            });
          },
          this.recoveryMs,
          'M3u8ActiveProbeRecovery-Recovery'
        );
      },
      this.observeMs,
      'M3u8ActiveProbeRecovery-Observe'
    );
  }

  /** 取消当前主动探测恢复流程，并使旧会话回调全部失效。 */
  cancel(reason: string): void {
    if (!this.observeTimer && !this.recoveryTimer) {
      return;
    }

    this.sessionId += 1;
    if (this.observeTimer) {
      globalTimerRegistry.clearTimeout(this.observeTimer);
      this.observeTimer = null;
    }

    if (this.recoveryTimer) {
      globalTimerRegistry.clearTimeout(this.recoveryTimer);
      this.recoveryTimer = null;
    }

    console.log(`${this.logPrefix} 取消主动探测恢复流程`, { reason });
  }

  /** 作用域销毁时统一清理。 */
  destroy(): void {
    this.cancel('destroy');
  }
}
