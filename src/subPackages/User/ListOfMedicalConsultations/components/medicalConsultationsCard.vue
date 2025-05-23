<template>
  <view class="medical-card" >
<!--    @click="jumpToUrl('MedicalConsultationFormDetail',{id:props.info.id})"-->
    <view class="medical-top">
      <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="48rpx" height="48rpx" :src='props.info.doctorImg || medicalDoctor'/>
      <text class="doctor-name">{{ props.info.doctorName || '-' }}</text>
      <text class="doctor-position">{{ props.info.departmentName || '-' }}</text>
      <view class="medical-type">{{ form_list[props.info.form] || '-' }}</view>
<!--      :style="{background: ?'100%':''}"-->
      <view class="medical-static" :style="{background:consultationStatus_List[props.info.consultationStatus].static_color}">
        {{ consultationStatus_List[info.consultationStatus].name || '-' }}
      </view>
    </view>
    <view class="medical-detail">
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">病情描述：</text>
        <text class="medical-detail-col-r">{{ props.info.chiefComplaint || '-' }}</text>
      </view>
      <view class="medical-detail-col">
        <text class="medical-detail-col-l">就诊人：</text>
        <text class="medical-detail-col-r">{{ props.info.patientName || '-' }}&nbsp;{{ props.info.patientSex || '-' }}&nbsp;{{ props.info.patientAge || '-' }}岁</text>
      </view>
      <view class="medical-detail-col medical-detail-col-conclusion">
        <text class="medical-detail-col-l">下单时间：</text>
        <text class="medical-detail-col-r">{{ props.info.createTime || '-' }}</text>
      </view>
    </view>
    <view v-if="props.info.auditFormularyIds &&
    (props.info.consultationStatus === medicalConsultationStatus.InConsultation || props.info.consultationStatus === medicalConsultationStatus.Completed)"
          class="medical-bottom">
      <van-button custom-style="background: #1677FF;
      border-radius: 4px 4px 4px 4px;
      font-weight: 500;
      font-size: 14px;
      color: #FFFFFF;
      line-height: 22px;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 6rpx 24rpx;
      float:right;
      height: 56rpx;"
                  @click.stop="jumpToUrl(props.info.auditFormularyIds.length > 1?'ListOfPrescriptions':'PrescriptionFormDetail',
                  {id:props.info.auditFormularyIds[0]}
                  )">查看用药</van-button>
      <van-button custom-style="background: #ECF5FF;
      border-radius: 8rpx 8rpx 8rpx 8rpx;
      font-weight: 500;
      font-size: 28rpx;
      color: #1677FF;
      line-height: 44rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 6rpx 24rpx;
      float:right;
      height: 56rpx;
      margin-right: 16rpx;"
                  @click.stop="jumpTo">问诊记录</van-button>
    </view>
    <view v-else-if="props.info.consultationStatus === medicalConsultationStatus.PendingPayment" class="medical-bottom">
      <van-button custom-style="background: #1677FF;
      border-radius: 4px 4px 4px 4px;
      font-weight: 500;
      font-size: 14px;
      color: #FFFFFF;
      line-height: 22px;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 6rpx 24rpx;
      float:right;
      height: 56rpx;"
      @click.stop="jumpToUrl('Pay',{isInquiryOrder:1,orderCode:props.info.code,doctorId:props.info.doctorId,inquiryId:props.info.id})">去支付</van-button>
    </view>
    <view v-else class="medical-bottom">
      <van-button custom-style="background: #1677FF;
      border-radius: 4px 4px 4px 4px;
      font-weight: 500;
      font-size: 14px;
      color: #FFFFFF;
      line-height: 22px;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 6rpx 24rpx;
      float:right;
      height: 56rpx;"
                  @click.stop="jumpTo">问诊记录</van-button>
    </view>
  </view>
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateTo } from '@/routes/utils/navigateUtils';
import medicalDoctor from "@/static/images/user/medicalConsultation/medicalDoctor.png"
import type {medicalConsultations_list} from "@/subPackages/User/ListOfMedicalConsultations/hooks/type";
import medicalConsultations from "@/subPackages/User/ListOfMedicalConsultations/hooks";
import {medicalConsultationStatus} from "@/enum/medicalConsultationEnum";
import {useCommon} from "@/hooks";
import {getPresStatus} from "@/services/api/inquiry";
import {InquiryStatusEnum} from "@/enum/inquiryEnum";
import UserMessage from "@/pages/Message/hooks/useMessage";
import {useChat} from "@/hooks/useChat";
const { DisplayMessage,Message_time,title_list,watchImChatInstance }  = UserMessage()
const { chatInit, chatConversationDTO, getLoginUserID,getOnlineMessage,getOfflineMessage } = useChat()
const { jumpToUrl } = useCommon()
const {
  form_list,
  consultationStatus_List
} = medicalConsultations()
interface Props {
  info : medicalConsultations_list;
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({} as medicalConsultations_list),
})
const jumpTo = async () => {
  getPresStatus(props.info.doctorId).then(async res => {
    if (res.consultationStatus === InquiryStatusEnum.WAITING) {
      throw new Error('未接诊')
    }
    if (res.consultationStatus === InquiryStatusEnum.CONSULTING) {
      Object.assign(chatConversationDTO.value, res)
      chatInit(res.imUserId, res.userSig).then(e=>{
        watchImChatInstance()
        getOnlineMessage().then(() => {
          jumpToUrl('InquiryChat',{
                doctorId:props.info.doctorId
              }
          )
        }).catch(err => {
          uni.showToast({
            title: `IM登录失败：${err}`,
            icon: 'none'
          })
        })
      })
    }else {
      await getOfflineMessage()
    }
  }).catch(async err => {
    await uni.showToast({
      title: `获取失败：${err}`,
      icon: "none",
      mask: true,
    });
  }).finally(() => {

  })
}
</script>
<style scoped lang="scss" >
.medical-card{
  padding-bottom: 32rpx;
  box-sizing: border-box;
  background-color: white;
  border-radius: 24rpx 24rpx 24rpx 24rpx;
  .medical-top{
    display: flex;
    position: relative;
    padding: 32rpx 24rpx 24rpx 24rpx;
    .doctor-name{
      padding: 6rpx 0 6rpx 16rpx;
      font-weight: 500;
      font-size: 32rpx;
      color: #333333;
      line-height: 36rpx;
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
    .medical-type{
      background: #EDFCF4;
      border-radius: 8rpx 8rpx 8rpx 8rpx;
      padding: 4rpx 8rpx;
      font-weight: 400;
      font-size: 20rpx;
      color: #4BE092;
      height: 36rpx;
      line-height: 36rpx;
      margin-top: 4rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
    }
    .medical-static{
      position: absolute;
      right: 0;
      top: 0;
      border-radius: 0 24rpx 0 24rpx;
      padding: 8rpx 24rpx;
      font-weight: 400;
      font-size: 24rpx;
      color: #FFFFFF;
      line-height: 32rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
    }
  }
  .medical-detail{
    background: #F8F8F8;
    border-radius: 16rpx 16rpx 16rpx 16rpx;
    padding: 16rpx 24rpx;
    margin: 0 24rpx 24rpx 24rpx;
    .medical-detail-col{
      margin-bottom: 24rpx;
      .medical-detail-col-l{
        font-weight: 400;
        font-size: 28rpx;
        color: #999999;
        line-height: 40rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
      .medical-detail-col-r{
        font-weight: 400;
        font-size: 28rpx;
        color: #333333;
        line-height: 40rpx;
        text-align: left;
        font-style: normal;
        text-transform: none;
      }
    }
    .medical-detail-col-conclusion{
      margin-bottom: 0;
    }
  }
  .medical-bottom{
    height: 56rpx;
    padding:  0 24rpx;
  }
}
</style>
