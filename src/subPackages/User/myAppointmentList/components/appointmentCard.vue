<template>
  <view class="appointment-card">
    <view class="appointment-top">
      <view class="appointment-type"
            :style="{
            color:static_list[props.info.consultationStatus].color,
            backgroundColor:static_list[props.info.consultationStatus].backgroundColor
            }"
      >{{ static_list[props.info.consultationStatus].name }}</view>
      <view class="appointment-top-right">
        <text class="appointment-time">问诊时间:</text>
        <text class="appointment-time title">{{ props.info.preBookTime }}</text>
      </view>
    </view>
    <view class="appointment-divide">
      <view class="appointment-leftDot"></view>
      <view class="appointment-line"></view>
      <view class="appointment-rightDot"></view>
    </view>
    <view class="appointment-detail">
      <view class="appointment-detail-left">
        <view class="appointment-detail-left-t">
          <text class="appointment-detail-name">{{ props.info.doctorName }}</text>
          <text class="appointment-detail-title">{{ doctorTitleMap[props.info.title] }}</text>
          <text class="appointment-detail-departmentName">{{ props.info.departmentName }}</text>
        </view>
        <view class="appointment-detail-left-b">
          <text class="appointment-detail-institutionName">{{ props.info.institutionName }}</text>
        </view>
      </view>
      <view class="appointment-detail-right">
        <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="112rpx" height="112rpx" :src='props.info.doctorImg || medicalDoctor'/>
      </view>
    </view>
    <view v-if="props.info.consultationStatus === medicalConsultationStatus.PendingConsultation ||
    props.info.consultationStatus === medicalConsultationStatus.InConsultation" class="appointment-btn">
      <van-button custom-style="background: #1677FF;
        border-radius: 16rpx 16rpx 16rpx 16rpx;
        font-weight: 500;
        font-size: 16px;
        color: #FFFFFF;
        line-height: 20px;
        text-align: left;
        font-style: normal;
        text-transform: none;
        float: right;
        width: calc(100vw - 48px);"
      >进入视频</van-button>
    </view>
  </view>
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import medicalDoctor from "@/static/images/user/medicalConsultation/medicalDoctor.png"
import type {myAppointment_list} from "@/subPackages/User/myAppointmentList/hooks/type";
import {useCommon} from "@/hooks";
import UserMessage from "@/pages/Message/hooks/useMessage";
import {useChat} from "@/hooks/useChat";
import myAppointment from "@/subPackages/User/myAppointmentList/hooks";
import {medicalConsultationStatus} from "@/enum/medicalConsultationEnum";
const { watchImChatInstance }  = UserMessage()
const { chatInit, chatConversationDTO,getOnlineMessage,getOfflineMessage } = useChat()
const { jumpToUrl } = useCommon()
const {
  static_list
} = myAppointment()
interface Props {
  info : myAppointment_list;
}
const doctorTitleMap = ["主任医师" ,"副主任医师" ,"主治医师" ,"住院医师" ,"医士"]
const props = withDefaults(defineProps<Props>(), {
  info: () => ({} as myAppointment_list),
})
// const jumpTo = async () => {
//   uni.showLoading({
//     title: '加载中...',
//     mask: true,
//   })
//   getPresStatus(props.info.doctorId).then(async res => {
//     if (res.consultationStatus === InquiryStatusEnum.CONSULTING) {
//       Object.assign(chatConversationDTO.value, res)
//       chatConversationDTO.value.doctorId = props.info.doctorId
//       chatInit(res.imUserId, res.userSig).then(e=>{
//         setTimeout(function () {
//           watchImChatInstance()
//           getOnlineMessage().then(() => {
//             jumpToUrl('InquiryChat',{
//                   doctorId:props.info.doctorId
//                 }
//             )
//           }).catch(err => {
//             uni.showToast({
//               title: `IM登录失败：${err}`,
//               icon: 'none'
//             })
//           })
//         },10)
//       })
//     }else {
//       Object.assign(chatConversationDTO.value, res)
//       chatConversationDTO.value.doctorId = props.info.doctorId
//       getOfflineMessage().then(e=>{
//         jumpToUrl('InquiryChat',{
//               doctorId:props.info.doctorId
//             }
//         )
//       })
//     }
//   }).catch(async err => {
//     await uni.showToast({
//       title: `获取失败：${err}`,
//       icon: "none",
//       mask: true,
//     });
//   }).finally(() => {
//     uni.hideLoading();
//   })
// }

