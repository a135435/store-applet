<template>
  <view>
    <van-popup
        :show="state.show"
        round
        style="padding: 160px;overflow: visible"
        :class="popupClass"
        :close-on-click-overlay="false"
        @click-overlay="closePopup"
         teleport="body"
        
        
        >
      <view :class="['icon-wrapper',{'normalNotice':isNoramlNoticeMode}]">
        <img v-if='isNoramlNoticeMode' :src="iconSrc">
        <view v-if="isNoramlNoticeMode" class='normal-notice-wrapper'>
          <p class="normal-title">{{ state.title || Notice_Map[state.type].title}}</p>
          <span class="normal-content">{{ state.content || Notice_Map[state.type].content }}</span>
          <slot></slot>
          <view class="userinfo-card">
            <img :src="userStore.userInfo.avatarImg" alt="">
            <view class="content-wrapper">
              <van-text-ellipsis class="user-name" :content="userStore.userInfo.name"></van-text-ellipsis>
              <view class="user-desc">
                <p>ID:{{ userStore.userInfo.number || userStore.userInfo.id }}</p>
                <span>{{ dayjs().format('YYYY-MM-DD HH:mm') }}</span>
              </view>
            </view>
          </view>
        </view>
        <template v-else>
          <!--成功展示红包金额和积分-->
          <view :class="titleClass">
            <view class="userinfo" v-if="AnswerSuccessTypeList.includes(state.type)">
              <span class="title-info">
                {{dayjs(state.timestamp?state.timestamp:undefined).format('YYYY-MM-DD HH:mm')}} {{userStore.userInfo.name }}
              </span>
            </view>
            <span class="title-text">{{ normalTitleText }}</span>
          </view>
          <p :class="['answer-content','answer-content-title',{'success':AnswerSuccessTypeList.includes(state.type) }]">
            {{ onlyPointText }}
          </p>
          <!-- <p class="answer-content answer-content-text">{{ `稍后发送到${isOnlyPointText ? '个人中心' :'微信钱包'}` }}</p> -->
          <slot name="extra-content">
            <template v-if="AnswerSuccessTypeList.includes(state.type) && state.isAnswerCorrectRef">
              <view style="display: inline-block;margin-top:10px">
                  <span class="money-point-text">
                {{state.moneyContent || moneyText}}
              </span>
              </view>
            </template>
          </slot>
        </template>
      </view>
      <view class="btn-wrapper">
        <slot name="btn">
          <template v-if="AnswerSuccessTypeList.includes(state.type)">
            <view class="answer-btn-wrapper">
              <view class="answer-btn-keep-learn" @click="handleContinueLearning">
                <span style="color:#FF4D00">继续学习</span>
              </view>
<!--              <view class="answer-btn-subscribe-official-accounts" @click="handleContinueLearning">-->
<!--                <span style="color:#FFFFFF">关注公众号</span>-->
<!--              </view>-->
            </view>
            <view class="answer-btn-wrapper-sub-content">
              <!-- <span class="answer-btn-wrapper-sub-content-text" v-if="!isOnlyPointText">
                稍后发到微信红包，请注意查收
              </span> -->
              <span class="answer-btn-wrapper-sub-content-text" v-if="!isOnlyHbText">
                积分可在个人中心查看数额和使用方法
              </span>
            </view>
          </template>
        </slot>
      </view>
      <view v-if='state.isCanClose' class="close-btn">
        <img :src="CloseIconSrc" @click="closePopup">
      </view>
    </van-popup>
  </view>
