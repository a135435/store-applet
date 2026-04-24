/**
 * @module modules/im/legacy/useIMSDK
 * @description IM SDK 封装类（JTLive 独立版本）
 * @author JTLive Team
 * @date 2026-04-02
 *
 * @description
 * 腾讯云 IM SDK 的封装类，提供 IM 连接、消息发送、事件监听等功能。
 * 用于直播间 IM 消息通信场景。
 *
 * @features
 * - SDK 初始化：动态加载 TIM SDK、创建实例、登录
 * - 群组管理：加入群聊、群组 ID 管理
 * - 消息发送：自定义消息发送、消息 ID 返回
 * - 事件系统：SDK 就绪、消息接收、踢出、网络状态
 * - 生命周期：登录、退出、销毁
 * - 事件监听：on/removeListener/emits 方法
 * - 状态管理：IMServiceStatusEnum 状态枚举
 * - 网络状态：IMNetworkStateEnum 网络状态枚举
 *
 * @class IMSDK
 * - constructor: 构造函数（SDK 配置）
 * - login: 登录 IM 并加入群聊
 * - logout: 退出 IM 并清理资源
 * - joinGroup: 加入群聊
 * - customSend: 发送自定义消息
 * - on/removeListener: 事件监听管理
 *
 * @events IMLiveEventEnum
 * - SDK_READY: SDK 就绪
 * - SDK_NOT_READY: SDK 未就绪
 * - MESSAGE_RECEIVED: 收到消息
 * - KICKED_OUT: 被踢出
 * - NET_STATE_CHANGE: 网络状态变化
 * - SUCCEED_GROUP: 加群成功
 */

import { isArray, isFunction, isNullOrUnDef } from '@/utils/isUtils'
import { loadIMSDK } from '@/utils/vendors/im-chat2'

import {
  IMServiceStatusEnum,
  IMNetworkStateEnum,
  IMLiveEventEnum,
} from '../types/sdk'

export type SDKConfigType = {
  SDK_APP_ID: number
  userID: string
  userSig: string
  imGroupId: string
}

type TencentCloudChatStatic = typeof import('@tencentcloud/lite-chat')['default']
type ChatSDK = ReturnType<TencentCloudChatStatic['create']>

export class IMSDK {
  private _instance: ChatSDK
  private _tim: TencentCloudChatStatic
  // SDK 初始化状态
  private IMS_status: {
    status: IMServiceStatusEnum
  }
  /** SDK_ID */
  protected sdkConfig: SDKConfigType
  /** 自定义事件方法 */
  protected eventMap: Map<IMLiveEventEnum, Function[]>
  /** 绑定的 SDK 事件处理器引用，用于正确移除监听 */
  private boundHandlers: {
    onSdkReady?: () => void
    onSdkNotReady?: () => void
    onMessageReceived?: (event: any) => void
    onKickedOut?: (event: any) => void
    onNetStateChange?: (event: any) => void
  } = {}
  /** SDK 事件是否已绑定，防止重复绑定导致消息重复处理 */
  private _isSDKEventsBound = false

  constructor(sdkConfig?: SDKConfigType) {
    if (sdkConfig?.imGroupId) {
      this.sdkConfig = sdkConfig
      void this._initIM().catch((error) => {
        console.error('[IMSDK] 初始化失败:', error)
      })
    }
    else {
      this.sdkConfig = {
        imGroupId: '',
        SDK_APP_ID: 0,
        userID: '',
        userSig: '',
      }
    }
    this.eventMap = new Map()
  }

  /**
   * 当前生命周期是否已被上层取消。
   *
   * @description
   * 默认返回 false，子类可覆盖此钩子，在异步初始化链路中注入“已销毁/已放弃”判定。
   * 典型场景：弱网超时后页面已放弃当前 IM 会话，但底层 login / joinGroup Promise 可能在网络恢复后继续完成。
   */
  protected isLifecycleCancelled(): boolean {
    return false
  }

  protected assertLifecycleAvailable(stage: string): void {
    if (this.isLifecycleCancelled()) {
      console.warn('[IMSDK] 生命周期已取消，终止后续初始化链路', {
        stage,
        sdkAppId: this.sdkConfig.SDK_APP_ID,
        userID: this.sdkConfig.userID,
        imGroupId: this.sdkConfig.imGroupId,
      })
      throw new Error(`IM 会话已失效（${stage}）`)
    }
  }

