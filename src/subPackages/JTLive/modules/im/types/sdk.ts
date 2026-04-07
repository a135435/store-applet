/**
 * @module modules/im/types/sdk
 * @description IM 相关类型定义（JTLive 独立版本）
 * @date 2026-04-02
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
