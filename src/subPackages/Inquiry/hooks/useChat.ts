import { ref } from "vue";
import { IMChat, type IMChatConfig } from "@/subPackages/Inquiry/utils/imSdkUtils/sdkUtils";

import { CustomMessageTypeEnum } from "@/subPackages/Inquiry/types/IM";
/** 问诊医生信息 */
const inquiryDoctorInfo = ref<any>({
  doctorImUserId: "",
  conversationId: "",
  userSig: "",
});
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
      userSig,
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

  /** 发送消息 */
  const sendMessage = (message: string, type: CustomMessageTypeEnum) => {
    const payloadData = {
      fromUserType: 0,
      fromUserId: 1111,
      toUserType: 1,
      toUserId: 1111,
      conversationId: 11111111,
      ...(type === CustomMessageTypeEnum.TEXT
        ? { text: message }
        : {
            origin: message,
          }),
    };
    imChatInstance.sendComment({
      payloadData: payloadData,
      toId: inquiryDoctorInfo.value.doctorImUserId,
      type,
    });
  };

  /** 登录 */
  const imLogin = () => {
    imChatInstance
      .login()
      .then(async () => {
        console.log("登录成功");
        console.log(getLoginUserID(), "用户ID");
        await imChatInstance.getHistoryMessage(
          `C2C${inquiryDoctorInfo.value.doctorImUserId}`
        );
        const { RouteName } = await import("@/routes/enums/routeNameEnum")  
        const {  redirectTo } = await import("@/routes/utils/navigateUtils") ;
        redirectTo({
          url: RouteName.InquiryChat,
        })
      })
      .catch((err: any) => {
        console.log(err, "登录失败");
      });
  };

  /** 跳转会话页 */
  const toChatPage = () => {};

  return {
    chatInit,
    messageList,
    toChatPage,
    inquiryDoctorInfo,
    getLoginUserID,
    imChatInstance,
    imLogin,
    sendMessage,
    scrollIntoViewId,
    scrollToElement,
    loadMessage,
  };
};
