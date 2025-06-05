<template>
  <view class="medical-card" @click="jumpToUrl('MedicalConsultationFormDetail',{id:props.info.id})">
    <view v-if="props.info.type === ConsultationType.APPOINTMENT && props.info.preBookTime" class="medical-time">
      预约问诊时间:
      <view style="color: #333333;font-weight: 400;">{{ props.info.preBookTime }}</view>
    </view>
    <view v-if="props.info.type === ConsultationType.APPOINTMENT && props.info.preBookTime" class="medical-line"></view>
    <view class="medical-top">
      <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="48rpx" height="48rpx" :src='props.info.doctorImg || medicalDoctor'/>
      <text class="doctor-name">{{ props.info.doctorName || '-' }}</text>
      <text class="doctor-position">{{ props.info.departmentName || '-' }}</text>
      <view class="medical-type" :style="{background:form_list[props.info.form].backgroundColor,color:form_list[props.info.form].color}">{{ form_list[props.info.form].name || '-' }}</view>
    </view>
    <view class="medical-static" :style="{background:consultationStatus_List[props.info.consultationStatus].static_color}">
      {{ consultationStatus_List[info.consultationStatus].name || '-' }}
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
    <view v-if="props.info.form === ConsultationForm.TEXT_IMAGE">
      <view v-if="props.info.auditFormularyIds &&
    (props.info.consultationStatus === medicalConsultationStatus.InConsultation || props.info.consultationStatus === medicalConsultationStatus.Completed)"
            class="medical-bottom">
        <view class="medical-bottom-right"
              @click.stop="jumpToUrl(props.info.auditFormularyIds.length > 1?'ListOfPrescriptions':'PrescriptionFormDetail',
                  {id:props.info.auditFormularyIds[0]}
                  )">查看用药</view>
        <view class="medical-bottom-left"
              @click.stop="jumpTo">问诊记录</view>
      </view>
      <view v-else-if="props.info.consultationStatus === medicalConsultationStatus.PendingPayment" class="medical-bottom">
        <view class="medical-bottom-right"
              @click.stop="jumpToUrl('Pay',{isInquiryOrder:1,orderCode:props.info.code,doctorId:props.info.doctorId,inquiryId:props.info.id})">去支付</view>
      </view>
      <view v-else-if="props.info.consultationStatus === medicalConsultationStatus.InConsultation || props.info.consultationStatus === medicalConsultationStatus.Completed" class="medical-bottom">
        <view class="medical-bottom-right"
              @click.stop="jumpTo">问诊记录</view>
      </view>
    </view>
    <view v-else>
      <view v-if="props.info.auditFormularyIds && props.info.consultationStatus === medicalConsultationStatus.InConsultation"
            class="medical-bottom">
        <view class="medical-bottom-right"
              @click.stop="jumpToUrl(props.info.auditFormularyIds.length > 1?'ListOfPrescriptions':'PrescriptionFormDetail',
                  {id:props.info.auditFormularyIds[0]}
                  )">查看用药</view>
<!--        <view class="medical-bottom-left"-->
<!--              @click.stop="toastShow">进入视频</view>-->
      </view>
      <view v-else-if="props.info.consultationStatus === medicalConsultationStatus.PendingPayment" class="medical-bottom">
        <view class="medical-bottom-right"
              @click.stop="jumpToUrl('Pay',{isInquiryOrder:1,orderCode:props.info.code,doctorId:props.info.doctorId,inquiryId:props.info.id})">去支付</view>
      </view>
<!--      <view v-else-if="props.info.consultationStatus === medicalConsultationStatus.PendingConsultation" class="medical-bottom">-->
<!--        <view class="medical-bottom-right"-->
<!--              @click.stop="toastShow">进入视频</view>-->
<!--      </view>-->
      <view v-else-if="props.info.consultationStatus === medicalConsultationStatus.Completed" class="medical-bottom">
        <view class="medical-bottom-right"
              @click.stop="jumpToUrl(props.info.auditFormularyIds.length > 1?'ListOfPrescriptions':'PrescriptionFormDetail',
                  {id:props.info.auditFormularyIds[0]}
                  )">查看用药</view>
      </view>
