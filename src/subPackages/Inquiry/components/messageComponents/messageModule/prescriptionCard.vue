<template>
  <view class="prescription-card msg-module-card">
    <view class="prescription-card-header">
      <image :src="prescriptionCardIcon" class="prescription-card-header-icon" mode="widthFix" />
      <view class="prescription-card-header-title">处方单</view>
      <view class="prescription-card-header-link" @click="handleDetail">详情<van-icon name="arrow" /></view>
    </view>
    <view class="prescription-card-body">
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">患者</view>
        <view class="prescription-card-body-item-content">
          {{ prescriptionCardData.patientName }}
          （{{prescriptionCardData.patientSex}}
          {{ prescriptionCardData.patientAge }}岁）
        </view>
      </view>
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">诊断</view>
        <view class="prescription-card-body-item-content">{{prescriptionCardData.clinicalDiagnosis}}</view>
      </view>
      <view class="prescription-card-body-item">
        <view class="prescription-card-body-item-title">Rp</view>
        <view class="prescription-card-body-item-content">
          <PharmaceuticalInformation :Pharmaceutical_information_list="prescriptionCardData.presRpList" />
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
import { ref, computed } from "vue";
import prescriptionCardIcon from "@/static/images/inquiry/prescriptionCardIcon.png";
import PharmaceuticalInformation from "@/components/PharmaceuticalInformation/index.vue";
import drugAbnormal from "@/subPackages/Inquiry/components/drugAbnormal.vue";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { TherapyPres } from "@/services/api/Order";
import { CustomMessageTypeEnum } from "@/enum/IM";
import { CustomMessage } from "@/utils/imSdkUtils/sdkUtils";
const props = withDefaults(defineProps<{
    payload: CustomMessage['payload']
}>(), {
    payload: () => ({
        data: "",
        description: CustomMessageTypeEnum.FORMULARY_CARD

    })
})

const handleDetail = () => {
  navigateTo({
    url: RouteName.PrescriptionFormDetail,
    props: {
      id: prescriptionCardData.value.id
    }
  })
}
const prescriptionCardData = computed(() => {
  return JSON.parse(JSON.parse(props.payload.data).content);
});

const showDrugAbnormal = ref(false)
const handlePay = () => {
  // navigateTo(RouteName.PAYMENT);
  // showDrugAbnormal.value = true;
  TherapyPres(prescriptionCardData.value.id).then(res => {
    console.log(res)
    navigateTo({
      url: RouteName.OrderConfirm,
      props: {
        orderInfo: JSON.stringify(res)
      }
    })
  })
  

}

const Pharmaceutical_information_list = []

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