  /** 初始化 */
  protected async _initIM() {
    this.assertLifecycleAvailable('before_load_sdk')
    console.log('[IMSDK] 开始加载腾讯 IM SDK', {
      sdkAppId: this.sdkConfig.SDK_APP_ID,
      userID: this.sdkConfig.userID,
      imGroupId: this.sdkConfig.imGroupId,
    })
    this.IMS_status = { status: IMServiceStatusEnum.isNotReady }
    this._tim = await loadIMSDK()
    this.assertLifecycleAvailable('after_load_sdk')
    console.log('[IMSDK] 腾讯 IM SDK 加载完成，开始创建实例', {
      sdkAppId: this.sdkConfig.SDK_APP_ID,
      userID: this.sdkConfig.userID,
      imGroupId: this.sdkConfig.imGroupId,
    })
    this._instance = this._tim.create({ SDKAppID: this.sdkConfig.SDK_APP_ID })
    // this._instance.registerPlugin({'tim-upload-plugin': TIMUploadPlugin})
    this.bindIMSDkEvent()
    this.assertLifecycleAvailable('before_login')
    await this.login(this.sdkConfig.userID, this.sdkConfig.userSig)
  }

  /**
   * 登录 IM 并加入群聊
   * @param userId IM 用户 id
   * @param userSig IM 用户密钥
   */
  async login(userID, userSig) {
    try {
      this.assertLifecycleAvailable('before_sdk_login')
      console.log('[IMSDK] 开始执行 SDK login', {
        userID,
        imGroupId: this.sdkConfig.imGroupId,
      })
      await this._instance.login({ userID, userSig })
      this.assertLifecycleAvailable('after_sdk_login')
      console.log('[IMSDK] SDK login 成功，准备 joinGroup', {
        userID,
        imGroupId: this.sdkConfig.imGroupId,
      })
      if (!this.sdkConfig.imGroupId) {
      }
      await this.joinGroup(this.sdkConfig.imGroupId)
    }
    catch (err) {
      throw err instanceof Error ? err : new Error(String(err))
    }
  }

  /** 修改 sdkConfig 配置信息 */
  protected sdkConfigSet(sdkConfig: SDKConfigType) {
    this.sdkConfig = sdkConfig
  }

  /** 退出 IM */
  async logout() {
    if (!this._tim || !this._instance)
      return
    try {
      console.log('[IMSDK] 开始销毁 SDK 实例', {
        userID: this.sdkConfig.userID,
        imGroupId: this.sdkConfig.imGroupId,
      })
      // 使用保存的引用正确移除事件监听
      if (this.boundHandlers.onSdkReady) {
        this._instance.off(this._tim.EVENT.SDK_READY, this.boundHandlers.onSdkReady)
      }
      if (this.boundHandlers.onSdkNotReady) {
        this._instance.off(this._tim.EVENT.SDK_NOT_READY, this.boundHandlers.onSdkNotReady)
      }
      if (this.boundHandlers.onMessageReceived) {
        this._instance.off(this._tim.EVENT.MESSAGE_RECEIVED, this.boundHandlers.onMessageReceived)
      }
      if (this.boundHandlers.onKickedOut) {
        this._instance.off(this._tim.EVENT.KICKED_OUT, this.boundHandlers.onKickedOut)
      }
      if (this.boundHandlers.onNetStateChange) {
        this._instance.off(this._tim.EVENT.NET_STATE_CHANGE, this.boundHandlers.onNetStateChange)
      }

      await this._instance.destroy()
      // 清除自定义监听事件
      this.eventMap.clear()
      // 清除绑定处理器引用
      this.boundHandlers = {}
      // 重置 SDK 事件绑定标志
      this._isSDKEventsBound = false
      this._instance = null
      console.log('[IMSDK] SDK 实例销毁完成', {
        userID: this.sdkConfig.userID,
        imGroupId: this.sdkConfig.imGroupId,
      })
    }
    catch (err) {
      console.warn('[IMSDK] SDK 实例销毁失败', {
        userID: this.sdkConfig.userID,
        imGroupId: this.sdkConfig.imGroupId,
        err,
      })
    }
  }

  /**
   * 加入频道
   * @param groupID 群聊 ID
   */
  async joinGroup(groupID) {
    try {
      this.assertLifecycleAvailable('before_join_group')
      console.log('[IMSDK] 开始 joinGroup', {
        userID: this.sdkConfig.userID,
        groupID,
      })
      await this._instance.joinGroup({ groupID })
      this.assertLifecycleAvailable('after_join_group')
      console.log('[IMSDK] joinGroup 成功', {
        userID: this.sdkConfig.userID,
        groupID,
      })
      this.emits(IMLiveEventEnum.SUCCEED_GROUP)
    }
    catch (e) {
      console.warn('加入群组失败' + e)
      throw e instanceof Error ? e : new Error(String(e))
    }
  }

