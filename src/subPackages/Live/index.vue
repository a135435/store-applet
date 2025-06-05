<template>
  <view class="live-container">
      <videoPlayWarpper/>
    <!-- 操作 -->
    <controls-group />
  </view>
</template>
<script setup lang="ts">
import controlsGroup from "./components/controls-group/index.vue";
import videoPlayWarpper from "./components/videoPlayWarpper/index.vue";
import { onLoad } from '@dcloudio/uni-app'
import useVideoChat from '@/subPackages/Live/hooks/useVideoChat.js';
const { init } = useVideoChat();
onLoad(() => {
  // 初始化视频通话
  init();
});

</script>
<style lang="scss" scoped>
.live-container {
  height: 100vh;
  width: 100vw;
  background: #272323;
}
</style>
