<template>
  <view class="share-page">
    <view v-if="pageState === 'loading'" class="share-loading">
      <van-loading size="24px">加载中...</van-loading>
    </view>
    <view v-else class="share-state" :class="{ 'share-state-without-image': pageState !== 'noPermission' }">
      <image
        v-if="pageState === 'noPermission'"
        class="share-state-image"
        :src="shareNoPermissionImage"
        mode="aspectFit"
      />
      <text class="share-state-text">{{ pageStateText }}</text>
      <van-button
        type="primary"
        round
        block
        custom-style="height: 104rpx; border: 0; border-radius: 62rpx; background: #0064F4; font-weight: 600; font-size: 36rpx;"
        @click="pageState === 'loginRequired' ? goToLogin() : pageState === 'requestFailed' ? loadPresDetail() : backToConsultationList()"
      >
        {{ pageState === "loginRequired" ? "去登录" : pageState === "requestFailed" ? "重新加载" : "返回我的问诊列表" }}
      </van-button>
    </view>
  </view>
</template>

<script lang="ts" setup>
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { storeToRefs } from "pinia";
import { getPresDetail } from "@/services/api/user";
import { medicalConsultationStatus } from "@/enum/medicalConsultationEnum";
import { isBindPhysType } from "@/enum/userTypeEnum";
import { userInfoStore } from "@/stores/modules/user";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo, redirectTo } from "@/routes/utils/navigateUtils";

/** 分享承接页当前展示状态 */
type SharePageState =
  | "loading"
  | "loginRequired"
  | "notReady"
  | "ended"
  | "invalid"
  | "requestFailed"
  | "noPermission";

const { token, info: userInfo } = storeToRefs(userInfoStore());
/** 无权限状态插画，使用随小程序发布的本地静态资源 */
const shareNoPermissionImage = [
  "/static/images/user/medicalConsultation",
  "shareNoPermission.png",
].join("/");

// ==================== 分享参数与页面状态 ====================

/** 分享链接携带的问诊单 ID */
const inquiryId = ref<string>("");
/** 页面当前状态 */
const pageState = ref<SharePageState>("loading");
/** 是否已经自动打开过登录页，避免取消登录后循环跳转 */
const hasRedirectedToLogin = ref<boolean>(false);
/** 是否正在请求问诊详情 */
const isRequesting = ref<boolean>(false);
/** 是否已经进入过视频页，避免返回后再次自动进房 */
const hasEnteredVideo = ref<boolean>(false);

/** 当前阻断状态文案 */
const pageStateText = computed<string>(() => {
  if (pageState.value === "noPermission") {
    return "该预约问诊单医助或预约用户非您本人，请联系工作人员。";
  }
  if (pageState.value === "loginRequired") {
    return "登录后查看问诊预约单";
  }
  if (pageState.value === "notReady") {
    return "请在问诊时间前十分钟进入候诊";
  }
  if (pageState.value === "ended") {
    return "该预约单已结束";
  }
  if (pageState.value === "requestFailed") {
    return "预约单加载失败，请稍后重试";
  }
  return "预约单不存在或已失效";
});

// ==================== 问诊详情与视频分流 ====================

/** 获取实时详情，并根据预约时间和问诊状态分流 */
async function loadPresDetail() {
  if (isRequesting.value) return;

  isRequesting.value = true;
  pageState.value = "loading";
  try {
    const detail = await getPresDetail(inquiryId.value, true);

    if (
      detail.consultationStatus === medicalConsultationStatus.Completed ||
      detail.consultationStatus === medicalConsultationStatus.Cancelled
    ) {
      pageState.value = "ended";
      return;
    }

    if (detail.consultationStatus === medicalConsultationStatus.PendingConsultation) {
      const appointmentTime = new Date(detail.preBookTime.replaceAll("-", "/")).getTime();
      if (Number.isNaN(appointmentTime)) {
        pageState.value = "invalid";
        return;
      }
      if (appointmentTime - Date.now() > 10 * 60 * 1000) {
        pageState.value = "notReady";
        return;
      }
    } else if (detail.consultationStatus !== medicalConsultationStatus.InConsultation) {
      pageState.value = "invalid";
      return;
    }

    hasEnteredVideo.value = true;
    try {
      // TODO: 后端若支持医助和预约用户双身份，需返回当前问诊单的实际访问角色。
      await navigateTo({
        url: RouteName.Live,
        props: userInfo.value.isBindPhys == isBindPhysType.BOUND
          ? { inquiryId: detail.id, isPhysician: "1" }
          : { inquiryId: detail.id },
      });
    } catch (error) {
      hasEnteredVideo.value = false;
      throw error;
    }
  } catch (error: unknown) {
    if (String((error as { code?: string | number })?.code) === "506") {
      pageState.value = "noPermission";
      return;
    }
    pageState.value = "requestFailed";
    uni.showToast({
      title: "预约单加载失败，请稍后重试",
      icon: "none",
    });
  } finally {
    isRequesting.value = false;
  }
}

// ==================== 登录与返回操作 ====================

/** 返回当前身份对应的问诊列表 */
function backToConsultationList() {
  redirectTo({
    url: userInfo.value.isBindPhys == isBindPhysType.BOUND
      ? RouteName.AppointmentForMedicalConsultation
      : RouteName.ListOfMedicalConsultations,
  });
}

/** 用户主动再次进入登录页 */
function goToLogin() {
  hasRedirectedToLogin.value = true;
  navigateTo({ url: RouteName.Login });
}

// ==================== 页面生命周期 ====================

onLoad((options) => {
  inquiryId.value = String(options.inquiryId || "");
});

onShow(() => {
  if (hasEnteredVideo.value) {
    backToConsultationList();
    return;
  }

  if (!inquiryId.value) {
    pageState.value = "invalid";
    return;
  }

  if (!token.value) {
    if (!hasRedirectedToLogin.value) {
      hasRedirectedToLogin.value = true;
      navigateTo({ url: RouteName.Login });
    } else {
      pageState.value = "loginRequired";
    }
    return;
  }

  loadPresDetail();
});
</script>

<style lang="scss" scoped>
.share-page {
  width: 100vw;
  min-height: 100vh;
  box-sizing: border-box;
  background: #FFFFFF;
}

.share-loading {
  display: flex;
  justify-content: center;
  padding-top: 268rpx;
}

.share-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 552rpx;
  max-width: calc(100vw - 96rpx);
  margin: 0 auto;
  padding-top: 92rpx;
  box-sizing: border-box;

  &.share-state-without-image {
    padding-top: 342rpx;
  }

  .share-state-image {
    width: 188rpx;
    height: 188rpx;
  }

  .share-state-text {
    width: 100%;
    margin-top: 50rpx;
    font-weight: 600;
    font-size: 36rpx;
    color: #2E3233;
    line-height: 56rpx;
    text-align: center;
  }

  :deep(.van-button) {
    margin-top: 120rpx;
  }
}
</style>
