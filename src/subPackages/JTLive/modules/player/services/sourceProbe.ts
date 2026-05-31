/**
 * @module modules/player/services/sourceProbe
 * @description 播放源主动探测
 * @author JTLive Team
 * @date 2026-04-26
 * @version 2.1.0
 *
 * @description
 * 当前仅用于小程序直播 m3u8 链路的"源可达性"判断：
 * - 探测成功 ≠ 已经开始播放
 * - 探测失败可作为"暂不适合继续 play/reload"的前置信号
 *
 * @changes v2.1.0
 *   - HEAD 失败后在同一超时预算内自动降级为 GET，兼容不支持 HEAD 的 CDN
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
 * 发起单次探测请求
 */
function singleProbe(
  url: string,
  method: 'HEAD' | 'GET',
  timeoutMs: number,
  useRange = false,
): Promise<SourceProbeResult> {
  return new Promise((resolve) => {
    const header: Record<string, string> = {}
    // 非 m3u8 场景如需控制流量，可显式开启 Range 只读首字节。
    if (method === 'GET' && useRange) {
      header['Range'] = 'bytes=0-0'
    }
    uni.request({
      url,
      method,
      timeout: timeoutMs,
      header,
      success: (response) => {
        const statusCode = Number(response.statusCode || 0)
        // 206 Partial Content 也视为成功（GET + Range 的响应）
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

/**
 * 主动探测播放源是否"当前可达"。
 *
 * @description
 * 先尝试 HEAD 请求（轻量），失败后在同一超时预算内自动降级为 GET。
 * 部分CDN不支持 HEAD 访问 m3u8 playlist，GET 降级确保兼容性。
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

  // 非 HEAD 请求直接执行
  if (method !== 'HEAD') {
    return singleProbe(url, method, timeoutMs);
  }

  const startedAt = Date.now();
  const getRemainingTimeout = () => Math.max(1, timeoutMs - (Date.now() - startedAt));

  // HEAD 使用较短超时，避免部分 CDN 对 HEAD 不返回导致耗尽总预算后 GET 无机会执行
  const headTimeoutMs = Math.min(1000, Math.floor(timeoutMs / 2));

  // HEAD → 失败时降级 GET，共用同一个总超时预算
  return singleProbe(url, 'HEAD', headTimeoutMs).then((result) => {
    if (result.ok) return result;

    const remainingTimeoutMs = getRemainingTimeout();
    if (remainingTimeoutMs <= 1) {
      return result;
    }

    // HEAD 失败（包括 405 Method Not Allowed、网络错误等），降级为 GET。
    // m3u8 playlist 通常较小，普通 GET 比 Range GET 更兼容部分 CDN。
    return singleProbe(url, 'GET', remainingTimeoutMs);
  });
}
