import { ref } from "vue";
import { IMChat, type IMChatConfig } from "@/utils/imSdkUtils/sdkUtils";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg"
import { CustomMessageTypeEnum } from "@/subPackages/Inquiry/types/IM";

/** 消息实例 */
let imChatInstance: IMChat;
/** 消息列表 */
const messageList = ref<any[]>([]);
/** 滚动到底部 */
const scrollIntoViewId = ref("");
/** 是否加载加载中 */
const loadMessage = ref(false);

setInterval(() => {
  console.log(messageList.value, "消息列表");
}, 10000);

export interface IMConversationDTO {
  /** 问诊状态。0=旧版本处方记录；1=待支付；2=待接诊；3=咨询中；4=已完成；5=已取消 */
  consultationStatus?: number;
  /** 会话ID */
  conversationId?: string;
  /** 医生ID */
  doctorId?: number;
  /** 医生头像 */
  doctorImg?: string;
  /** 医生IM用户ID */
  doctorImUserId?: string;
  /** 医生姓名 */
  doctorName?: string;
  /** 后台配置的问诊时长。单位分钟 */
  duration?: number;
  /** IM用户ID */
  imUserId: string;
  /** IM的用户签名 */
  imUserSig?: string;
  /** 接诊开始时间 */
  receiveStartTime?: string;
  /** 问诊单id */
  presId?: string;
}

const chatConversationDTO = ref<IMConversationDTO>({
  imUserId: "",
  consultationStatus: 0,
  conversationId: "",
  doctorId: 0,
  doctorImg: defaultAvatar,
  doctorImUserId: "",
})

export const useChat = () => {
  /**
   * 初始化IM
   * @param userId 用户id
   * @param userSig 用户签名（可选）
   */
  const chatInit = async (userId: string, userSig?: string) => {
    messageList.value = [];
    const params: IMChatConfig = {
      getIMComment: (res: any) => {
        console.log(res, "接收到消息在这里拼接");
        messageList.value.push(...res);
        scrollToElement();
      },
      userId,
      userSig: userSig || chatConversationDTO.value.imUserSig
    };
    imChatInstance = new IMChat(params);
    await imChatInstance.createIMInstance();
  };

  const getLoginUserID = (): String => {
    return imChatInstance.getLoginUserID();
  };

  /** 滚动到底部 */
  const scrollToElement = () => {
    setTimeout(() => {
      console.log("滚动到底部");

      scrollIntoViewId.value = "lastElement";
      setTimeout(() => {
        scrollIntoViewId.value = "";
      }, 1000);
    }, 200);
  };

  
  interface IMessageImg {
    orgin: string,
    orginCdn: string,
  }

  type MessagePayload<T extends CustomMessageTypeEnum> = T extends CustomMessageTypeEnum.TEXT 
    ? string 
    : T extends CustomMessageTypeEnum.IMG 
      ? IMessageImg 
      : never;

  /**
   * 发送消息
   * @param message 消息内容
   * @param type 消息类型 
   * @param message.orgin 图片消息原图路径
   * @param message.orginCdn 图片消息cdn路径
   */
  const sendMessage = <T extends CustomMessageTypeEnum>(
    message: MessagePayload<T>,
    type: T
  ) => {
    const payloadData = {
      fromUserType: 0,
      fromUserId: chatConversationDTO.value.imUserId,
      toUserType: 1,
      toUserId: chatConversationDTO.value.doctorImUserId,
      conversationId: chatConversationDTO.value.conversationId,
      ...(type === CustomMessageTypeEnum.TEXT
        ? { text: message }
        : {
            origin: (message as IMessageImg).orgin,
            originCdn: (message as IMessageImg).orginCdn,
          }),
    };
    imChatInstance.sendComment({
      payloadData: payloadData,
      toId: chatConversationDTO.value.doctorImUserId,
      type,
    });
  };

  /** 登录 */
  const imLogin = () => {
    return new Promise((resolve, reject) => {
      imChatInstance
      .login()
      .then(async () => {
        console.log("登录成功");
        console.log(getLoginUserID(), "用户ID");
        
        await imChatInstance.getHistoryMessage(
          `C2C${chatConversationDTO.value.doctorImUserId}`,
          chatConversationDTO.value.conversationId
        );
        resolve(true)
      })
      .catch((err: any) => {
        console.log(err, "登录失败");
        reject(err)
      });
    })
    
  };

  /** 跳转会话页 */
  const toChatPage = () => {};

  return {
    chatInit,
    messageList,
    toChatPage,
    getLoginUserID,
    imChatInstance,
    imLogin,
    sendMessage,
    scrollIntoViewId,
    scrollToElement,
    loadMessage,
    chatConversationDTO,
  };
};
