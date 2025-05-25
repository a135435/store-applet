<template>
  <InquiryCountDown :time="endTime" :status="chatConversationDTO.consultationStatus" @end="endTimeFn" />
  <scroll-view
    scroll-y
    :style="scrollViewStyle"
    :scroll-into-view="scrollIntoViewId"
    scroll-with-animation
    @scrolltoupper="msgLoadMore"
    upper-threshold="100"
  >

    <view class="inquiry-chat-content" @touchstart="onTouchstart" >
      <LoadLoading :show="messageLoadInfo.loading" :status="messageLoadInfo.loadStatus as 'loading' | 'noData'" />
      <MessageContainer v-for="(item,index) in messageList" :key="item.ID" :message="item" :lastMessageTime="messageList[index-1]?.time || 0" />
      <view id="lastElement"></view>
    </view>
  </scroll-view>
  <ChatField
    v-if="chatConversationDTO.consultationStatus == InquiryStatusEnum.CONSULTING"
    v-model:isOpenAddImage="isOpenAddImage"
    @onInputFocus="onInputFocus"
  />
</template>
<script setup lang="ts">
import { computed, watch, ref, nextTick } from "vue";
import InquiryCountDown from "@/subPackages/Inquiry/components/inquiryCountDown.vue";
import MessageContainer from "@/subPackages/Inquiry/components/messageContainer.vue";
import ChatField from "@/subPackages/Inquiry/inquiryChat/components/chatField.vue";
import LoadLoading from "@/components/LoadLoading/index.vue";
import { messageFlowEnum } from "@/enum/inquiryEnum";
import { readLastMessage } from "@/services/api/chat";
import { onUnload, onShow } from "@dcloudio/uni-app";
import dayjs from "dayjs";
import userRectInfo from "@/hooks/useRectInfo";
const { getRectSizeInfo, rectInfo } = userRectInfo();
import { InquiryStatusEnum } from "@/enum/inquiryEnum";
import { useChat } from "@/hooks/useChat";
const { messageList, scrollToElement, scrollIntoViewId, chatConversationDTO, imChatInstance, msgLoadMore, messageLoadInfo } = useChat()
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
const userStore = useUserInfoStoreWithoutSetup();
const { info } = storeToRefs(userStore);
const isOpenAddImage = ref(false);

/** 倒计时结束问诊状态扭转到已完成 */
const endTimeFn = () => {
  chatConversationDTO.value.consultationStatus = InquiryStatusEnum.COMPLETED
  // 两秒钟后不再接收消息
  setTimeout(() => {
    imChatInstance.value.consultationStatus = InquiryStatusEnum.COMPLETED
  }, 2000);
  
}

/** 计算结束时间*/
const endTime = computed(() => {
    return dayjs(chatConversationDTO.value.receiveStartTime).add(chatConversationDTO.value.duration, 'minutes').format('YYYY-MM-DD HH:mm:ss')
})


const onTouchstart = (e: any) => {
    isOpenAddImage.value = false;
}

const onInputFocus = (e: any) => {
  scrollToElement();
};

const scrollViewStyle = computed(() => {
    scrollToElement();
    /** 是否问诊中 */
    const isConsulting = chatConversationDTO.value.consultationStatus == InquiryStatusEnum.CONSULTING
  return {
    height: `calc(100vh - 44rpx - ${rectInfo.value.safeAreaBottom}rpx  - ${ isConsulting ? isOpenAddImage.value ? "372rpx" : "120rpx" : "0rpx"})`,
    transition: "all 0.2s ease-in-out",
  };
});

onShow(() => {
  getRectSizeInfo();
  uni.setNavigationBarTitle({
    title: `${chatConversationDTO.value.doctorName}医生`
  })
});

onUnload(() => {
  /* 此处告诉后端最后一条消息id */
  chatConversationDTO.value = {
    imUserId: "",
    consultationStatus: 0,
    conversationId: "",
    doctorId: 0,
    doctorImg: "",
    doctorImUserId: "",
  } 
  readLastMessage({
    data:{
      conversationId: chatConversationDTO.value.conversationId,
      msgId:messageList.value[messageList.value.length - 1].ID,
      contactUserId:chatConversationDTO.value.doctorId,
      userId:info.value.id,
      userType:0
    }
  })
});
</script>

<style lang="scss" scoped>
@import "../css/dialogueStyle.scss";
.inquiry-chat-content {
  padding: 24rpx;
  box-sizing: border-box;
}
</style>
<style>
page {
  background-color: #f8f8f8;
}
</style>
