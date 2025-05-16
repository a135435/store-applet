<template>
  <InquiryCountDown :time="1747224000000" :status="0" />
  <scroll-view
    scroll-y
    :style="scrollViewStyle"
    :scroll-into-view="scrollIntoViewId"
    @scroll="onScroll"
  >
    <view class="inquiry-chat-content" @touchstart="onTouchstart" >
      <TimeStamp :time="1747224000000" />
      <MessageContainer :flow="messageFlowEnum.out" />
      <MessageContainer :flow="messageFlowEnum.system" />
      <MessageContainer :flow="messageFlowEnum.system" />
      <MessageContainer :flow="messageFlowEnum.system" />
      <MessageContainer :flow="messageFlowEnum.system" />
      <MessageContainer :flow="messageFlowEnum.system" />
      <MessageContainer :flow="messageFlowEnum.out" />
      <view id="lastElement"></view>
    </view>
  </scroll-view>
  <ChatField
    v-model:isOpenAddImage="isOpenAddImage"
    @onInputFocus="onInputFocus"
  />
</template>
<script setup lang="ts">
import { computed, watch, ref, nextTick } from "vue";
import InquiryCountDown from "@/subPackages/Inquiry/components/inquiryCountDown.vue";
import MessageContainer from "@/subPackages/Inquiry/components/messageContainer.vue";
import TimeStamp from "@/subPackages/Inquiry/components/timeStamp.vue";
import ChatField from "@/subPackages/Inquiry/inquiryChat/components/chatField.vue";
import { messageFlowEnum } from "@/subPackages/Inquiry/type";
import { doctorRecommend } from "@/services/api/inquiry";
import { onUnload, onShow } from "@dcloudio/uni-app";
import userRectInfo from "@/hooks/useRectInfo";
const { getRectSizeInfo, rectInfo } = userRectInfo();

const isOpenAddImage = ref(false);

const scrollIntoViewId = ref("");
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

/** 触发滚动 */
const onScroll = (e: any) => {
//   isOpenAddImage.value = false;
};

const onTouchstart = (e: any) => {
    isOpenAddImage.value = false;
}

const onInputFocus = (e: any) => {
  scrollToElement();
};

const scrollViewStyle = computed(() => {
    scrollToElement();
  return {
    height: `calc(100vh - 40rpx - ${rectInfo.value.safeAreaBottom}rpx - 120rpx - ${isOpenAddImage.value ? "252rpx" : "0rpx"})`,
    transition: "all 0.2s ease-in-out",
  };
});

onShow(() => {
  getRectSizeInfo();
  setTimeout(() => {
    scrollToElement();
  }, 1000);
});

onUnload(() => {
  /* 此处告诉后端最后一条消息id */
  console.log("onHidepending1");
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