</template>
<script setup lang="ts">
import {computed, reactive} from 'vue';
import BlockIconSrc from "@/subPackages/S/assets/image/popup/block.png"
import ConfirmIconSrc from "@/subPackages/S/assets/image/popup/confirm.png"
import NoAuthIconSrc from "@/subPackages/S/assets/image/popup/noAuth.png"
import ExpireIconSrc from "@/subPackages/S/assets/image/popup/expire.png"
import CloseIconSrc from "@/subPackages/S/assets/image/popup/closeBtn.png"
import SuccessIconSrc from "@/subPackages/S/assets/image/popup/success.png"
import {JAnswerPointAndHbTypeEnum} from "./type"
import { useUserStore } from '@/stores/modules/user';
import {JPopupNoticeTypeEnum} from "@/components/JPopupNotice/type";
import dayjs from "dayjs";

const userStore= useUserStore()
type JPopupNoticeProps = {
  show: boolean,
  isAnswerCorrectRef:boolean,
  type:JAnswerPointAndHbTypeEnum,
  isCanClose:boolean,
  title:string,
  content:string,
  subContent:string,
  moneyContent:string,
  timestamp?:number,
  answerMoney: number,
  videoCompletionData?:{
    answerPoint:number, // 奖励
    continuousAnswerPoint:number, // 连续奖励积分
    continuousAnswerDay:number
  },
}

let state = reactive({
  show: false,
  isAnswerCorrectRef:true,
  type:JAnswerPointAndHbTypeEnum.confirmed,
  isCanClose:true,
  title:'',
  content:'',
  subContent:'',
  answerMoney: '',
  moneyContent: '',
  timestamp:'',
  videoCompletionData:null,
})

const AnswerSuccessTypeList = [
  JAnswerPointAndHbTypeEnum.answerSuccess,
  JAnswerPointAndHbTypeEnum.alreadyGetHBToday,
  JAnswerPointAndHbTypeEnum.answerSuccessNoHB,
]

const AnswerErrorTypeList = [
  JAnswerPointAndHbTypeEnum.answerSuccess,
]

const popupClass =computed(()=>{
  return [ 'bg',
    {'answerSuccessBg':state.type === JAnswerPointAndHbTypeEnum.answerSuccess},
    {'answerErrorBg':state.type === JAnswerPointAndHbTypeEnum.answerError},
    {'hbAlreadyGetBg':state.type === JAnswerPointAndHbTypeEnum.alreadyGetHBToday
          || state.type === JAnswerPointAndHbTypeEnum.answerSuccessNoHB},]
})

const titleClass = computed(()=>[
  'answer-title',
  {'success':AnswerSuccessTypeList.includes(state.type)},
  {'error':AnswerErrorTypeList.includes(state.type)}
])
    
// 红包金额或积分
const moneyText =computed(()=>{
  let _moneyText = state.answerMoney ? state.answerMoney + '' : '';
  let pointCount = Number(state.videoCompletionData?.answerPoint || 0) + Number(state.videoCompletionData?.continuousAnswerPoint || 0)
  let _pointText = pointCount ? pointCount  + '积分' : ''
  let _continuousAnswerPointText = state.videoCompletionData?.continuousAnswerPoint 
      ? state.videoCompletionData.continuousAnswerPoint + '积分' : ''
  return _moneyText 
      + ((_pointText && _moneyText) ? '+' : '') + _pointText
      // + ((_continuousAnswerPointText && (_moneyText || _pointText)) ? '+' : '') + _continuousAnswerPointText
})

// 标题文本
const normalTitleText = computed(()=>{
  let _normalTitleText = state.title || Notice_Map[state.type].title
  if (state.videoCompletionData){
    if (state.videoCompletionData.continuousAnswerPoint
        || state.videoCompletionData.continuousAnswerDay ){
      return `恭喜连续${state.videoCompletionData.continuousAnswerDay || 0}天正确`
    }
    if (state.videoCompletionData.answerPoint){
      return _normalTitleText
    }
  }
  return state.title || Notice_Map[state.type].title
})

// 是否只有积分，没有红包金额
const isOnlyPointText = computed(()=>{
  return !moneyText.value.includes('元')
})

const isOnlyHbText = computed(()=>{
  return !moneyText.value.includes('积分');
}) 

