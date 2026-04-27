/**
 * @module components/player/utils/createMiniProgramCustomContext
 * @description 小程序原生播放器上下文桥接工具
 * @author JTLive Team
 * @date 2026-04-26
 */

import type { LivePlayerContext } from '@/subPackages/JTLive/modules/player/types'

interface CreateMiniProgramCustomContextOptions {
  playerId: string
  componentInstance: any
  playerType: 'live-player' | 'video'
  logPrefix: string
}

/**
 * 创建小程序原生播放器上下文的 Promise 化桥接层。
 *
 * @description
 * 小程序 `video` / `live-player` 原生上下文方法风格并不完全一致：
 * - 有的只收 callback
 * - 有的可能直接返回 Promise
 *
 * 这里统一包装成页面层可直接 await 的接口，减少 BasePlayer / Mp4PlaybackPlayer
 * 里到处写原生兼容分支。
 */
export function createMiniProgramCustomContext(
  options: CreateMiniProgramCustomContextOptions
): Partial<LivePlayerContext> {
  const uniAny = uni as any
  const nativeContext =
    options.playerType === 'video'
      ? uniAny.createVideoContext(options.playerId, options.componentInstance)
      : uniAny.createLivePlayerContext(options.playerId, options.componentInstance)

  /**
   * 调用原生上下文方法，并统一兼容 callback / Promise 两种返回风格。
   */
  const callNativeContext = (method: string, callbackOptions?: any, ...args: any[]) => {
    return new Promise<void>((resolve, reject) => {
      if (!nativeContext || typeof nativeContext[method] !== 'function') {
        console.warn(`[${options.logPrefix}] MP 上下文不支持方法: ${method}`)
        callbackOptions?.success?.()
        resolve()
        return
      }

      try {
        const result = nativeContext[method](...args)

        if (result && typeof result.then === 'function') {
          result
            .then(() => {
              callbackOptions?.success?.()
              resolve()
            })
            .catch((error: any) => {
              console.error(`[${options.logPrefix}] MP context.${method}() 失败:`, error)
              callbackOptions?.fail?.(error)
              reject(error)
            })
          return
        }

        callbackOptions?.success?.()
        resolve()
      }
      catch (error) {
        console.error(`[${options.logPrefix}] MP context.${method}() 异常:`, error)
        callbackOptions?.fail?.(error)
        reject(error)
      }
    })
  }

  return {
    play: (callbackOptions: any) => callNativeContext('play', callbackOptions),
    pause: (callbackOptions: any) => callNativeContext('pause', callbackOptions),
    stop: (callbackOptions: any) => callNativeContext('stop', callbackOptions),
    seek: (position: number, callbackOptions: any) =>
      callNativeContext('seek', callbackOptions, position),
    setVolume: () => {
      // 小程序原生上下文无统一 setVolume 能力，保持 no-op
    },
    mute: (callbackOptions: any) => {
      if (nativeContext && typeof nativeContext.mute === 'function') {
        callNativeContext('mute', callbackOptions, { muted: callbackOptions?.muted !== false }).catch(() => {})
        return
      }
      callbackOptions?.success?.()
    },
    requestFullScreen: (callbackOptions: any) =>
      callNativeContext('requestFullScreen', callbackOptions),
    exitFullScreen: (callbackOptions: any) => callNativeContext('exitFullScreen', callbackOptions),
    snapshot: (callbackOptions: any) => {
      if (nativeContext && typeof nativeContext.snapshot === 'function') {
        try {
          nativeContext.snapshot({
            success: (res: any) => callbackOptions?.success?.(res),
            fail: (error: any) => callbackOptions?.fail?.(error),
          })
        }
        catch (error) {
          callbackOptions?.fail?.(error)
        }
        return
      }

      callbackOptions?.fail?.({ errMsg: 'Not supported' })
    },
  }
}
