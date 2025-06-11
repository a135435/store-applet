<template>
  <view class="doctor-home-page" :style="customStyle">
    <Navigation
      navBackgroundColor="transparent"
      :useLeft="true"
      :showLeft="true"
      @arrowLeftHander="arrowLeftHander"
    >
      <template #center>{{ doctorDetailData.doctorName }}</template>
      <template #left>
        <view class="right-icon">
          <!-- <van-icon name="arrow-left" size="40rpx" custom-style="color: #000000"/> -->
          <van-icon
            :name="isFirstPage ? 'wap-home-o' : 'arrow-left'"
            size="40rpx"
            custom-style="color: #000000"
          />
        </view>
      </template>
    </Navigation>
    <view class="doctor-home-page-content">
      <van-skeleton v-if="loading" row="1" :loading="loading" />
      <view
        v-else-if="doctorDetailData.doctorCode"
        class="doctor-content-header"
      >
        <view class="doctor-content-header-status"> 已实名认证</view>
        <view class="doctor-content-header-certificate">
          资格证书编号：{{ doctorDetailData.doctorCode }}
        </view>
      </view>
      <view class="doctor-card-content">
        <van-skeleton v-if="loading" row="3" :loading="loading" />

        <view v-if="!loading" class="doctor-card-content-header">
          <view class="doctor-card-content-header-left">
            <view class="doctor-card-info-user">
              <view class="doctor-card-info-user-name">{{
                doctorDetailData.doctorName
              }}</view>
              <view class="doctor-card-info-user-title">{{
                doctorTitleMap[doctorDetailData.title]
              }}</view>
              <view class="doctor-card-info-user-department">{{
                doctorDetailData.departmentName
              }}</view>
            </view>
            <view class="doctor-card-hospital">{{
              doctorDetailData.institutionName
            }}</view>
          </view>

          <view
            class="doctor-card-avatar"
            :class="{
              'doctor-card-avatar-online-border':
                doctorDetailData.onlineStatus == 1,
            }"
          >
            <image
              :src="doctorDetailData.img || defaultAvatar"
              class="doctor-card-avatar-image"
              mode="scaleToFill"
              @error="handleAvatarError"
            />
            <view
              class="doctor-card-avatar-online"
              v-if="doctorDetailData.onlineStatus == 1"
              >在线</view
            >
          </view>
        </view>

        <view v-if="!loading" class="doctor-card-info">
          <view
            class="doctor-card-specialize"
            @click="showPopup = true"
            v-if="doctorDetailData.beGoodAt"
          >
            <view class="doctor-card-specialize-title">擅长：</view>
            <view class="doctor-card-specialize-content">{{
              doctorDetailData.beGoodAt
            }}</view>
          </view>
          <van-divider custom-style="margin:10rpx 0rpx" />
          <view
            class="doctor-card-specialize"
            @click="showPopup = true"
            v-if="doctorDetailData.introduction"
          >
            <view class="doctor-card-specialize-title">简介：</view>
            <view class="doctor-card-specialize-content">{{
              doctorDetailData.introduction
            }}</view>
          </view>
        </view>
        <view class="doctor-card-share" v-if="!loading">
          <van-button
            :icon="shareIcon"
            color="#F3F3F3"
            round
            type="info"
            open-type="share"
            customStyle="color:#1677ff;font-weight:bold;"
          >
            推荐给朋友
          </van-button>
        </view>
      </view>
      <view
        class="doctor-card-footer"
        v-if="doctorDetailData.isPictureText == 1 || doctorDetailData.isVideo == 1"
      >
        <view class="doctor-card-footer-title"> 服务 </view>
        <view
          class="doctor-card-footer-inquiry doctor-card-footer-inquiry-imgText"
          v-if="doctorDetailData.isPictureText == 1"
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
                  <span> / {{ formatTime(doctorDetailData.pictureDuration) }} </span>
                </view>
              </view>
              <view @click="handleConsult(InquiryTypeEnum.PictureText)">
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
          v-if="doctorDetailData.isVideo == 1"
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
                    v-if="doctorDetailData.videoConsultationFee > 0"
                    >￥{{
                      (doctorDetailData.videoConsultationFee / 100).toFixed(2)
                    }}</span
                  >
                  <span class="price-number" v-else>免费</span>
                  <span> / {{ formatTime(doctorDetailData.videoDuration) }} </span>
                </view>
              </view>
              <view @click="handleConsult(InquiryTypeEnum.Video)">
                <van-button
                  size="small"
                  color="#4BE092"
                  round
                  type="info"
                  :disabled="!getConsultationStatus(doctorDetailData)"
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
    </view>
  </view>
  <DescriptionPopup
    v-model:show="showPopup"
    :speciality="doctorDetailData.beGoodAt"
    :description="doctorDetailData.introduction"
  />
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from "vue";
import { onLoad, onShareAppMessage } from "@dcloudio/uni-app";
import Navigation from "@/components/Navigation/index.vue";
import DescriptionPopup from "./components/descriptionPopup.vue";
import doctorDetailBg from "@/static/images/inquiry/doctorDetailBg.png";
import imgText from "@/static/images/inquiry/imgText.png";
import videoImg from "@/static/images/inquiry/videoInquiry.png";
import { useRectInfo } from "@/hooks";
import shareIcon from "@/static/images/inquiry/shareIcon.png";
import {
  navigateBack,
  reLaunch,
  navigateTo,
} from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { routesMap } from "@/routes/maps";
import { type DoctorEntityPageDTO, doctorTitleMap, InquiryTypeEnum } from "../type";
import { doctorDetail, DoctorDetail } from "@/services/api/inquiry";
import { useDoctor } from "@/subPackages/Inquiry/hooks/useDoctor";
import { isDef, isEmpty } from "@/utils/isUtils";
import {
  systemStore,
  useSystemStoreWithoutSetup,
} from "@/stores/modules/system";
const _systemStore = useSystemStoreWithoutSetup();
const { getConsultationStatus, getJumpFlagForCounselingFn } = useDoctor();
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
const userStore = useUserInfoStoreWithoutSetup();
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import { formatTime } from "@/subPackages/Inquiry/utils/timeUtils";

