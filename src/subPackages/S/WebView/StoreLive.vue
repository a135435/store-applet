<template>
  <view class="onboarding-wrapper">
    <van-loading vertical>
      <p style="word-break: break-all;">{{ errorInfoRef }}</p>
    </van-loading>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { redirectTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { isWebCourseState } from "@/utils/JTLive/state";

const userStore = useUserStoreWithoutSetup();
const errorInfoRef = ref("正在跳转直播间...");

onLoad((options) => {
  const courseDto = userStore.officialState.courseDto || {};
  const actualState = options?.state || userStore.officialState.state;
  const state = isWebCourseState(actualState)
    ? String(actualState)
    : userStore.miniProgramState;
  const liveId = options?.liveId || courseDto.id;

  if (!state && !liveId) {
    errorInfoRef.value = "直播参数缺失，请返回重试";
    uni.showToast({
      title: "直播参数缺失，请返回重试",
      icon: "none",
    });
    return;
  }

  redirectTo({
    url: RouteName.JTLiveCheck,
    props: state ? { state } : { liveId },
  });
});
</script>

<style lang="less" scoped>
.onboarding-wrapper {
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  height: 100vh;
  width: 100vw;
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