const onlyPointText = computed(()=>{
  if (isOnlyPointText.value){
    return '积分';
  }
  return '奖励'
})

const Notice_Map:Record<JPopupNoticeTypeEnum,{
  title:string,
  content:string,
  subContent:string,
  [props:string]:any
}> = {
  [JPopupNoticeTypeEnum.rejected]: {
    title: '您的申请被拒绝了',
    content: `请您联系管理员询问拒绝理由`,
    subContent: ''
  },
  [JPopupNoticeTypeEnum.confirming]: {
    title: '正在查看用户授权信息',
    content: `请您耐心等待`,
    subContent: ''
  },
  [JPopupNoticeTypeEnum.confirmed]: {
    title: `您的申请已通过`,
    content: '',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.block]: {
    title: '您已被关进小黑屋',
    content: `请联系后台解除限制!`,
    subContent: ''
  },
  [JPopupNoticeTypeEnum.noAuth]: {
    title: '您当前无权访问此页面哦',
    content: `请您联系客服解除限制!`,
    subContent: ''
  },
  [JPopupNoticeTypeEnum.notConfirm]: {
    title: '您当前无权访问此页面哦',
    content: ``,
    subContent: ''
  },
  [JPopupNoticeTypeEnum.notMember]: {
    title: '您当前无权访问此页面哦',
    content: `请您联系客服申请!`,
    subContent: ''
  },
  [JPopupNoticeTypeEnum.expired]: {
    title: '已结束',
    content: '请查看客服最新发布!',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.answerSuccess]: {
    title: '恭喜正确',
    content: '',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.answerSuccessNoHB]: {
    title: '恭喜正确',
    content: '感谢观看',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.answerError]: {
    title: '差一点就成功了',
    content: '继续加油！',
    subContent: '争取下次成功'
  },
  [JPopupNoticeTypeEnum.courseNotStreaming]: {
    title: '当前还没开始哦',
    content: '请联系客服确认!',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.groupMgrDeleted]: {
    title: '已下架',
    content: '请联系客服!',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.alreadyGetHBToday]: {
    title: '恭喜正确',
    content: '感谢观看',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.laugh]: { 
    title: '',
    content: '',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.warming]: {
    title: '',
    content: '',
    subContent: ''
  },
  [JPopupNoticeTypeEnum.primary]: {
    title: '',
    content: '',
    subContent: ''
  },
}

const iconSrc = computed(()=>{
  switch (state.type) {
    case JAnswerPointAndHbTypeEnum.block:
    case JAnswerPointAndHbTypeEnum.rejected:
    case JAnswerPointAndHbTypeEnum.groupMgrDeleted:
      return BlockIconSrc
    case JAnswerPointAndHbTypeEnum.confirmed:
      return SuccessIconSrc
    case JAnswerPointAndHbTypeEnum.confirming:
      return ConfirmIconSrc
    case JAnswerPointAndHbTypeEnum.noAuth:
    case JAnswerPointAndHbTypeEnum.notMember:
    case JAnswerPointAndHbTypeEnum.courseNotStreaming:
    case JAnswerPointAndHbTypeEnum.notConfirm:
      return NoAuthIconSrc
    case JAnswerPointAndHbTypeEnum.expired:
      return ExpireIconSrc
    default:
      return ''
  }
})

const isNoramlNoticeMode = computed(()=>{
  if(state.type === JAnswerPointAndHbTypeEnum.answerSuccess || state.type === JAnswerPointAndHbTypeEnum.answerError || state.type === JAnswerPointAndHbTypeEnum.alreadyGetHBToday){
    return false
  }
  else return true
})

function closePopup(){
  // emits('update:show',false)
  state.show = false
}

function handleContinueLearning(e:Event){
  e.stopPropagation();
  closePopup()
}

function acceptParams(params:JPopupNoticeProps){
  Object.assign(state,params);
}