  /**
   * 自定义发送
   * @param data 自定义数据
   * @param type 消息类型 默认群组 TIM.TYPES.CONV_GROUP
   * @param toId 信息指向 ID 默认群聊 id
   * @returns 返回对应发送成功 IM 评论 ID
   */
  protected async customSend(data, type?, toId?) {
    const JSONConData = JSON.stringify(data)
    const message = this._instance.createCustomMessage({
      to: toId ? toId : this.sdkConfig.imGroupId,
      conversationType: type ? type : this._tim.TYPES.CONV_GROUP,
      payload: {
        data: JSONConData,
        description: '',
        extension: '',
      },
    })
    try {
      const imResponse = await this._instance.sendMessage(message)
      return imResponse.data.message.ID
    }
    catch (error) {
      throw Error(error) // 这里会把错误抛出，确保捕获
    }
  }

  /** 初始事件监听 */
  private bindIMSDkEvent() {
    // 幂等保护：防止重复绑定 SDK 事件
    if (this._isSDKEventsBound) {
      return
    }
    // 保存绑定引用以便正确移除
    this.boundHandlers.onSdkReady = () => {
      this.IMS_status.status = IMServiceStatusEnum.Ready
      this.emits(IMLiveEventEnum.SDK_READY)
    }
    this.boundHandlers.onSdkNotReady = () => {
      this.IMS_status.status = IMServiceStatusEnum.isNotReady
      this.emits(IMLiveEventEnum.SDK_NOT_READY)
    }
    this.boundHandlers.onMessageReceived = (event: any) => {
      this.emits(IMLiveEventEnum.MESSAGE_RECEIVED, [event.data])
    }
    this.boundHandlers.onKickedOut = () => {
      this.emits(IMLiveEventEnum.KICKED_OUT)
    }
    this.boundHandlers.onNetStateChange = (event: any) => {
      const state = event.data.state === this._tim.TYPES.NET_STATE_DISCONNECTED
        ? IMNetworkStateEnum.NET_STATE_DISCONNECTED
        : event.data.state === this._tim.TYPES.NET_STATE_CONNECTED
          ? IMNetworkStateEnum.NET_STATE_CONNECTED
          : ''
      this.emits(IMLiveEventEnum.NET_STATE_CHANGE, [state])
    }

    // 使用保存的引用绑定事件
    this._instance.on(this._tim.EVENT.SDK_READY, this.boundHandlers.onSdkReady)
    this._instance.on(this._tim.EVENT.SDK_NOT_READY, this.boundHandlers.onSdkNotReady)
    this._instance.on(this._tim.EVENT.MESSAGE_RECEIVED, this.boundHandlers.onMessageReceived)
    this._instance.on(this._tim.EVENT.KICKED_OUT, this.boundHandlers.onKickedOut)
    this._instance.on(this._tim.EVENT.NET_STATE_CHANGE, this.boundHandlers.onNetStateChange)
    this._isSDKEventsBound = true
  }

  /** 添加事件监听 */
  on(event: IMLiveEventEnum, callback: Function) {
    const _temp = this.eventMap.get(event)
    if (isArray(_temp)) {
      if (!_temp.includes(callback)) {
        _temp.push(callback)
        this.eventMap.set(event, _temp)
      }
    }
    else {
      this.eventMap.set(event, [callback])
    }
  }

  /** 解除事件绑定回调 */
  removeListener(event: IMLiveEventEnum, callback?: Function) {
    const _temp = this.eventMap.get(event)
    if (_temp) {
      if (isNullOrUnDef(callback)) {
        this.eventMap.delete(event)
      }
      else {
        if (isArray(_temp)) {
          const index = _temp.findIndex(item => item === callback)
          if (index !== -1) {
            _temp.splice(index, 1)
          }
          this.eventMap.set(event, _temp)
        }
        else {
          this.eventMap.delete(event)
        }
      }
    }
  }

  /** 触发事件绑定回调 */
  private emits(event: IMLiveEventEnum, args: Array<any> = []) {
    const _temp = this.eventMap.get(event)
    if (_temp && isArray(_temp) && _temp.length) {
      _temp.forEach((fn) => {
        isFunction(fn) && fn(...args)
      })
    }
  }
}
