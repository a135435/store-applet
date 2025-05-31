<template>
  <van-popup
    :show="show"
    @close="onClose"
    :close-on-click-overlay="false"
    root-portal
    custom-style="background-color: transparent;overflow: visible;"

  >
    <view class="doctor-service-modal">
      <view class="doctor-service-modal-title">
        <text>服务类型</text>
      </view>
      <view class="doctor-service-modal-content">
        <view
          class="doctor-card-footer-inquiry doctor-card-footer-inquiry-imgText"
        >
          <view class="doctor-card-footer-left">
            <image
              :src="imgText"
              mode="scaleToFill"
              class="doctor-card-footer-left-image"
            />
          </view>
          <view class="doctor-card-footer-right">
            <view class="doctor-card-footer-right-handle">
              <view class="doctor-card-footer-right-introduce">
                <view class="doctor-card-footer-right-title"> 图文问诊 </view>
                <view class="doctor-card-footer-right-price">
                  <span
                    class="price-number"
                    v-if="doctorDetailData.consultationFee > 0"
                    >￥{{
                      (doctorDetailData.consultationFee / 100).toFixed(2)
                    }}</span
                  >
                  <span class="price-number" v-else>免费</span>
                  <span> / {{ formatTime(doctorDetailData.duration) }} </span>
                </view>
              </view>
              <view @click="handleConsult">
                <van-button
                  size="small"
                  color="#1677FF"
                  :disabled="!getConsultationStatus(doctorDetailData)"
                  round
                  type="info"
                >
                  去咨询
                </van-button>
              </view>
            </view>
            <view class="doctor-card-footer-right-describe">
              · 通过图文方式与医生沟通，不限次数
            </view>
            <view class="doctor-card-footer-right-describe">
              · 若在规定时间段内未接诊，自动退款
            </view>
          </view>
        </view>

        <view
          class="doctor-card-footer-inquiry doctor-card-footer-inquiry-video"
        >
          <view class="doctor-card-footer-left">
            <image
              :src="videoImg"
              mode="scaleToFill"
              class="doctor-card-footer-left-image"
            />
          </view>
          <view class="doctor-card-footer-right">
            <view class="doctor-card-footer-right-handle">
              <view class="doctor-card-footer-right-introduce">
                <view class="doctor-card-footer-right-title"> 视频问诊 </view>
                <view class="doctor-card-footer-right-price">
                  <span
                    class="price-number"
                    v-if="doctorDetailData.consultationFee > 0"
                    >￥{{
                      (doctorDetailData.consultationFee / 100).toFixed(2)
                    }}</span
                  >
                  <span class="price-number" v-else>免费</span>
                  <span> / {{ formatTime(doctorDetailData.duration) }} </span>
                </view>
              </view>
              <view @click="handleConsult">
                <van-button
                  size="small"
                  color="#4BE092"
                  :disabled="!getConsultationStatus(doctorDetailData)"
                  round
                  type="info"
                >
                  去咨询
                </van-button>
              </view>
            </view>
            <view class="doctor-card-footer-right-describe">
              · 通过图文方式与医生沟通，不限次数
            </view>
            <view class="doctor-card-footer-right-describe">
              · 若在规定时间段内未接诊，自动退款
            </view>
          </view>
        </view>
      </view>
      <view class="closeIcon" @click="onClose" >
        <image class="close-img" :src="closeBtn" mode="scaleToFill" />
      </view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { ref, computed } from "vue";
import imgText from "@/static/images/inquiry/imgText.png";
import videoImg from "@/static/images/inquiry/videoInquiry.png";
import closeBtn from "@/static/images/popup/closeBtn.png";
import { type DoctorDetail } from "../type";
import { useDoctor } from "../hooks/useDoctor";
import { formatTime } from "../utils/timeUtils";
const { getConsultationStatus } = useDoctor();
const props = defineProps<{
  show: boolean;
  doctorDetailData: DoctorDetail;
}>();

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
}>();

const show = computed({
  get() {
    return props.show;
  },
  set(value) {
    emit("update:show", value);
  },
});

const onClose = () => {
  emit("update:show", false);
};

const handleConsult = () => {
  console.log("handleConsult");
};
</script>

<style lang="scss" scoped>
@import "../css/doctorStyle.scss";
.doctor-service-modal {
  width: 90vw;
  background-color: #fff;
  padding: 32rpx 16rpx;
  border-radius: 32rpx;
  .doctor-service-modal-title {
    font-size: 32rpx;
    font-weight: bold;
    color: #333;
    text-align: center;
  }
  :deep(.closeIcon) {
    width: 68rpx;
    height: 68rpx;
    position: absolute;
    bottom: -80rpx;
    left: 50%;
    transform: translateX(-50%);
    z-index: 999;
    .close-img {
      width: 100%;
      height: 100%;
    }
  }
}
</style>