// const toastShow = () => {
//   if (props.info.type === ConsultationType.REGULAR){
//     uni.showToast({
//       title: "医生接诊后进入，请留意接诊信息",
//       icon: "none",
//     });
//   }else if (!isTimeDifferenceLessThanTenMinutes(props.info.preBookTime)){
//     uni.showToast({
//       title: "请在问诊时间前10分钟进入候诊",
//       icon: "none",
//     });
//   }
//
// }
</script>
<style scoped lang="scss" >
.appointment-card{
  position: relative;
  padding-bottom: 32rpx;
  box-sizing: border-box;
  background-color: white;
  border-radius: 24rpx 24rpx 24rpx 24rpx;
  .appointment-time{
    font-weight: 400;
    font-size: 26rpx;
    color: #666666;
    line-height: 40rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
    padding: 12rpx 0 0 24rpx;
  }
  .title{
    color: #333333;
    font-weight: 500;
  }
  .appointment-top{
    display: flex;
    justify-content: space-between;
    padding: 32rpx 24rpx 24rpx 24rpx;
    .appointment-type{
      border-radius: 8rpx 8rpx 8rpx 8rpx;
      padding: 4rpx 8rpx;
      font-weight: 400;
      font-size: 20rpx;
      height: 36rpx;
      line-height: 36rpx;
      margin-top: 4rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
      color: #FFBC47;
      background-color: #FFF9EE;
    }
  }
  .appointment-divide{
    display: flex;
    align-items: center;
    margin-bottom: 24rpx;
    .appointment-leftDot{
      width: 24rpx;
      height: 24rpx;
      position: fixed;
      left: 12rpx;
      background: #F3F3F3;
      border-radius: 25rpx;
    }
    .appointment-line{
      width: 654rpx;
      margin-left: 24rpx;
      border: 2rpx dashed #EEEEEE;
    }
    .appointment-rightDot{
      width: 24rpx;
      height: 24rpx;
      position: fixed;
      right: 12rpx;
      background: #F3F3F3;
      border-radius: 25rpx;
    }
  }
  .appointment-detail{
    display: flex;
    justify-content: space-between;
    padding: 0 24rpx 24rpx 32rpx;
    .appointment-detail-left{
      .appointment-detail-left-t{
        padding-bottom: 22rpx;
        .appointment-detail-name{
          font-weight: 500;
          font-size: 32rpx;
          color: #333333;
          line-height: 36rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
          margin-right: 12rpx;
        }
        .appointment-detail-title{
          font-weight: 400;
          font-size: 26rpx;
          color: #333333;
          line-height: 36rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
          margin-right: 16rpx;
        }
        .appointment-detail-departmentName{
          font-weight: 400;
          font-size: 24rpx;
          color: #4BE092;
          line-height: 32rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
          background: #F6FDF9;
          border-radius: 198rpx 198rpx 198rpx 198rpx;
          border: 2rpx solid rgba(75, 224, 146, 0.6);
          padding: 4rpx 16rpx;
        }
      }
      .appointment-detail-left-b{

        .appointment-detail-institutionName{
          font-weight: 400;
          font-size: 28rpx;
          color: #666666;
          line-height: 36rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
        }
      }
    }
    .appointment-detail-right{

    }
  }
  .appointment-btn{
    display: flex;
    justify-content: center;
  }
}
</style>
