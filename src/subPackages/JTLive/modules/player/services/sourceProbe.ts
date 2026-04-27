/**
 * @module modules/player/services/sourceProbe
 * @description 播放源主动探测
 * @author JTLive Team
 * @date 2026-04-26
 * @version 2.0.0
 *
 * @description
 * 当前仅用于小程序直播 m3u8 链路的”源可达性”判断：
 * - 探测成功 ≠ 已经开始播放
 * - 探测失败可作为”暂不适合继续 play/reload”的前置信号
 *
 * @changes v2.0.0
 *   - ✅ 使用统一常量配置 playerConstants
 */

import { M3U8_PROBE_TIMEOUT_MS } from '../playerConstants';

export interface SourceProbeOptions {
  url: string;
  timeoutMs?: number;
  method?: 'HEAD' | 'GET';
}

export interface SourceProbeResult {
  ok: boolean;
  statusCode: number;
  message: string;
  url: string;
  checkedAt: number;
}

/**
 * 主动探测播放源是否”当前可达”。
 *
 * @description
 * 这里只回答”源此刻能否访问”，不回答”播放器是否已经真正恢复播放”。
 * 因此它适合作为 m3u8 直播恢复前的前置探测，而不是最终播放成功依据。
 */
export function probeSource(options: SourceProbeOptions): Promise<SourceProbeResult> {
  const url = String(options.url || '').trim();
  const timeoutMs = options.timeoutMs ?? M3U8_PROBE_TIMEOUT_MS;
  const method = options.method ?? 'HEAD';

  if (!url) {
    return Promise.resolve({
      ok: false,
      statusCode: 0,
      message: 'empty-url',
      url,
      checkedAt: Date.now()
    });
  }

  return new Promise((resolve) => {
    uni.request({
      url,
      method,
      timeout: timeoutMs,
      success: (response) => {
        const statusCode = Number(response.statusCode || 0);
        resolve({
          ok: statusCode >= 200 && statusCode < 300,
          statusCode,
          message: statusCode >= 200 && statusCode < 300 ? 'ok' : `HTTP ${statusCode}`,
          url,
          checkedAt: Date.now()
        });
      },
      fail: (error) => {
        resolve({
          ok: false,
          statusCode: 0,
          message: String(error?.errMsg || 'request-failed'),
          url,
          checkedAt: Date.now()
        });
      }
    });
  });
}
