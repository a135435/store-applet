<template>
  <view>
    <van-popup
        :show="props.show"
        round
        teleport = 'body'
        :style="{
                padding: '0px' ,
                background: 'transparent',
                overflow:'initial'
            }"
        :class="['bg']"
        @click-overlay="handleCancel"
    >
      <view class="notice-popup-wrapper">
        <view
            v-if="currentRuleType == JPointsNoticeV2TypeEnum.NEW_REGISTER"
            class="new-register-wrapper">
          <view class="userinfo-wrapper">
            <view class="avatar">
              <img :src="userStore.userInfo.avatarImg" alt="">
            </view>
            <view class="username">{{ userStore.userInfo.name }}</view>
            <view class="id">ID:{{ userStore.userInfo.id }}</view>
          </view>

          <view class="content">
            <view class="point-wrapper">
              <span class="count">{{ props.dataNumber.firstTimeViewingPoint }}</span>
              <span>积分</span>
            </view>
            <view class="notice">首次观看礼</view>
            <view class="sub-notice">· 积分可在个人中心查看数额和使用方法 ·</view>
          </view>
          <view class="footer">
            <img :src="Step2BtnSrc" alt="" @click="handleCancel">
          </view>
        </view>
        <view
            v-if="currentRuleType == JPointsNoticeV2TypeEnum.DAY"
            class="new-register-wrapper"
        >
          <view class="userinfo-wrapper">
            <view class="avatar">
              <img :src="userStore.userInfo.avatarImg" alt="">
            </view>
            <view class="username">{{ userStore.userInfo.name }}</view>
            <view class="id">ID:{{ userStore.userInfo.id }}</view>
          </view>

          <view class="content">
            <view class="point-wrapper">
              <span class="count">{{ props.dataNumber.continuousCompletionPoint }}</span>
              <span>积分</span>
              <!--<p class="sub-notice"></p>-->
            </view>
            <view class="notice"  v-if="everyProgressText">{{everyProgressText}}</view>
            <view class="sub-notice">· 积分可在个人中心查看数额和使用方法 ·</view>
          </view>
          <view class="footer">
            <img :src="Step2BtnSrc" alt="" @click="handleCancel">
          </view>
        </view>
        <view
            v-if="currentRuleType == JPointsNoticeV2TypeEnum.EVERYDAY_COMPLETION"
            class="new-register-wrapper"
        >
          <view class="userinfo-wrapper">
            <view class="avatar">
              <img :src="userStore.userInfo.avatarImg" alt="">
            </view>
            <view class="username">{{ userStore.userInfo.name }}</view>
            <view class="id">ID:{{ userStore.userInfo.id }}</view>
          </view>

          <view class="content">
            <view class="point-wrapper">
              <span class="count">{{ props.dataNumber.completionPoint }}</span>
              <span>积分</span>
            </view>
            <view class="notice">今日完播</view>
            <view class="sub-notice">· 积分可在个人中心查看数额和使用方法 ·</view>
          </view>
          <view class="footer">
            <img :src="Step2BtnSrc" alt="" @click="handleCancel">
          </view>
        </view>
      </view>

    </van-popup>
  </view>
</template>
<script setup lang="ts">
import {computed} from 'vue';
import {useUserStore} from '@/stores/modules/user';
import {JPointsNoticeV2TypeEnum} from './type';
import Step2BtnSrc from '@/subPackages/S/assets/image/Activity/newMember/step2Btn.png'

const userStore= useUserStore()

type JPointsNoticeProps = {
  show: boolean,
  type:JPointsNoticeV2TypeEnum,
  value?:Array<{
    type:JPointsNoticeV2TypeEnum,
    integral:number,
    progress?:number,
    ruleType: JPointsNoticeV2TypeEnum,
  }>,
  dataNumber:{
    firstTimeViewingPoint:number, // 首次观看奖励
    completionPoint: number, // 每日完播奖励
    continuousCompletionPoint:number, // 连续完播奖励
    continuousCompletionDay: number, // 连续完播多少天
  }

}

const props = withDefaults(
    defineProps<JPointsNoticeProps>(),
    {
      show: false,
      value : ()=>[],
      dataNumber:null,
    }
)