<!--      <view v-else-if="props.info.consultationStatus === medicalConsultationStatus.InConsultation" class="medical-bottom">-->
<!--        <view class="medical-bottom-right"-->
<!--              @click.stop="toastShow">进入视频</view>-->
<!--      </view>-->
    </view>
  </view>
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import medicalDoctor from "@/static/images/user/medicalConsultation/medicalDoctor.png"
import type {medicalConsultations_list} from "@/subPackages/User/ListOfMedicalConsultations/hooks/type";
import medicalConsultations from "@/subPackages/User/ListOfMedicalConsultations/hooks";
import {medicalConsultationStatus} from "@/enum/medicalConsultationEnum";
import {useCommon} from "@/hooks";
import {getPresStatus} from "@/services/api/inquiry";
import {InquiryStatusEnum} from "@/enum/inquiryEnum";
import UserMessage from "@/pages/Message/hooks/useMessage";
import {useChat} from "@/hooks/useChat";
const { watchImChatInstance }  = UserMessage()
const { chatInit, chatConversationDTO,getOnlineMessage,getOfflineMessage } = useChat()
const { jumpToUrl } = useCommon()
const {
  form_list,
  consultationStatus_List,
  isTimeDifferenceLessThanTenMinutes
} = medicalConsultations()
interface Props {
  info : medicalConsultations_list;
}
const enum ConsultationForm {
  /**图文问诊 */
  TEXT_IMAGE = 1,
  /**视频问诊 */
  VIDEO = 2
}
const enum ConsultationType {
  /**常规问诊 */
  REGULAR = 1,
  /**预约问诊 */
  APPOINTMENT = 2
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({} as medicalConsultations_list),
})
const jumpTo = async () => {
  uni.showLoading({
    title: '加载中...',
    mask: true,
  })
  getPresStatus(props.info.doctorId).then(async res => {
    if (res.consultationStatus === InquiryStatusEnum.CONSULTING) {
      Object.assign(chatConversationDTO.value, res)
      chatConversationDTO.value.doctorId = props.info.doctorId
      chatInit(res.imUserId, res.userSig).then(e=>{
        setTimeout(function () {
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
        },10)
      })
    }else {
      Object.assign(chatConversationDTO.value, res)
      chatConversationDTO.value.doctorId = props.info.doctorId
      getOfflineMessage().then(e=>{
        jumpToUrl('InquiryChat',{
          doctorId:props.info.doctorId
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

const toastShow = () => {
  if (props.info.type === ConsultationType.REGULAR){
    uni.showToast({
      title: "医生接诊后进入，请留意接诊信息",
      icon: "none",
    });
  }else if (!isTimeDifferenceLessThanTenMinutes(props.info.preBookTime)){
    uni.showToast({
      title: "请在问诊时间前10分钟进入候诊",
      icon: "none",
    });
  }

}
</script>
<style scoped lang="scss" >
.medical-card{
  position: relative;
  padding-bottom: 32rpx;
  box-sizing: border-box;
  background-color: white;
  border-radius: 24rpx 24rpx 24rpx 24rpx;
  .medical-time{
    display: flex;
    font-weight: 400;
    font-size: 26rpx;
    color: #666666;
    line-height: 40rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
    padding: 12rpx 0 0 24rpx;
  }
  .medical-line{
    width: 534rpx;
    margin-left: 24rpx;
    border: 2rpx dashed #EEEEEE;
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
  .medical-top{
    display: flex;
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
    }
  }
  .medical-detail{
    background: #F8F8F8;
    border-radius: 16rpx 16rpx 16rpx 16rpx;
    padding: 16rpx 24rpx;
    margin: 0 24rpx 24rpx 24rpx;
    .medical-detail-col{
      margin-bottom: 24rpx;
      overflow: hidden;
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
    .medical-bottom-left{
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #ECF5FF;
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
      margin-right: 16rpx;
    }
    .medical-bottom-right{
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #1677FF;
      border-radius: 4px 4px 4px 4px;
      font-weight: 500;
      font-size: 14px;
      color: #FFFFFF;
      line-height: 22px;
      text-align: left;
      font-style: normal;
      text-transform: none;
      padding: 3px 12px;
      float: right;
    }
  }
}
</style>