defineExpose({acceptParams});

</script>
<style scoped lang="less">
@import "@/styles/defaultVar.less";
:deep(.bg){
  background-size: 100% 100%;
}
:deep(.normalBg){
  background-image: url("@/subPackages/S/assets/image/popup/normalBg.png") !important;
}
:deep(.answerSuccessBg){
  background-image: url("@/subPackages/S/assets/image/popup/answerCorrectBg.png") !important;
}
:deep(.hbAlreadyGetBg){
  background-image: url("@/subPackages/S/assets/image/popup/hbAlreadyGetBg.png") !important;
}
:deep(.answerErrorBg){
  background-image: url("@/subPackages/S/assets/image/popup/answerErrorBg.png") !important;
}
:deep(.icon-wrapper){
  position: absolute;
  left: 0;
  top:0;
  width: 100%;
  box-sizing: border-box;
  padding: 16px;
  height:100%;
  &.normalNotice{
    top: -60px;
    left: 50%;
    height:calc(100% + 60px);
    transform: translateX(-50%);
    text-align: center;
    img{
      width: 150px;
    }
  }
  .normal-title{
    color: #FF4D00;
    font-size: 22px;
    font-weight: 600;
    line-height: 20px;
    margin-bottom: 12px;
  }
  .normal-content{
    color:#666666;
    font-size: 16px;
    line-height: 24px;
  }
  .userinfo{
    color:#666;
    font-size: 14px;
    font-weight: 400;
    margin-top: 10px;
    line-height: 20px;
  }
  .answer-title{
    //margin: 10px 0px 15px;
    font-weight: 500;
    font-size: 22px;
    &.success{
      color:#003887;
    }
    &.error{
      color:#FF4747;
    }
  }
  .answer-content{
    font-weight: 500;
    font-size: 22px;
    color:#666666;
    margin-bottom: 10px;
    &.success{
      color:#1677FF
    }
  }

}
:deep(.close-btn){
  width: 40px;
  height: 40px;
  position: absolute;
  bottom: -60px;
  left: 50%;
  transform: translateX(-50%);
  img{
    width:100%;
    height:100%;
  }
}
:deep(.btn-wrapper){
  position: absolute;
  width: 100%;
  bottom: 16px;
  left: 0;
  padding: 0px 16px;
  box-sizing: border-box;
}

.title-info{
  display: inline-block;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap
}

.title-text{
  font-weight: 600;
  font-size: 26px;
  color: #003887;
  text-align: left;
  font-style: normal;
  text-transform: none;
}

.money-point-text{
  font-weight: 600;
  font-size: 22px;
  color: #FF4D00;
  font-family: Bebas Neue, Bebas Neue;
}

.answer-content-title {
  margin-top:10px;
  font-weight: 700;
  font-size: 17px !important;
  color: #FF4D00 !important;
}

.answer-content-text{
  font-size: 16px !important;
  color: #666666 !important;
}

.answer-btn-wrapper{
  display:flex;
  flex-direction: row;
  justify-content: space-evenly
}

.answer-btn-keep-learn {
  display: flex;
  width: 88px;
  height: 32px;
  background: #ffede5;
  border-radius: 999px 999px 999px 999px;
  align-items: center;
  justify-content: center;
  padding:2px 12px;
}

.answer-btn-subscribe-official-accounts{
  display: flex;
  width: 88px;
  height: 32px;
  background: linear-gradient( 90deg, #FF8A00 0%, #FF4D00 100%);
  border-radius: 999px 999px 999px 999px;
  align-items: center;
  justify-content: center;
  padding:2px 12px;
}

.answer-btn-wrapper-sub-content{
  margin-top:8px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  .answer-btn-wrapper-sub-content-text{
    font-weight: 400;
    font-size: 14px;
    color: #999999;
    line-height: 22px;
    text-align: left;
    font-style: normal;
    text-transform: none;
  }
}


</style>
