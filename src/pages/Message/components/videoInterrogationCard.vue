<template>
  <view class="message-card">
    <view :class="['message-top',props.info.consultationStatus === medicalConsultationStatus.PendingConsultation?'green':'']">
      <view v-if="props.info.consultationStatus === medicalConsultationStatus.PendingConsultation && props.info.type === ConsultationType.APPOINTMENT" class="message-time">
        <text class="message-time-l">预约问诊时间:</text>
        <text class="message-time-r">{{ props.info.preBookTime }}</text>
      </view>
      <view style="display: flex">
        <van-image round width="112rpx" height="112rpx" :src='props.info.doctorImg'/>
        <view class="message-title">
          <view class="message-text">
            <view class="message-text-r">
              <text class="doctor-name">{{ props.info.doctorName }}</text>
              <text class="doctor-position">{{ title_list[props.info.title + 1]}} | {{ props.info.departmentName }}</text>
            </view>
            <view :class="['message-chatting',props.info.consultationStatus === medicalConsultationStatus.PendingConsultation?'green':'']">
              {{ props.info.consultationStatus === medicalConsultationStatus.PendingConsultation?'待接诊':'医生已接诊' }}
            </view>
          </view>
          <view class="appointment-btn">
            <van-button @click="toastShow" custom-style="background: #1677FF;
            border-radius: 8rpx 8rpx 8rpx 8rpx;
            font-weight: 500;
            font-size: 28rpx;
            color: #FFFFFF;
            line-height: 44rpx;
            text-align: left;
            font-style: normal;
            text-transform: none;
            float: right;
            height: 64rpx;"
              >进入视频</van-button>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
<script lang="ts" setup>
import useCommon from "@/hooks/useCommon";
import UserMessage from "@/pages/Message/hooks/useMessage";
import type {videoMessage} from "@/pages/Message/hooks/type";
import {useChat} from "@/hooks/useChat";
import {ConsultationType, medicalConsultationStatus} from "@/enum/medicalConsultationEnum";
import {getPresStatus, getVideoPresStatus} from "@/services/api/inquiry";
import {InquiryStatusEnum} from "@/enum/inquiryEnum";
const { chatInit, chatConversationDTO,getOnlineMessage,getOfflineMessage } = useChat()
const { jumpToUrl } = useCommon()
const { title_list }  = UserMessage()
interface Props {
  info : videoMessage;
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({} as videoMessage),
})
function isTimeDifferenceLessThanTenMinutes(targetTime:string) {
  targetTime = targetTime.replaceAll('-', '/')
  // 获取当前时间
  const currentTime = new Date().getTime();
  // 解析目标时间
  const targetDate = new Date(targetTime).getTime();
  // 检查目标时间是否有效
  if (isNaN(targetDate)) {
    throw new Error('Invalid targetTime format');
  }

  // 计算时间差（毫秒）
  const timeDifference = targetDate - currentTime;

  // 将 10 分钟转换为毫秒
  const tenMinutesInMilliseconds = 10 * 60 * 1000;

  // 检查目标时间是否比当前时间晚超过 10 分钟
  return timeDifference > tenMinutesInMilliseconds;
}
const toastShow = async () => {
  uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  if (props.info.consultationStatus !== medicalConsultationStatus.InConsultation &&
      props.info.preBookTime && isTimeDifferenceLessThanTenMinutes(props.info.preBookTime)) {
    uni.hideLoading();
    uni.showToast({
      title: "请在问诊时间前10分钟进入候诊",
      icon: "none",
    });
  } else if (props.info.consultationStatus !== medicalConsultationStatus.PendingConsultation &&
      props.info.type === ConsultationType.REGULAR) {
    uni.hideLoading();
    uni.showToast({
      title: "医生接诊后进入，请留意接诊信息",
      icon: "none",
    });
  } else {
    try {
      const res = await getVideoPresStatus(props.info.id);
      if (res.consultationStatus === InquiryStatusEnum.WAITING) {
        throw new Error('未接诊');
      }
      if (res.consultationStatus === InquiryStatusEnum.CONSULTING) {
        jumpToUrl('Live', {
          inquiryId: props.info.id
        })
      }
    } catch (err) {
      uni.showToast({
        title: `进入视频失败：${err}`,
        icon: "none",
      });
    }finally {
      uni.hideLoading();
    }
  }
}
</script>
<style scoped lang="scss" >
.message-card{
  // padding: 40rpx;
  box-sizing: border-box;
  background-color: white;
  margin: 12rpx 16rpx;
  border: 1px dashed;
  .message-top{
    padding: 14rpx 16rpx;
    background: linear-gradient( 270deg, #E5F0FF 0%, #FFFFFF 79%);
    border-radius: 16rpx 16rpx 16rpx 16rpx;
    .message-title{
      padding-left: 20rpx;
      width: 100%;
      display: flex;
      justify-content: space-between;
      .message-text{
        margin-bottom: 8rpx;
        .message-chatting{
          display: inline-block;
          border: 2rpx solid #1677FF;
          padding: 4rpx 16rpx;
          background: #FFFFFF;
          border-radius: 8rpx 8rpx 8rpx 8rpx;
          opacity: 0.7;
          font-weight: 500;
          font-size: 24rpx;
          color: #1677FF;
          line-height: 32rpx;
          text-align: right;
          font-style: normal;
          text-transform: none;
          margin-left: 8rpx;
        }
        .green{
          border: 2rpx solid #4BE092;
          color: #4BE092;
        }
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
      }
    }
    .appointment-btn{
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .message-time{
      padding: 12rpx 0 18rpx 0;
      font-weight: 400;
      font-size: 24rpx;
      color: #666666;
      line-height: 32rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
      white-space: nowrap;
      .message-time-l{
        font-weight: 400;
        font-size: 24rpx;
        color: #666666;
        line-height: 44rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
      .message-time-r{
        font-weight: 500;
        font-size: 24rpx;
        color: #333333;
        line-height: 44rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
    }
  }
  .green{
    background: linear-gradient( 270deg, #EDFCF4 0%, #FFFFFF 79%)
  }
}
</style>