const { rectInfo } = useRectInfo();
const arrowLeftHander = async () => {
  try {
    await navigateBack();
  } catch (error) {
    reLaunch({
      url: RouteName.Inquiry,
    });
  }
};

const customStyle = computed(() => {
  const { mBSize, rectbtnHeight, mTSize } = rectInfo.value;

  return {
    paddingTop: `${mBSize + rectbtnHeight + mTSize}px`,
    backgroundImage: `url(${doctorDetailBg})`,
  };
});

const handleConsult = (type: InquiryTypeEnum) => {
  if (
    (type === InquiryTypeEnum.PictureText && doctorDetailData.value.isPictureText == 0) ||
    (type === InquiryTypeEnum.Video && doctorDetailData.value.isVideo == 0) ||
    doctorDetailData.value.onlineStatus == 0
  ) {
    uni.showToast({
      title: `医生${
        doctorDetailData.value.isPictureText == 0
          ? "暂未提供此项服务"
          : "休息中"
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
    getJumpFlagForCounselingFn(doctorDetailData.value, type);
  }
};

/** 判断当前页面是不是第一页 */
const isFirstPage = computed(() => {
  const pages = getCurrentPages();
  return pages.length == 1;
});

/** 分享 */
onShareAppMessage(() => {
  return {
    title: `${doctorDetailData.value.doctorName}医生 ${
      doctorTitleMap[doctorDetailData.value.title]
    } ${doctorDetailData.value.departmentName}`,
    path: `${routesMap[RouteName.InquiryDoctorDetail].path}?doctorId=${
      doctorDetailData.value.id
    }`,
  };
});

onLoad((options) => {
  getDoctorDetail(options.doctorId);
  if (isDef(options.sharingInfo) && !isEmpty(options.sharingInfo)) {
    _systemStore.setSharingInfoKey(options.sharingInfo);
  }
});

const handleAvatarError = () => {
  doctorDetailData.value.img = defaultAvatar;
};

const doctorDetailData = ref<DoctorDetail>({} as DoctorDetail);

/** 获取医生详情 */
const loading = ref(true);
const getDoctorDetail = (doctorId: string) => {
  loading.value = true;
  doctorDetail(doctorId)
    .then((res) => {
      console.log(res, "医生详情");
      doctorDetailData.value = res;
      loading.value = false;
    })
    .catch((err) => {
      uni.showToast({
        title: `获取医生详情失败${err}`,
        icon: "none",
      });
    });
};

const showPopup = ref(false);
</script>

<style lang="scss" scoped>
@import "../css/doctorStyle.scss";
@import "@/static/css/fonts.scss";

.doctor-home-page {
  height: 100vh;
  background-size: 100% 35%;
  background-repeat: no-repeat;
  box-sizing: border-box;
  .doctor-home-page-content {
    padding: 24rpx;
    box-sizing: border-box;
    .doctor-content-header {
      border-radius: 16rpx 16rpx 16rpx 16rpx;
      background: rgba(255, 255, 255, 0.75);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16rpx;
      height: 72rpx;
      font-weight: bold;
      font-size: 28rpx;
      .doctor-content-header-status {
        color: #1677ff;
      }
      .doctor-content-header-certificate {
      }
    }
    .doctor-card-content {
      @include doctor-card-content-style;
    }
    .doctor-card-share {
      display: flex;
      justify-content: flex-end;
      margin-top: 24rpx;
    }

    .doctor-card-footer {
      @include doctor-card-content-style;
      .doctor-card-footer-title {
        font-size: 32rpx;
        color: #333333;
        font-weight: bold;
      }
    }
  }
}
</style>

<style>
page {
  background: #f3f3f3;
}
</style>
