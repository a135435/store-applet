<template>
  <view class="message-card" @click="jumpTo()">
    <view class="message-top">
      <van-image round width="112rpx" height="112rpx" :src='props.info.img'/>
      <view v-if="props.info.unreadCount" class="red-icon"></view>
      <view class="message-title">
        <view class="message-text">
          <view class="message-text-r">
            <text class="doctor-name">{{ props.info.nickname }}</text>
            <text class="doctor-position">{{ title_list[props.info.title + 1]}} | {{ props.info.departmentName }}</text>
          </view>
          <view class="message-time">{{ formatDate(props.info.lastContentTime) }}</view>
        </view>
        <view class="message-chatting">
          {{ DisplayMessage({type:props.info.lastMsgType, value:props.info.lastContent}) }}
        </view>
      </view>
    </view>
  </view>
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import {getPresStatus} from "@/services/api/inquiry";
import useCommon from "@/hooks/useCommon";
import UserMessage from "@/pages/Message/hooks/useMessage";
import type {pageDTODate} from "@/pages/Message/hooks/type";
import {useChat} from "@/hooks/useChat";
import {InquiryStatusEnum} from "@/enum/inquiryEnum";
const { chatInit, chatConversationDTO,getOnlineMessage,getOfflineMessage } = useChat()
const { jumpToUrl } = useCommon()
const { DisplayMessage,title_list,formatDate }  = UserMessage()
interface Props {
  info : pageDTODate;
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({} as pageDTODate),
})
const jumpTo = async () => {
  await uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  getPresStatus(props.info.contactUserId).then(async res => {
    if (res.consultationStatus === InquiryStatusEnum.CONSULTING) {
      Object.assign(chatConversationDTO.value, res)
      chatConversationDTO.value.doctorId = props.info.contactUserId
      chatInit(res.imUserId, res.userSig).then(e=>{
        setTimeout(function () {
          getOnlineMessage().then(() => {
            jumpToUrl('InquiryChat',{
                  doctorId:props.info.contactUserId
                }
            )
          }).catch(err => {
            uni.showToast({
              title: `IM登录失败：${err}`,
              icon: 'none'
            })
          })
        },10)
      })
    }else {
      Object.assign(chatConversationDTO.value, res)
      chatConversationDTO.value.doctorId = props.info.contactUserId
      getOfflineMessage().then(e=>{
        jumpToUrl('InquiryChat',{
              doctorId:props.info.contactUserId
            }
        )
      })
    }
  }).catch(async err => {
    await uni.showToast({
      title: `获取失败：${err}`,
      icon: "none",
      mask: true,
    });
  }).finally(() => {
    uni.hideLoading();
  })
}
</script>
<style scoped lang="scss" >
.message-card{
  // padding: 40rpx;
  box-sizing: border-box;
  background-color: white;
  .message-top{
    display: flex;
    position: relative;
    padding: 32rpx 24rpx 24rpx 24rpx;
    .red-icon{
      position: absolute;
      width: 28rpx;
      height: 28rpx;
      background: #FF6864;
      border-radius: 14rpx 14rpx 14rpx 14rpx;
      left: 106rpx;
    }
    .message-title{
      padding-left: 20rpx;
      width: 100%;
      .message-text{
        display: flex;
        width: 100%;
        justify-content: space-between;
        .doctor-name{
          font-weight: 500;
          font-size: 32rpx;
          color: #333333;
          line-height: 48rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
        .doctor-position{
          padding: 8rpx 16rpx 8rpx 8rpx;
          font-weight: 400;
          font-size: 26rpx;
          color: #666666;
          line-height: 36rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
        .message-time{
          padding: 12rpx 0 4rpx 0;
          font-weight: 400;
          font-size: 24rpx;
          color: #666666;
          line-height: 32rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
          white-space: nowrap;
        }
      }
      .message-chatting{
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        padding-top: 8rpx;
        font-weight: 400;
        font-size: 28rpx;
        color: #999999;
        line-height: 44rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
    }
  }
}
</style>
