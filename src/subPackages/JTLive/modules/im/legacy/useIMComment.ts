/**
 * @module modules/im/legacy/useIMComment
 * @description IM 评论实例类（JTLive 独立版本）
 * @author JTLive Team
 * @date 2026-04-02
 * @deprecated 此类仅用于兼容旧代码，新代码请使用新架构
 *
 * @description
 * 基于 IMSDK 封装，提供直播评论功能。
 * 包括评论发送、消息处理、禁言管理、网络状态处理等。
 *
 * @features
 * - IM 初始化：SDK 配置、用户签名获取、群组加入
 * - 评论发送：内容验证、敏感词检测、成功提示
 * - 消息处理：消息解析、历史评论获取、回显展示
 * - 禁言管理：禁言成员列表查询
 * - 操作功能：删除评论、禁言用户
 * - 网络处理：网络断开检测、重连初始化
 * - 状态管理：就绪 Promise、等待初始化完成
 * - 事件监听：消息接收、踢出、群组成功、网络变化
 *
 * @class IMLiveInstance
 * - constructor: 初始化实例（课程ID、群组ID、直播类型）
 * - waitUntilReady: 等待就绪
 * - sendComment: 发送评论
 * - operateIMSendComment: 操作功能（删除/禁言）
 * - getMuteStatusByUserIdList: 获取禁言列表
 */

import type { Ref } from 'vue';
import { ref } from 'vue';
import { CommentTypeEnum, CommentUserEnum } from '@/services/api/S/comments';
import {
  genUserSign,
  imSendComment,
  getAppInfo,
  getBannedMemberList,
  IMLiveEventEnum,
  IMNetworkStateEnum
} from '@/subPackages/JTLive/services/api/im';
import { useMessages } from './useMessage';
import { IMSDK, type SDKConfigType } from './useIMSDK';

const { createMessageSuccess, createMessageError, createMessageWarning } = useMessages();

type commentDataType = {
  id: string;
  comment: string;
  img: string;
  groupMgrId: CommentUserEnum | string;
  nickName: string;
  type?: number;
  memberId?: string;
};

let loadUserSign = 0;
// 防止多次触发
const isBindUserId = ref<boolean>(false);
// 无网络
const isNotNetwork = ref<boolean>(false);

export class IMLiveInstance extends IMSDK {
  /** 课程库ID */
  private courseTplId: string;
  /** 群聊id */
  private imGroupId: string;
  /** 数据处理 */
  private getIMComment: (res: any) => void;
  /** 课程结束时间 */
  private playEndTime: string;
  /** 直播类型 */
  private liveType: 0 | 1;
  /** 首次初始化完成 Promise */
  private readyPromise: Promise<void>;
  private resolveReady!: () => void;
  private rejectReady!: (reason?: unknown) => void;
  private isReadySettled: boolean;
  /** 当前实例是否已被页面层放弃（超时/离房/重进） */
  private isDisposed: boolean;
  /** 调试实例编号，便于串联一次 IM 生命周期 */
  private readonly instanceDebugId: string;

