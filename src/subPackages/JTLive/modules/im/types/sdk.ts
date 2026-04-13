/**
 * @module modules/im/types/sdk
 * @description IM SDK 类型定义 - 服务状态、网络状态、直播事件枚举
 * @author JTLive Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * IM 相关类型定义（JTLive 独立版本）。
 * 定义 IM 服务状态、网络状态、直播事件等枚举。
 *
 * @features
 * - 服务状态：IMServiceStatusEnum（isNotReady/Ready）
 * - 网络状态：IMNetworkStateEnum（DISCONNECTED/CONNECTED）
 * - 直播事件：IMLiveEventEnum（SDK_READY/MESSAGE_RECEIVED/KICKED_OUT等）
 *
 * @enum IMServiceStatusEnum
 * - isNotReady: 未就绪（值：0）
 * - Ready: 就绪（值：1）
 *
 * @enum IMNetworkStateEnum
 * - NET_STATE_DISCONNECTED: 没有网络
 * - NET_STATE_CONNECTED: 网络连接成功
 *
 * @enum IMLiveEventEnum
 * - SDK_READY: SDK 就绪
 * - SDK_NOT_READY: SDK 未就绪
 * - MESSAGE_RECEIVED: 接收到新消息
 * - KICKED_OUT: 账号登出
 * - NET_STATE_CHANGE: 监听网络事件
 * - LOAD_COMMENT: 加载评论
 * - SUCCEED_GROUP: 加入群聊成功
 */

/**
 * IM 服务状态枚举
 */
export const enum IMServiceStatusEnum {
  /** 未就绪 */
  isNotReady,
  /** 就绪 */
  Ready,
}

/**
 * IM 网络状态枚举
 */
export const enum IMNetworkStateEnum {
  /** 没有网络 */
  NET_STATE_DISCONNECTED = 'NET_STATE_DISCONNECTED',
  /** 网络连接成功 */
  NET_STATE_CONNECTED = 'NET_STATE_CONNECTED',
}

/**
 * IM 直播事件枚举
 */
export const enum IMLiveEventEnum {
  /** SDK 就绪 */
  SDK_READY = 'SDK_READY',
  /** SDK 未就绪 */
  SDK_NOT_READY = 'SDK_NOT_READY',
  /** 接收到新消息 */
  MESSAGE_RECEIVED = 'MESSAGE_RECEIVED',
  /** 账号登出 */
  KICKED_OUT = 'KICKED_OUT',
  /** 监听网络事件 */
  NET_STATE_CHANGE = 'NET_STATE_CHANGE',
  /** 加载评论 */
  LOAD_COMMENT = 'LOAD_COMMENT',
  /** 加入群聊成功 */
  SUCCEED_GROUP = 'SUCCEED_GROUP',
}
