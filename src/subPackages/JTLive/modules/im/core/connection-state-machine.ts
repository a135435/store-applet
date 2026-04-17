/**
 * @module modules/im/core/connection-state-machine
 * @description IM 连接有限状态机
 *
 * 管理IM连接的全生命周期状态，通过声明式转换表防止非法状态转换和竞态条件。
 * 参考 livecore-lite 的 ConnectionStateMachine 设计，适配 JTLive 架构。
 *
 * 状态流转：
 *   IDLE -> CONNECTING -> CONNECTED -> DISCONNECTED -> RECONNECTING -> CONNECTED
 *                       -> FAILED   -> RECONNECTING -> CONNECTED
 *                                                 -> FAILED -> IDLE(GIVE_UP)
 */

/** 连接状态枚举 */
export const enum ConnectionState {
  /** 空闲，未初始化 */
  IDLE = 'idle',
  /** 连接中 */
  CONNECTING = 'connecting',
  /** 已连接 */
  CONNECTED = 'connected',
  /** 已断开（主动断开或网络中断） */
  DISCONNECTED = 'disconnected',
  /** 重连中 */
  RECONNECTING = 'reconnecting',
  /** 连接失败（重试后仍失败） */
  FAILED = 'failed',
}

/** 连接事件枚举 */
export const enum ConnectionEvent {
  /** 发起连接 */
  CONNECT = 'connect',
  /** 连接成功 */
  SUCCESS = 'success',
  /** 连接失败 */
  FAIL = 'fail',
  /** 主动断开 */
  DISCONNECT = 'disconnect',
  /** 网络中断 */
  NETWORK_DOWN = 'network_down',
  /** 网络恢复 */
  NETWORK_UP = 'network_up',
  /** 开始重连 */
  START_RECONNECT = 'start_reconnect',
  /** 被踢出 */
  KICKED_OUT = 'kicked_out',
  /** 放弃重连 */
  GIVE_UP = 'give_up',
}

/** 状态转换表类型：Record<当前状态, Record<事件, 目标状态>> */
type StateTransitions = Record<ConnectionState, Partial<Record<ConnectionEvent, ConnectionState>>>

/** 状态转换日志条目 */
interface TransitionLogEntry {
  from: ConnectionState
  event: ConnectionEvent
  to: ConnectionState
  timestamp: number
}

/**
 * IM 连接有限状态机
 *
 * 核心特性：
 * - 声明式转换表：所有合法路径集中定义，不在表中的转换自动拒绝
 * - 重连计数：跟踪重连次数，超过上限后阻止继续重连
 * - 调试快照：提供 getSnapshot() 用于问题排查
 * - 转换日志：保留最近 20 条转换记录
 */
export class ConnectionStateMachine {
  private _state: ConnectionState = ConnectionState.IDLE
  private readonly _maxReconnectAttempts: number
  private _reconnectAttempts = 0
  private _transitionLog: TransitionLogEntry[] = []
  private readonly _maxLogEntries = 20

