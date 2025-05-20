<template>
  <view class="message-card" @click="jumpToUrl('InquiryChat',{inquiryId:props.info.conversationId})">
    <view class="message-top">
      <van-image round width="112rpx" height="112rpx" :src='medicalDoctor'/>
      <view class="message-title">
        <view class="message-text">
          <view class="message-text-r">
            <text class="doctor-name">{{ props.info.nickname }}</text>
            <text class="doctor-position">主任医师 | 呼吸内科</text>
          </view>
          <view class="message-time">{{ props.info.lastContentTime }}</view>
        </view>
        <view class="message-chatting">
          [16：05]
        </view>
      </view>
    </view>
  </view>
</template>
<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import medicalDoctor from '@/static/images/user/medicalConsultation/medicalDoctor.png'
import { TherapyPres } from "@/services/api/Order";
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateTo } from '@/routes/utils/navigateUtils';
import { placeTherapyPresConfirmOrder } from '@/services/api/placeOrder';
import cartEmpty from "@/static/images/cart/empty.png";
import {OrderStatusEnum} from "@/subPackages/Order/hooks/showConfigEum";
import FooterBtn from "@/subPackages/User/UserBuyerEdit/components/footerBtn.vue";
import useCommon from "@/hooks/useCommon";
const { jumpToUrl } = useCommon()
interface Props {
  info : any;
}
const props = withDefaults(defineProps<Props>(), {
  info: () => ({}),
})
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
        }
      }
      .message-chatting{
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