// 当前的完播规则
const currentRuleType = computed(()=>{
  // 首次观看礼
  if (Number(props.dataNumber.firstTimeViewingPoint) > 0 
      && props.type == JPointsNoticeV2TypeEnum.NEW_REGISTER){
    return JPointsNoticeV2TypeEnum.NEW_REGISTER;
  }
  // 每日完播
  if (Number(props.dataNumber.completionPoint) > 0 
      && props.type == JPointsNoticeV2TypeEnum.EVERYDAY_COMPLETION){
    return JPointsNoticeV2TypeEnum.EVERYDAY_COMPLETION;
  }
  // 连续多天完播
  if (Number(props.dataNumber.continuousCompletionPoint 
      && props.type == JPointsNoticeV2TypeEnum.DAY)){
    return JPointsNoticeV2TypeEnum.DAY;
  }
  return JPointsNoticeV2TypeEnum.EVERYDAY_COMPLETION;
})

const everyProgressText = computed(()=>{
  return currentRuleType.value == JPointsNoticeV2TypeEnum.DAY
      ? `连续完播${Number(props?.dataNumber.continuousCompletionDay) || 0}天` : ''
})

const emits = defineEmits<{
  (e:'update:show',value:boolean):void
}>()

function handleCancel(){
  emits('update:show',false)
}


</script>
<style scoped lang="less">
.notice-popup-wrapper{
  width: 100%;
  height: 100%;
}
.new-register-wrapper{
  width: 280px;
  //height: 350px;
  background: linear-gradient( 180deg, #FFF9F0 12%, #FFD7A4 100%);;
  border-radius: 18px;
  position: relative;
  padding: 106px 12px 0px;
  box-sizing: border-box;
  .userinfo-wrapper{
    position: absolute;
    top:-32px;
    text-align: center;
    width: calc(100% - 24px);
    .avatar{
      display: inline-block;
      height: 64px;
      width: 64px;
      border-radius: 50%;
      overflow: hidden;
      border: 2px solid #FE4137;
      img{
        height: 100%;
        width: 100%;

      }
    }
    .username{
      color:#F73C36;
      font-size: 16px;
      line-height: 24px;
    }
    .id{
      color:#999999;
      font-size: 12px;
    }
  }
  .content{
    height: 143px;
    background: linear-gradient( 180deg, #FF914E 0%, #FE3B35 100%);
    border-radius: 18px;
    text-align: center;
    padding: 10px;
    box-sizing: border-box;
    display: flex;
    flex-wrap: nowrap;
    flex-direction: column;
    justify-content: space-between;
    .point-wrapper{
      color: #fff;
      font-size: 24px;
      width: 100%;
      .count{
        font-size: 40px;
        font-weight: 600;
      }
    }

    .notice{
      color:#FFFBC4;
      font-size: 24px;
      width: 100%;
    }
    .sub-notice{
      color:#FFFBC4;
      font-size: 12px;
      width: 100%;
    }
  }
  .footer{
    height: 75px;
    width: 100%;
    text-align: center;
    img{
      height: 75px;
      width:  80%;
    }
  }

}
.complete-reward-wrapper{
  background: url("@/subPackages/S/assets/image/Activity/newMember/pointRewardBg.png");
  width: 280px;
  height: 350px;
  background-size: 100% 100%;
  position: relative;
  .content{
    text-align: center;
    padding: 12px;
    .title{
      color:#F73C36;
      font-weight: 600;
      margin: 20px 0px;
    }
    .point-detail-wrapper{
      color:#F73C36;
      font-weight: 600;
      margin-bottom: 30px;
      .detail-mulit-wrapper{
        display: flex;
        justify-content: center;
        align-items: center;
      }
      .sub-notice{
        color:#999999;
        font-size: 11px;
        font-weight: 100;
        margin-top: 5px;
      }
    }
    .notice{
      color:#999999;
      font-size: 11px;
    }
  }
  .footer{
    text-align: center;
    position: absolute;
    bottom: 12px;
    left: 50%;
    transform: translateX(-50%);
  }
}




</style>
