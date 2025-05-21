<template>
  <view class="doctor-card" @click="handleDoctorDetail">
    <view
      class="doctor-card-avatar"
      :class="{ 'doctor-card-avatar-online-border': item.onlineStatus == 1 }"
    >
      <image
        :src="item.img ? item.img : defaultAvatar"
        class="doctor-card-avatar-image"
        mode="scaleToFill"
        @error="handleAvatarError"
      />
      <view class="doctor-card-avatar-online" v-if="item.onlineStatus == 1"
        >在线</view
      >
    </view>
    <view class="doctor-card-info">
      <view class="doctor-card-info-user">
        <view class="doctor-card-info-user-name">{{ item.doctorName }}</view>
        <view class="doctor-card-info-user-title">{{
          doctorTitleMap[item.title]
        }}</view>
        <view class="doctor-card-info-user-department">{{
          item.departmentName
        }}</view>
      </view>
      <view class="doctor-card-hospital">{{ item.institutionName }}</view>
      <view class="doctor-card-specialize" v-if="item.beGoodAt">
        <view class="doctor-card-specialize-title">擅长：</view>
        <view class="doctor-card-specialize-content">{{ item.beGoodAt }}</view>
      </view>
      <van-divider custom-style="margin:10rpx 0rpx" />
      <!-- 图文咨询 -->
      <view class="doctor-card-consult">
        <view class="doctor-card-consult-price">
          <span class="doctor-card-consult-price-title">图文咨询：</span>
          <span
            class="doctor-card-consult-price-number"
            v-if="item.consultationFee > 0 && item.isPictureText == 1"
            >￥{{ (item.consultationFee / 100).toFixed(2) }}</span
          >
          <span class="doctor-card-consult-price-number" v-else>{{
            item.isPictureText == 0 ? "暂未提供服务" : "免费"
          }}</span>
        </view>
        <view
          class="doctor-card-consult-button"
          :class="{ 'doctor-card-consult-button-disabled': !getConsultationStatus(item) }"
          @click.stop="handleConsult"
          >咨询医生</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { type DoctorEntityPageDTO, doctorTitleMap } from "../type";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
const userStore = useUserInfoStoreWithoutSetup();
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useDoctor } from "@/subPackages/Inquiry/hooks/useDoctor";
const { getConsultationStatus, getJumpFlagForCounselingFn } = useDoctor();

const props = defineProps<{
  item: DoctorEntityPageDTO;
}>();

const handleAvatarError = () => {
  props.item.img = defaultAvatar;
};


const handleConsult = () => {
  if (props.item.isPictureText == 0 || props.item.onlineStatus == 0) {
    uni.showToast({
      title: `医生${
        props.item.isPictureText == 0 ? "暂未提供此项服务" : "休息中"
      }`,
      icon: "none",
    });
    return;
  } else {
    if (!userStore.token) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    getJumpFlagForCounselingFn(props.item);
  }
};

const handleDoctorDetail = () => {
  navigateTo({
    url: RouteName.InquiryDoctorDetail,
    props: {
      doctorId: props.item.id,
    },
  });
}
</script>

<style lang="scss" scoped>
@import "../css/doctorStyle.scss";
.doctor-card {
  display: flex;
  padding: 24rpx;
  border-radius: 16rpx;
  background-color: #fff;
  gap: 32rpx;
  margin-bottom: 16rpx;
  /* doctor-card-info 元素补满剩余空间 */
  .doctor-card-info {
    flex: 1;
  }
}
</style>
