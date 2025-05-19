// 定义事件枚举
export enum IMLiveEventEnum {
  SDK_READY = 'SDK_READY',
  SDK_NOT_READY = 'SDK_NOT_READY',
  /**接收到新得信息 */
  MESSAGE_RECEIVED = 'MESSAGE_RECEIVED',
  /**账号登出 */
  KICKED_OUT = 'KICKED_OUT',
  /**监听网络事件 */
  NET_STATE_CHANGE = 'NET_STATE_CHANGE',
  /**加载评论 */
  LOAD_COMMENT = 'LOAD_COMMENT', 
  /**加入群聊成功 */
  SUCCEED_GROUP = 'SUCCEED_GROUP', 
}

// 定义网络状态枚举
export enum IMNetworkStateEnum {
  /**没有网络 */
  NET_STATE_DISCONNECTED = 'NET_STATE_DISCONNECTED',
  /**网络连接成功 */
  NET_STATE_CONNECTED = 'NET_STATE_CONNECTED',
}

export const enum IMServiceStatusEnum{
    isNotReady,
    Ready
}

/** 自定义消息类型 */
export enum CustomMessageTypeEnum{
    // TEXT/IMG/PRES_CARD/FORMULARY_CARD/SYS
    TEXT = 'TEXT',
    IMG = 'IMG',
    PRES_CARD = 'PRES_CARD',
    FORMULARY_CARD = 'FORMULARY_CARD',
    SYS = 'SYS',
}