  constructor(
    courseTplId: string,
    imGroupId: string,
    playEndTime: string,
    liveType: 0 | 1 = 0,
    getIMComment: (res: any) => void
  ) {
    super();
    this.isReadySettled = false;
    this.isDisposed = false;
    this.instanceDebugId = `IMLiveInstance:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    this.readyPromise = new Promise((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    this.courseTplId = courseTplId;
    this.imGroupId = imGroupId;
    this.playEndTime = playEndTime;
    this.liveType = liveType;
    this.getIMComment = getIMComment;
    console.log('[IMLiveInstance] 创建实例', this.getDebugMeta());
    this.onAddListener();
    void this.initAccount().catch((error) => {
      this.rejectReadyOnce(error);
    });
  }

  protected override isLifecycleCancelled(): boolean {
    return this.isDisposed;
  }

  waitUntilReady() {
    return this.readyPromise;
  }

  private getDebugMeta() {
    return {
      instanceDebugId: this.instanceDebugId,
      courseTplId: this.courseTplId,
      imGroupId: this.imGroupId,
      playEndTime: this.playEndTime,
      liveType: this.liveType,
      isDisposed: this.isDisposed,
      isReadySettled: this.isReadySettled,
    };
  }

  /**
   * 标记当前实例已失效。
   *
   * @description
   * 用于初始化超时、页面离开、重进直播间等场景。
   * 仅依赖 logout() 不足以覆盖“SDK 实例尚未创建，但异步 initAccount 仍在继续”的情况，
   * 因此需要额外的失效标记阻断后续 login / joinGroup 成功回调。
   */
  dispose(reason = 'IM 实例已销毁') {
    if (this.isDisposed) {
      console.warn('[IMLiveInstance] 重复 dispose，已忽略', {
        ...this.getDebugMeta(),
        reason,
      });
      return;
    }

    this.isDisposed = true;
    this.resetNetworkState();
    console.warn('[IMLiveInstance] 实例已标记失效', {
      ...this.getDebugMeta(),
      reason,
    });
    this.rejectReadyOnce(new Error(reason));
  }

  /**
   * 重置网络异常标记，用于前后台切换恢复时清除残留的网络错误状态。
   * IM SDK 在小程序退到后台时可能触发 NET_STATE_DISCONNECTED 但不会触发 NET_STATE_CONNECTED，
   * 导致 isNotNetwork 残留为 true，阻止评论发送。
   */
  resetNetworkState() {
    if (isNotNetwork.value) {
      isNotNetwork.value = false;
    }
  }

  private resolveReadyOnce() {
    if (this.isDisposed) {
      console.warn('[IMLiveInstance] 实例已失效，忽略 ready 回调', this.getDebugMeta());
      return;
    }

    if (this.isReadySettled) {
      return;
    }

    this.isReadySettled = true;
    console.log('[IMLiveInstance] readyPromise resolved', this.getDebugMeta());
    this.resolveReady();
  }

  private rejectReadyOnce(error: unknown) {
    if (this.isReadySettled) {
      return;
    }

    this.isReadySettled = true;
    console.warn('[IMLiveInstance] readyPromise rejected', {
      ...this.getDebugMeta(),
      error,
    });
    this.rejectReady(error instanceof Error ? error : new Error(String(error)));
  }

  /**
   * 初始化账号
   * @param isSdkid 是否请求sdkid 默认true
   */
  private async initAccount(isSdkid: boolean = true) {
    try {
      console.log('[IMLiveInstance] 开始初始化账号', {
        ...this.getDebugMeta(),
        isSdkid,
      });
      const params: SDKConfigType = this.sdkConfig;
      params.imGroupId = this.imGroupId;
      if (isSdkid) {
        params.SDK_APP_ID = await this.getAppIdInfo();
        this.assertLifecycleAvailable('after_get_app_info');
      }
      const { imUserId, userSig } = await this.getGenUserSign();
      this.assertLifecycleAvailable('after_get_user_sig');
      params.userID = imUserId;
      params.userSig = userSig;
      params.imGroupId = this.imGroupId;
      this.sdkConfigSet(params);
      console.log('[IMLiveInstance] 账号参数准备完成，开始初始化 SDK', {
        ...this.getDebugMeta(),
        sdkAppId: params.SDK_APP_ID,
        imUserId,
      });
      await this._initIM();
    } catch (error) {
      this.rejectReadyOnce(error);
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  onAddListener() {
    this.on(IMLiveEventEnum.MESSAGE_RECEIVED, (event) => {
      this.messageProcessFn(event);
    });
    this.on(IMLiveEventEnum.KICKED_OUT, () => {
      console.warn('[IMLiveInstance] 收到踢出事件，准备登出', this.getDebugMeta());
      this.logout();
    });
    this.on(IMLiveEventEnum.SUCCEED_GROUP, () => {
      if (this.isDisposed) {
        console.warn('[IMLiveInstance] 已失效实例收到加群成功事件，忽略后续处理', this.getDebugMeta());
        return;
      }
      console.log('[IMLiveInstance] 加群成功，开始拉取初始化消息', this.getDebugMeta());
      void this.initImSendComment();
      // void this.getMessageList();
      this.resolveReadyOnce();
    });
    this.on(IMLiveEventEnum.NET_STATE_CHANGE, (event) => {
      if (this.isDisposed) {
        console.warn('[IMLiveInstance] 已失效实例收到网络事件，忽略处理', {
          ...this.getDebugMeta(),
          event,
        });
        return;
      }
      console.log('[IMLiveInstance] 网络状态变化', {
        ...this.getDebugMeta(),
        event,
      });
      // 没有网络
      if (event == IMNetworkStateEnum.NET_STATE_DISCONNECTED) {
        isNotNetwork.value = true;
      }
      // 网络状态发生改变 连接成功
      if (event == IMNetworkStateEnum.NET_STATE_CONNECTED) {
        isNotNetwork.value = false;
        // 重新初始化
        this.anewInit();
      }
    });
  }

  /** 初始化保留对应信息 */
  private async initImSendComment() {
    try {
      const params = {
        data: {
          comment: this.sdkConfig.userID,
          imGroupId: this.sdkConfig.imGroupId,
          courseTplId: this.courseTplId,
          playEndTime: this.playEndTime,
          type: CommentTypeEnum.initStorage
        }
      };
      await imSendComment(params);
    } catch (e) {}
  }

  /**
   * 发送评论
   * @param data:commentDataType 评论相关信息
   */
  sendComment(data: commentDataType): Promise<string> {
    return new Promise(async (resolve, reject) => {
      try {
        if (!data.comment?.trim()) {
          createMessageWarning('请输入聊天信息内容');
          reject(new Error('请输入聊天信息内容'));
          return;
        }
        const commentId = await this.customSend(data);
        createMessageSuccess('评论成功');
        resolve(commentId);
      } catch (error) {
        let err = '评论失败' + error;
        if (err.includes('secure check error') || err.includes('80001') || err.includes('beat word')) {
          createMessageError('评论包含敏感词汇');
          reject(new Error('评论包含敏感词汇'));
          return;
        }
        createMessageError('评论失败' + error);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  /** 初始化评论（已屏蔽历史评论拉取） */
  // private async getMessageList() {
  //   return;
  //   try {
  //     const resp = await getHistoryComment(this.courseTplId, this.sdkConfig.imGroupId);
  //     const _temp = resp.filter((item) => item.type == CommentTypeEnum.comment && !item.isDeleted && item.comment);
  //     this.getIMComment(_temp);
  //   } catch (error) {
  //     createMessageError('获取评论异常' + error);
  //   }
  // }

  /** 评论加工回显 */
  private messageProcessFn(data) {
    // ✅ 兼容处理：支持两种传入格式
    // 格式 1: 直接传入消息数组 [msg1, msg2, ...]
    // 格式 2: 传入嵌套数组 [[msg1, msg2, ...]]（SDK 事件传递格式）
    let messageList = data;
    if (Array.isArray(data) && data.length === 1 && Array.isArray(data[0])) {
      messageList = data[0];
    }

    const comment = [];
    messageList.forEach((item) => {
      if (!item || typeof item !== 'object') {
        return;
      }

      let newItem;
      // ✅ 1. 优先处理 payload.data（TIM_CUSTOM_MSG 标准格式）
      if (item.payload?.data) {
        try {
          newItem = JSON.parse(item.payload.data);
          comment.push({
            ...newItem,
            id: item.ID || newItem?.id || '',
            imCommentId: newItem?.imCommentId || item.ID || newItem?.id || ''
          });
        } catch (e) {
          console.warn('[IMLiveInstance] 解析 payload.data 失败:', e);
        }
      }
      // ✅ 2. 处理 payload.userDefinedField（系统广播格式）
      else if (item.payload?.userDefinedField) {
        try {
          newItem = JSON.parse(item.payload.userDefinedField);
          comment.push({
            ...newItem,
            id: item.ID || newItem?.id || '',
            imCommentId: newItem?.imCommentId || item.ID || newItem?.id || ''
          });
        } catch (e) {
          console.warn('[IMLiveInstance] 解析 payload.userDefinedField 失败:', e);
        }
      }
      // ✅ 3. 兜底：处理直接传递的消息对象（无 payload 包装）
      // 兼容控制消息、部分特殊消息格式（如 type 22 商品上架提示）
      else if (item.type !== undefined || item.ID || item.comment) {
        comment.push({
          ...item,
          id: item.ID || item.id || '',
          imCommentId: item.imCommentId || item.ID || item.id || ''
        });
      }
    });
    this.getIMComment(comment);
  }

  /**
   * 相干功能操作 比如 禁言 删除
   * @param msgData 自定义相关信息对象
   */
  async operateIMSendComment(msgData): Promise<void> {
    return new Promise(async (resolve, reject) => {
      if (isNotNetwork.value) {
        reject(new Error('当前网络异常！'));
        return;
      }
      try {
        const params = {
          data: {
            courseTplId: this.courseTplId,
            imGroupId: this.sdkConfig.imGroupId,
            type: msgData.type,
            comment: msgData.comment
          }
        };
        if (msgData.type == CommentTypeEnum.delete || msgData.type == CommentTypeEnum.deleteAndBlock) {
          if (msgData.id) params.data['id'] = msgData.id.includes('-') ? '' : msgData.id;
          if (msgData.imCommentId) params.data['imCommentId'] = msgData.imCommentId ?? msgData.id;
        }
        if (msgData.type == CommentTypeEnum.deleteAndBlock) params.data['comment'] = msgData.memberId;
        await imSendComment(params);
        createMessageSuccess('操作成功');
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  /** 获取禁言成员列表 */
  async getMuteStatusByUserIdList() {
    try {
      const resp = await getBannedMemberList(this.courseTplId, this.liveType);
      return resp;
    } catch (error) {
      throw new Error(error);
    }
  }

  /**
   * 重新初始化IM账号
   * @param isout? 是否要走退出
   */
  private async anewInit() {
    // 重新初始化
    try {
      console.warn('[IMLiveInstance] 触发 IM 重新初始化', this.getDebugMeta());
      // logout() 会清空 eventMap，导致 onAddListener() 注册的自定义回调丢失
      // 保存自定义监听器，在 _initIM() 后恢复，确保消息和状态回调不丢失
      const savedListeners = new Map(this.eventMap);
      await this.logout();
      // 恢复自定义监听器（logout 已清空 eventMap，但 _initIM 的 bindIMSDkEvent 会重新绑定 SDK 层事件）
      savedListeners.forEach((callbacks, event) => {
        this.eventMap.set(event, callbacks);
      });
      await this._initIM();
    } catch (error) {
      console.warn(error);
      createMessageError(error);
    }
  }

  /** 获取IMSDK */
  private async getAppIdInfo() {
    try {
      const { appId } = await getAppInfo();
      return appId;
    } catch (e) {
      createMessageError('获取SDK_ID异常' + e);
      throw new Error('获取SDK_ID异常' + e);
    }
  }

  /** 获取IM密钥 */
  private async getGenUserSign() {
    try {
      const resp = await genUserSign();
      const { imUserId, userSig } = resp;
      // 重置请求次数
      loadUserSign = 0;
      return { imUserId, userSig };
    } catch (e) {
      loadUserSign++;
      if (loadUserSign >= 3) {
        createMessageError('IM密钥异常' + e);
        throw new Error('IM密钥异常' + e);
      } else {
        return this.getGenUserSign();
      }
    }
  }
}

/**
 * IM 评论 Hook 返回值
 */
export interface UseIMCommentReturn {
  imLiveInstance: Ref<IMLiveInstance | null>;
  isReady: Ref<boolean>;
  connect: () => Promise<void>;
  disconnect: () => void;
}

/**
 * IM 评论 Hook
 *
 * @deprecated
 * 此 Hook 仅用于兼容旧代码，新代码请直接使用 IMLiveInstance 类
 */
export function useIMComment(): UseIMCommentReturn {
  const imLiveInstance: Ref<IMLiveInstance | null> = ref(null);
  const isReady = ref(false);

  async function connect() {
    // TODO: 实现连接逻辑
    isReady.value = true;
  }

  function disconnect() {
    imLiveInstance.value = null;
    isReady.value = false;
  }

  return {
    imLiveInstance,
    isReady,
    connect,
    disconnect
  };
}
