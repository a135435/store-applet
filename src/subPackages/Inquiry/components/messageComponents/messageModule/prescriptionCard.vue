<template>
  <view class="prescription-card msg-module-card">
    <view class="prescription-card-header">
      <image :src="prescriptionCardIcon" class="prescription-card-header-icon" mode="widthFix" />
      <view class="prescription-card-header-title">处方单</view>
      <view class="prescription-card-header-link">详情<van-icon name="arrow" /></view>
    </view>
    <view class="prescription-card-body">
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">患者</view>
        <view class="prescription-card-body-item-content">朱颜（男 82岁）</view>
      </view>
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">诊断</view>
        <view class="prescription-card-body-item-content">朱颜（男 82岁）</view>
      </view>
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">诊断</view>
        <view class="prescription-card-body-item-content">
          <PharmaceuticalInformation :Pharmaceutical_information_list="Pharmaceutical_information_list" />
        </view>
      </view>
      <van-divider custom-style="margin: 20rpx 0;" />
      <view class="prescription-card-footer">
        <van-button  color="#1677FF" size="small" type="info" @click.stop="handlePay" >
        去支付
        </van-button>
      </view>
      
    </view>
  </view>
  <drugAbnormal v-model:show="showDrugAbnormal" />
</template>

<script setup lang="ts">
import { ref } from "vue";
import prescriptionCardIcon from "@/static/images/inquiry/prescriptionCardIcon.png";
import PharmaceuticalInformation from "@/components/PharmaceuticalInformation/index.vue";
import drugAbnormal from "@/subPackages/Inquiry/components/drugAbnormal.vue";

import { CustomMessageTypeEnum } from "@/subPackages/Inquiry/types/IM";
import { CustomMessage } from "@/subPackages/Inquiry/utils/imSdkUtils/sdkUtils";
const props = withDefaults(defineProps<{
    payload: CustomMessage['payload']
}>(), {
    payload: () => ({
        data: "",
        description: CustomMessageTypeEnum.FORMULARY_CARD

    })
})


const showDrugAbnormal = ref(false)
const handlePay = () => {
  // navigateTo(RouteName.PAYMENT);
  showDrugAbnormal.value = true
}

const Pharmaceutical_information_list = [{
  name:'地蓝片',
  specification:'0.1g*24片',
  measurement:'2',
  dose_frequency:'口服 一日三次 每次2片',
},{
  name:'海蒂胶囊',
  specification:'0.24g*12粒',
  measurement:'1',
  dose_frequency:'口服 一日三次 每次2粒',
}]

</script>

<style lang="scss" scoped>
@import "@/subPackages/Inquiry/css/dialogueStyle.scss";
.prescription-card{
  &-footer{
    display: flex;
    justify-content: flex-end;
  }
}

</style>