  /** 声明式状态转换表 */
  private static readonly TRANSITIONS: StateTransitions = {
    [ConnectionState.IDLE]: {
      [ConnectionEvent.CONNECT]: ConnectionState.CONNECTING,
    },
    [ConnectionState.CONNECTING]: {
      [ConnectionEvent.SUCCESS]: ConnectionState.CONNECTED,
      [ConnectionEvent.FAIL]: ConnectionState.FAILED,
      [ConnectionEvent.DISCONNECT]: ConnectionState.DISCONNECTED,
      [ConnectionEvent.NETWORK_DOWN]: ConnectionState.DISCONNECTED,
    },
    [ConnectionState.CONNECTED]: {
      [ConnectionEvent.DISCONNECT]: ConnectionState.DISCONNECTED,
      [ConnectionEvent.NETWORK_DOWN]: ConnectionState.DISCONNECTED,
      [ConnectionEvent.KICKED_OUT]: ConnectionState.DISCONNECTED,
    },
    [ConnectionState.DISCONNECTED]: {
      [ConnectionEvent.START_RECONNECT]: ConnectionState.RECONNECTING,
      [ConnectionEvent.NETWORK_UP]: ConnectionState.RECONNECTING,
      [ConnectionEvent.CONNECT]: ConnectionState.CONNECTING,
      [ConnectionEvent.GIVE_UP]: ConnectionState.IDLE,
    },
    [ConnectionState.RECONNECTING]: {
      [ConnectionEvent.SUCCESS]: ConnectionState.CONNECTED,
      [ConnectionEvent.FAIL]: ConnectionState.FAILED,
      [ConnectionEvent.GIVE_UP]: ConnectionState.IDLE,
      [ConnectionEvent.DISCONNECT]: ConnectionState.DISCONNECTED,
      [ConnectionEvent.NETWORK_DOWN]: ConnectionState.DISCONNECTED,
    },
    [ConnectionState.FAILED]: {
      [ConnectionEvent.START_RECONNECT]: ConnectionState.RECONNECTING,
      [ConnectionEvent.GIVE_UP]: ConnectionState.IDLE,
    },
  }

  constructor(maxReconnectAttempts = 5) {
    this._maxReconnectAttempts = maxReconnectAttempts
  }

  /** 获取当前状态 */
  getState(): ConnectionState {
    return this._state
  }

  /**
   * 执行状态转换
   * @param event 触发事件
   * @returns 是否转换成功
   */
  transition(event: ConnectionEvent): boolean {
    const currentTransitions = ConnectionStateMachine.TRANSITIONS[this._state]
    const targetState = currentTransitions?.[event]

    if (targetState === undefined) {
      console.warn(
        `[IM-FSM] 非法转换: ${this._state} + ${event}，当前状态: ${this._state}`,
      )
      return false
    }

    // 强制执行重连次数上限
    if (
      targetState === ConnectionState.RECONNECTING
      && this._reconnectAttempts >= this._maxReconnectAttempts
    ) {
      console.warn(
        `[IM-FSM] 重连次数已达上限 (${this._maxReconnectAttempts})，拒绝转换: ${this._state} + ${event}`,
      )
      return false
    }

    const from = this._state
    this._state = targetState

    // 重连计数管理
    if (targetState === ConnectionState.RECONNECTING) {
      this._reconnectAttempts++
    }
    if (targetState === ConnectionState.CONNECTED) {
      this._reconnectAttempts = 0
    }

    // 记录转换日志
    this._addLogEntry({ from, event, to: targetState, timestamp: Date.now() })

    console.log(`[IM-FSM] ${from} -> ${targetState} (${event})`)
    return true
  }

  /** 是否可以继续重连 */
  canReconnect(): boolean {
    const allowedStates: ConnectionState[] = [
      ConnectionState.DISCONNECTED,
      ConnectionState.FAILED,
    ]
    return (
      allowedStates.includes(this._state)
      && this._reconnectAttempts < this._maxReconnectAttempts
    )
  }

  /** 获取当前重连次数 */
  getReconnectAttempts(): number {
    return this._reconnectAttempts
  }

  /** 重置状态机到初始状态 */
  reset(): void {
    this._state = ConnectionState.IDLE
    this._reconnectAttempts = 0
    this._transitionLog = []
  }

  /** 获取调试快照 */
  getSnapshot(): {
    state: ConnectionState
    reconnectAttempts: number
    maxReconnectAttempts: number
    recentTransitions: TransitionLogEntry[]
  } {
    return {
      state: this._state,
      reconnectAttempts: this._reconnectAttempts,
      maxReconnectAttempts: this._maxReconnectAttempts,
      recentTransitions: [...this._transitionLog],
    }
  }

  /** 记录转换日志 */
  private _addLogEntry(entry: TransitionLogEntry): void {
    this._transitionLog.push(entry)
    if (this._transitionLog.length > this._maxLogEntries) {
      this._transitionLog.shift()
    }
  }
}
